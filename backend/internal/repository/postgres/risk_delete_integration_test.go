package postgres_test

import (
	"context"
	"errors"
	"testing"

	"github.com/google/uuid"
	domainerrors "github.com/manris/backend/internal/domain/errors"
	"github.com/manris/backend/internal/repository/postgres"
	riskuc "github.com/manris/backend/internal/usecase/risk"
)

func TestDeleteRiskDraftBatch(t *testing.T) {
	pool := setupPool(t)
	ctx := context.Background()
	ownOrg := insertTestOrganization(t, pool, "Batch delete organization")
	otherOrg := insertTestOrganization(t, pool, "Batch delete other organization")
	repo := postgres.NewRiskRepository(pool)
	deleteUC := riskuc.NewDeleteRiskUseCase(repo)

	insertRisk := func(orgID uuid.UUID, status string) uuid.UUID {
		t.Helper()
		id := uuid.New()
		_, err := pool.Exec(ctx, `
			INSERT INTO risks (id, version_group_id, organization_id, title, status, category)
			VALUES ($1, $1, $2, 'Risk draft deletion test', $3, 'operasional')
		`, id, orgID, status)
		if err != nil {
			t.Fatalf("insert risk: %v", err)
		}
		t.Cleanup(func() { _ = repo.Delete(ctx, id) })
		return id
	}
	checkExists := func(id uuid.UUID, want bool) {
		t.Helper()
		var exists bool
		err := pool.QueryRow(ctx, "SELECT EXISTS (SELECT 1 FROM risks WHERE id = $1)", id).Scan(&exists)
		if err != nil || exists != want {
			t.Fatalf("risk %s exists = %t, want %t (error: %v)", id, exists, want, err)
		}
	}

	first := insertRisk(ownOrg, "draft")
	second := insertRisk(ownOrg, "draft")
	final := insertRisk(ownOrg, "final")
	other := insertRisk(otherOrg, "draft")
	orgIDs := []uuid.UUID{ownOrg}

	for _, tt := range []struct {
		name string
		id   uuid.UUID
		want error
	}{
		{"final risk", final, domainerrors.ErrOnlyDraftRisksDeleted},
		{"read-only organization", other, domainerrors.ErrRiskNotFound},
		{"missing draft", uuid.New(), domainerrors.ErrRiskNotFound},
	} {
		t.Run(tt.name, func(t *testing.T) {
			deleted, err := deleteUC.ExecuteBatch(ctx, []uuid.UUID{first, tt.id}, orgIDs)
			if !errors.Is(err, tt.want) || deleted != 0 {
				t.Fatalf("deleted %d, error %v, want 0 and %v", deleted, err, tt.want)
			}
			checkExists(first, true)
		})
	}

	deleted, err := deleteUC.ExecuteBatch(ctx, []uuid.UUID{first, second, first}, orgIDs)
	if err != nil || deleted != 2 {
		t.Fatalf("deleted %d, error %v, want 2 and nil", deleted, err)
	}
	checkExists(first, false)
	checkExists(second, false)
	checkExists(final, true)
	checkExists(other, true)
}
