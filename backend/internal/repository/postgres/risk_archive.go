package postgres

import (
	"context"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/manris/backend/internal/domain/entity"
	domainerrors "github.com/manris/backend/internal/domain/errors"
)

// RiskArchiveRepository changes only lifecycle metadata. The general risk
// Update replaces mitigation plans, cascading deletion into task evidence.
type RiskArchiveRepository struct{ pool *pgxpool.Pool }

func NewRiskArchiveRepository(pool *pgxpool.Pool) *RiskArchiveRepository {
	return &RiskArchiveRepository{pool: pool}
}

func (r *RiskArchiveRepository) GetByID(ctx context.Context, id uuid.UUID, orgIDs []uuid.UUID) (*entity.Risk, error) {
	return (&riskRepository{pool: r.pool}).GetByID(ctx, id, orgIDs)
}

func (r *RiskArchiveRepository) ArchiveRisks(ctx context.Context, ids, orgIDs []uuid.UUID, at time.Time, reason string, actorID uuid.UUID) error {
	return pgx.BeginFunc(ctx, r.pool, func(tx pgx.Tx) error {
		riskIDs := uuidArrayToStrings(ids)
		query := `SELECT r.status, r.is_current, r.archived_at IS NOT NULL,
			EXISTS (SELECT 1 FROM working_paper_risks link
				JOIN working_papers paper ON paper.id = link.working_paper_id
				WHERE link.risk_id = r.id AND paper.status IN ('signing', 'completed'))
			FROM risks r WHERE r.id = ANY($1::uuid[])`
		args := []any{riskIDs}
		if len(orgIDs) > 0 {
			query += ` AND r.organization_id = ANY($2::uuid[])`
			args = append(args, uuidArrayToStrings(orgIDs))
		}
		query += ` ORDER BY r.id FOR UPDATE OF r`
		rows, err := tx.Query(ctx, query, args...)
		if err != nil {
			return fmt.Errorf("lock risks for archive: %w", err)
		}
		defer rows.Close()
		var found int
		var blocked error
		for rows.Next() {
			var status string
			var current, archived, linked bool
			if err := rows.Scan(&status, &current, &archived, &linked); err != nil {
				return fmt.Errorf("read risk archive eligibility: %w", err)
			}
			found++
			if blocked == nil {
				switch {
				case status != entity.RiskStatusApproved || !current:
					blocked = domainerrors.ErrOnlyApprovedCurrentArchived
				case archived:
					blocked = domainerrors.ErrRiskArchived
				case linked:
					blocked = domainerrors.ErrWorkingPaperLocked
				}
			}
		}
		if err := rows.Err(); err != nil {
			return fmt.Errorf("read risks for archive: %w", err)
		}
		if found != len(ids) {
			return domainerrors.ErrRiskNotFound
		}
		if blocked != nil {
			return blocked
		}

		var actor any
		if actorID != uuid.Nil {
			actor = actorID
		}
		_, err = tx.Exec(ctx, `
			WITH previous AS MATERIALIZED (
				SELECT id, archived_at, archived_reason FROM risks WHERE id = ANY($1::uuid[])
			), changed AS (
				UPDATE risks r SET archived_at = $2, archived_reason = $3, updated_at = now()
				FROM previous p WHERE r.id = p.id
				RETURNING r.id, p.archived_at, p.archived_reason
			)
			INSERT INTO audit_logs (actor_user_id, entity_type, entity_id, action, source, metadata)
			SELECT $4, 'risk', id, 'archive', 'web', jsonb_build_object(
				'previousArchivedAt', archived_at, 'previousArchivedReason', archived_reason,
				'archivedAt', $2::timestamptz, 'archivedReason', $3::text)
			FROM changed
		`, riskIDs, at, reason, actor)
		if err != nil {
			return fmt.Errorf("archive risks and record lifecycle history: %w", err)
		}
		return nil
	})
}

func (r *RiskArchiveRepository) UpdateArchiveMetadata(ctx context.Context, risk *entity.Risk, actorID uuid.UUID) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return fmt.Errorf("begin risk archive metadata: %w", err)
	}
	defer tx.Rollback(ctx)
	var previousArchivedAt *time.Time
	var previousReason string
	if err := tx.QueryRow(ctx, `SELECT archived_at, archived_reason FROM risks
		WHERE id = $1 AND organization_id IS NOT DISTINCT FROM $2::uuid FOR UPDATE`, risk.ID, risk.OrganizationID).
		Scan(&previousArchivedAt, &previousReason); err != nil {
		if err == pgx.ErrNoRows {
			return domainerrors.ErrRiskNotFound
		}
		return fmt.Errorf("load archive metadata: %w", err)
	}
	if previousArchivedAt == nil {
		return domainerrors.ErrRiskNotArchived
	}
	if _, err := tx.Exec(ctx, `UPDATE risks SET archived_at = $2, archived_reason = $3, updated_at = now() WHERE id = $1`, risk.ID, risk.ArchivedAt, risk.ArchivedReason); err != nil {
		return fmt.Errorf("update archive metadata: %w", err)
	}
	var actor any
	if actorID != uuid.Nil {
		actor = actorID
	}
	if _, err := tx.Exec(ctx, `INSERT INTO audit_logs (actor_user_id, entity_type, entity_id, action, source, metadata)
	 VALUES ($1, 'risk', $2, $3, 'web', jsonb_build_object('previousArchivedAt', $4::timestamptz, 'previousArchivedReason', $5::text, 'archivedAt', $6::timestamptz, 'archivedReason', $7::text))`, actor, risk.ID, "restore", previousArchivedAt, previousReason, risk.ArchivedAt, risk.ArchivedReason); err != nil {
		return fmt.Errorf("record lifecycle history: %w", err)
	}
	return tx.Commit(ctx)
}
