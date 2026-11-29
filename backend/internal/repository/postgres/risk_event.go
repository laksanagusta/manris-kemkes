package postgres

import (
	"context"
	"errors"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/manris/backend/internal/domain/entity"
	domainerrors "github.com/manris/backend/internal/domain/errors"
	"github.com/manris/backend/internal/domain/repository"
)

type riskEventRepository struct{ pool repositoryDB }

func NewRiskEventRepository(pool *pgxpool.Pool) repository.RiskEventRepository {
	return &riskEventRepository{pool: pool}
}

func (r *riskEventRepository) Create(ctx context.Context, event *entity.RiskEvent, riskIDs []uuid.UUID) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return fmt.Errorf("begin risk event: %w", err)
	}
	defer tx.Rollback(ctx)

	err = tx.QueryRow(ctx, `
		INSERT INTO incidents (
			title, what, "when", severity, status, reporter_id, organization_id,
			impact_types, other_impact_type, financial_loss, financial_loss_known,
			created_by, updated_by, source_document_name, source_refs, extraction_key
		) VALUES (
			LEFT($1, 120), $1, $2, $3, 'recorded', $4, $5,
			$6, $7, $8, $9, $4, NULL, $10, $11, NULLIF($12, '')
		)
		RETURNING id, created_at, updated_at
	`, event.Description, event.OccurredAt, event.Severity, event.CreatedBy, event.OrganizationID,
		event.ImpactTypes, event.OtherImpactType, event.FinancialLoss, event.FinancialLossKnown,
		event.SourceDocumentName, event.SourceRefs, event.ExtractionKey,
	).Scan(&event.ID, &event.CreatedAt, &event.UpdatedAt)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.ConstraintName == "incidents_extraction_key_unique" {
			return domainerrors.Wrap(domainerrors.ErrInvalidInput, "Kandidat ini sudah disimpan sebagai kejadian.")
		}
		return fmt.Errorf("insert risk event: %w", err)
	}

	_, event.Code, err = nextTransactionCode(ctx, tx, "risk_event_code_seq", "KR")
	if err != nil {
		return err
	}
	if _, err = tx.Exec(ctx, `UPDATE incidents SET code=$1 WHERE id=$2`, event.Code, event.ID); err != nil {
		return fmt.Errorf("assign risk event code: %w", err)
	}
	for _, riskID := range uniqueUUIDs(riskIDs) {
		if _, err = tx.Exec(ctx, `INSERT INTO incident_risk_links (incident_id, risk_id, created_by) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`, event.ID, riskID, event.CreatedBy); err != nil {
			return fmt.Errorf("link risk event: %w", err)
		}
	}
	if len(riskIDs) > 0 {
		_, err = tx.Exec(ctx, `UPDATE incidents SET linked_risk_id=$1 WHERE id=$2`, riskIDs[0], event.ID)
		if err != nil {
			return fmt.Errorf("set primary risk: %w", err)
		}
	}
	if err = tx.Commit(ctx); err != nil {
		return fmt.Errorf("commit risk event: %w", err)
	}
	return nil
}

const riskEventSelect = `
	SELECT i.id, COALESCE(i.code,''), i.what, i."when", i.impact_types, i.other_impact_type,
		i.severity, i.financial_loss, i.financial_loss_known, i.organization_id,
		COALESCE(o.name,''), i.created_by, COALESCE(u.name,''), i.updated_by,
		i.created_at, i.updated_at, i.source_document_name, i.source_refs, COALESCE(i.extraction_key,'')
	FROM incidents i
	LEFT JOIN organizations o ON o.id=i.organization_id
	LEFT JOIN users u ON u.id=i.created_by`

func scanRiskEvent(row pgx.Row) (*entity.RiskEvent, error) {
	var event entity.RiskEvent
	err := row.Scan(&event.ID, &event.Code, &event.Description, &event.OccurredAt, &event.ImpactTypes, &event.OtherImpactType,
		&event.Severity, &event.FinancialLoss, &event.FinancialLossKnown, &event.OrganizationID, &event.OrganizationName,
		&event.CreatedBy, &event.CreatedByName, &event.UpdatedBy, &event.CreatedAt, &event.UpdatedAt, &event.SourceDocumentName, &event.SourceRefs, &event.ExtractionKey)
	return &event, err
}

func (r *riskEventRepository) GetByID(ctx context.Context, id uuid.UUID, orgIDs []uuid.UUID) (*entity.RiskEvent, error) {
	query := riskEventSelect + ` WHERE i.id=$1 AND i.status='recorded'`
	args := []any{id}
	if len(orgIDs) > 0 {
		query += ` AND i.organization_id=ANY($2)`
		args = append(args, orgIDs)
	}
	event, err := scanRiskEvent(r.pool.QueryRow(ctx, query, args...))
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, domainerrors.ErrNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("get risk event: %w", err)
	}
	links, err := r.loadLinks(ctx, []uuid.UUID{id})
	if err != nil {
		return nil, err
	}
	event.LinkedRisks = links[id]
	return event, nil
}

func (r *riskEventRepository) List(ctx context.Context, orgIDs []uuid.UUID, riskID *uuid.UUID) ([]*entity.RiskEvent, error) {
	items, _, err := r.ListPage(ctx, repository.RiskEventListFilter{OrgIDs: orgIDs, RiskID: riskID})
	return items, err
}

