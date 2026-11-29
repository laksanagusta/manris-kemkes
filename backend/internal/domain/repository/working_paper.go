package repository

import (
	"context"

	"github.com/google/uuid"
	"github.com/manris/backend/internal/domain/entity"
)

type WorkingPaperListFilter struct {
	OrgIDs                                                       []uuid.UUID
	PendingSignerID                                              uuid.UUID
	Status, Query, AssessmentCycle, CreatedAt, ObservationCutoff string
	Page, Limit                                                  int
	SortBy, SortOrder                                            string
}

// WorkingPaperRepository defines the interface for working paper data access.
// This interface belongs to the domain layer - implementation is in infrastructure layer.
type WorkingPaperRepository interface {
	Create(ctx context.Context, wp *entity.WorkingPaper) error
	GetByID(ctx context.Context, id uuid.UUID) (*entity.WorkingPaper, error)
	List(ctx context.Context, filter WorkingPaperListFilter) ([]*entity.WorkingPaper, int, error)
	Update(ctx context.Context, wp *entity.WorkingPaper) error
	Delete(ctx context.Context, id uuid.UUID) error
	MutateByIDForUpdate(ctx context.Context, id uuid.UUID, mutate func(*entity.WorkingPaper) error) (*entity.WorkingPaper, error)

	// GetSignatoriesByWorkingPaperID retrieves all signatories for a working paper
	GetSignatoriesByWorkingPaperID(ctx context.Context, wpID uuid.UUID) ([]*entity.WorkingPaperSignatory, error)
	UpdateSignatory(ctx context.Context, sig *entity.WorkingPaperSignatory) error

	HasBlockingDocumentLink(ctx context.Context, riskID uuid.UUID) (bool, error)
	CountByOrgAndCycle(ctx context.Context, orgID uuid.UUID, cycle string) (int, error)

	PreviewPeriodRoster(ctx context.Context, orgID uuid.UUID, assessmentCycle string) (*entity.WorkingPaperRosterPreview, error)
	CreateWithPeriodRoster(ctx context.Context, wp *entity.WorkingPaper, revision string, decisions []entity.WorkingPaperRosterDecision) error
	ListSigningBlockers(ctx context.Context, workingPaperID uuid.UUID) ([]entity.WorkingPaperSigningBlocker, error)
}
