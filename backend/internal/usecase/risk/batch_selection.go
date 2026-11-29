package risk

import (
	"fmt"

	"github.com/google/uuid"
	"github.com/manris/backend/internal/domain/errors"
)

func validateRiskSelection(ids []uuid.UUID) ([]uuid.UUID, error) {
	const maxBatchSize = 100
	if len(ids) == 0 || len(ids) > maxBatchSize {
		return nil, fmt.Errorf("%w: pilih 1 sampai %d risiko", errors.ErrInvalidInput, maxBatchSize)
	}

	uniqueIDs := make([]uuid.UUID, 0, len(ids))
	seen := make(map[uuid.UUID]struct{}, len(ids))
	for _, id := range ids {
		if id == uuid.Nil {
			return nil, fmt.Errorf("%w: ID risiko tidak valid", errors.ErrInvalidInput)
		}
		if _, exists := seen[id]; !exists {
			seen[id] = struct{}{}
			uniqueIDs = append(uniqueIDs, id)
		}
	}
	return uniqueIDs, nil
}
