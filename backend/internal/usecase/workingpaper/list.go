package workingpaper

import (
	"context"

	"github.com/manris/backend/internal/domain/entity"
	domainerrors "github.com/manris/backend/internal/domain/errors"
	"github.com/manris/backend/internal/domain/repository"
)

func (uc *UseCase) List(ctx context.Context, filter repository.WorkingPaperListFilter) ([]*entity.WorkingPaper, int, error) {
	filter.Page = max(filter.Page, 1)
	if filter.Limit <= 0 {
		filter.Limit = 20
	}
	filter.Limit = min(filter.Limit, 100)

	wps, total, err := uc.wpRepo.List(ctx, filter)
	if err != nil {
		return nil, 0, domainerrors.Wrap(err, "failed to list working papers")
	}

	if wps == nil {
		wps = make([]*entity.WorkingPaper, 0)
	}

	return wps, total, nil
}