func (r *riskEventRepository) ListPage(ctx context.Context, f repository.RiskEventListFilter) ([]*entity.RiskEvent, int, error) {
	where := " WHERE i.status = 'recorded'"
	args := []any{}
	add := func(clause string, value any) {
		args = append(args, value)
		where += fmt.Sprintf(clause, len(args))
	}
	if len(f.OrgIDs) > 0 {
		add(" AND i.organization_id = ANY($%d)", f.OrgIDs)
	}
	if f.OrganizationID != nil {
		add(" AND i.organization_id = $%d", *f.OrganizationID)
	}
	if f.RiskID != nil {
		add(" AND EXISTS (SELECT 1 FROM incident_risk_links l WHERE l.incident_id=i.id AND l.risk_id=$%d)", *f.RiskID)
	}
	if f.Severity != "" {
		add(" AND i.severity = $%d", f.Severity)
	}
	if f.Query != "" {
		args = append(args, f.Query)
		where += fmt.Sprintf(` AND (strpos(lower(COALESCE(i.code, '') || ' ' || i.what), lower($%d)) > 0
			OR EXISTS (SELECT 1 FROM incident_risk_links l JOIN risks r ON r.id=l.risk_id
				WHERE l.incident_id=i.id AND strpos(lower(COALESCE(r.code, '') || ' ' || r.title), lower($%d)) > 0))`, len(args), len(args))
	}

	var total int
	if err := r.pool.QueryRow(ctx, "SELECT COUNT(*) FROM incidents i"+where, args...).Scan(&total); err != nil {
		return nil, 0, fmt.Errorf("count risk events: %w", err)
	}
	query := riskEventSelect + where + " ORDER BY " + collectionOrderBy(f.SortBy, f.SortOrder, "i.created_at", "i.id", map[string]string{
		"created_at": "i.created_at", "description": "i.what", "occurred_at": `i."when"`,
		"created_by": "u.name", "severity": "CASE i.severity WHEN 'low' THEN 1 WHEN 'medium' THEN 2 WHEN 'high' THEN 3 WHEN 'extreme' THEN 4 END",
	})
	if f.Limit > 0 {
		query += fmt.Sprintf(" LIMIT $%d OFFSET $%d", len(args)+1, len(args)+2)
		args = append(args, f.Limit, int64(max(1, f.Page)-1)*int64(f.Limit))
	}
	rows, err := r.pool.Query(ctx, query, args...)
	if err != nil {
		return nil, 0, fmt.Errorf("list risk events: %w", err)
	}
	defer rows.Close()
	items := make([]*entity.RiskEvent, 0)
	ids := make([]uuid.UUID, 0)
	for rows.Next() {
		event, scanErr := scanRiskEvent(rows)
		if scanErr != nil {
			return nil, 0, fmt.Errorf("scan risk event: %w", scanErr)
		}
		items = append(items, event)
		ids = append(ids, event.ID)
	}
	if err = rows.Err(); err != nil {
		return nil, 0, err
	}
	// Close the result before loading related rows so a one-connection pool works.
	rows.Close()
	links, err := r.loadLinks(ctx, ids)
	if err != nil {
		return nil, 0, err
	}
	for _, item := range items {
		item.LinkedRisks = links[item.ID]
	}
	return items, total, nil
}

func (r *riskEventRepository) AddRiskLinks(ctx context.Context, eventID uuid.UUID, riskIDs []uuid.UUID, actorID uuid.UUID) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	// All entry points lock the immutable event before acquiring FK locks for
	// additional risks. This matches the Agent package's event-before-risk order.
	var lockedID uuid.UUID
	if err = tx.QueryRow(ctx, `SELECT id FROM incidents WHERE id=$1 AND status='recorded' FOR UPDATE`, eventID).Scan(&lockedID); err != nil {
		return err
	}
	for _, riskID := range uniqueUUIDs(riskIDs) {
		if _, err = tx.Exec(ctx, `INSERT INTO incident_risk_links (incident_id,risk_id,created_by) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`, eventID, riskID, actorID); err != nil {
			return err
		}
	}
	if len(riskIDs) > 0 {
		_, err = tx.Exec(ctx, `UPDATE incidents SET linked_risk_id=COALESCE(linked_risk_id,$1), updated_by=$2, updated_at=now() WHERE id=$3`, riskIDs[0], actorID, eventID)
		if err != nil {
			return err
		}
	}
	return tx.Commit(ctx)
}

func (r *riskEventRepository) loadLinks(ctx context.Context, ids []uuid.UUID) (map[uuid.UUID][]entity.IncidentRiskLink, error) {
	result := make(map[uuid.UUID][]entity.IncidentRiskLink, len(ids))
	if len(ids) == 0 {
		return result, nil
	}
	rows, err := r.pool.Query(ctx, `SELECT l.incident_id,r.id,COALESCE(r.code,''),COALESCE(r.title,'') FROM incident_risk_links l JOIN risks r ON r.id=l.risk_id WHERE l.incident_id=ANY($1) ORDER BY l.created_at`, ids)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var eventID uuid.UUID
		var link entity.IncidentRiskLink
		if err = rows.Scan(&eventID, &link.ID, &link.Code, &link.Title); err != nil {
			return nil, err
		}
		result[eventID] = append(result[eventID], link)
	}
	return result, rows.Err()
}

func uniqueUUIDs(values []uuid.UUID) []uuid.UUID {
	seen := map[uuid.UUID]struct{}{}
	result := make([]uuid.UUID, 0, len(values))
	for _, value := range values {
		if value == uuid.Nil {
			continue
		}
		if _, ok := seen[value]; ok {
			continue
		}
		seen[value] = struct{}{}
		result = append(result, value)
	}
	return result
}
