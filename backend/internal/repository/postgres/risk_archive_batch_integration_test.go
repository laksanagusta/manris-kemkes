package postgres_test

import (
	"context"
	"errors"
	"testing"

	"github.com/google/uuid"
	"github.com/manris/backend/internal/domain/entity"
	domainerrors "github.com/manris/backend/internal/domain/errors"
	"github.com/manris/backend/internal/repository/postgres"
	riskuc "github.com/manris/backend/internal/usecase/risk"
)

func TestArchiveRiskBatchRollsBackMetadataAndAudit(t *testing.T) {
	pool := setupPool(t)
	ctx := context.Background()
	orgID := insertTestOrganization(t, pool, "Batch archive organization")
	scope := &entity.AccessScope{Role: entity.RoleUnit, OrganizationID: &orgID}
	archiveUC := riskuc.NewArchiveRiskUseCase(postgres.NewRiskArchiveRepository(pool))

	insert := func(id uuid.UUID, status string) {
		t.Helper()
		if _, err := pool.Exec(ctx, `
			INSERT INTO risks (id, version_group_id, organization_id, code, title, status, category)
			VALUES ($1, $1, $2, $3, 'Batch archive fixture', $4, 'operasional')
		`, id, orgID, id.String(), status); err != nil {
			t.Fatalf("insert risk: %v", err)
		}
		t.Cleanup(func() {
			_, _ = pool.Exec(ctx, "DELETE FROM audit_logs WHERE entity_type = 'risk' AND entity_id = $1", id)
			_, _ = pool.Exec(ctx, "DELETE FROM risks WHERE id = $1", id)
		})
	}
	first, second, draft := uuid.New(), uuid.New(), uuid.New()
	draft[0] = 255
	first[0] = 0
	second[0] = 1
	insert(first, entity.RiskStatusFinal)
	insert(second, entity.RiskStatusFinal)
	insert(draft, entity.RiskStatusDraft)

	check := func(id uuid.UUID, wantReason string, wantAudit int) {
		t.Helper()
		var archived bool
		var count int
		var reason string
		if err := pool.QueryRow(ctx, `
			SELECT archived_at IS NOT NULL, archived_reason,
			    (SELECT count(*) FROM audit_logs WHERE entity_type = 'risk' AND entity_id = $1 AND action = 'archive')
			FROM risks WHERE id = $1
		`, id).Scan(&archived, &reason, &count); err != nil {
			t.Fatal(err)
		}
		if archived != (wantReason != "") || reason != wantReason || count != wantAudit {
			t.Fatalf("archived=%t reason=%q audit count=%d, want reason=%q audit count=%d", archived, reason, count, wantReason, wantAudit)
		}
	}

	input := riskuc.ArchiveRiskBatchInput{IDs: []uuid.UUID{draft, first}, Reason: "  Evaluasi program  "}
	archived, err := archiveUC.ExecuteBatch(ctx, input, []uuid.UUID{orgID}, scope)
	if !errors.Is(err, domainerrors.ErrOnlyApprovedCurrentArchived) || archived != 0 {
		t.Fatalf("archive mixed batch: count=%d error=%v", archived, err)
	}
	check(first, "", 0)

	input.IDs = []uuid.UUID{second, first, first}
	archived, err = archiveUC.ExecuteBatch(ctx, input, []uuid.UUID{orgID}, scope)
	if err != nil || archived != 2 {
		t.Fatalf("archive final risks: count=%d error=%v", archived, err)
	}
	check(first, "Evaluasi program", 1)
	check(second, "Evaluasi program", 1)
	check(draft, "", 0)
}
