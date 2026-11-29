package risk

import (
	"context"

	"github.com/google/uuid"
)

type riskDraftDeletionRepository interface {
	DeleteDrafts(ctx context.Context, ids, orgIDs []uuid.UUID) error
}

// DeleteRiskUseCase handles risk deletion business logic
type DeleteRiskUseCase struct {
	riskRepo riskDraftDeletionRepository
}

func NewDeleteRiskUseCase(riskRepo riskDraftDeletionRepository) *DeleteRiskUseCase {
	return &DeleteRiskUseCase{
		riskRepo: riskRepo,
	}
}

type DeleteRiskOutput struct {
	Message string
}

func (uc *DeleteRiskUseCase) Execute(ctx context.Context, id uuid.UUID, orgIDs []uuid.UUID) (*DeleteRiskOutput, error) {
	if err := uc.riskRepo.DeleteDrafts(ctx, []uuid.UUID{id}, orgIDs); err != nil {
		return nil, err
	}

	return &DeleteRiskOutput{
		Message: "Risk deleted successfully",
	}, nil
}

func (uc *DeleteRiskUseCase) ExecuteBatch(ctx context.Context, ids, orgIDs []uuid.UUID) (int, error) {
	uniqueIDs, err := validateRiskSelection(ids)
	if err != nil {
		return 0, err
	}

	if err := uc.riskRepo.DeleteDrafts(ctx, uniqueIDs, orgIDs); err != nil {
		return 0, err
	}
	return len(uniqueIDs), nil
}
