package risk

import (
	"context"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/manris/backend/internal/domain/entity"
	"github.com/manris/backend/internal/domain/errors"
)

type riskArchiveRepository interface {
	GetByID(ctx context.Context, id uuid.UUID, orgIDs []uuid.UUID) (*entity.Risk, error)
	UpdateArchiveMetadata(ctx context.Context, risk *entity.Risk, actorID uuid.UUID) error
}

type archiveRiskCommandRepository interface {
	ArchiveRisks(ctx context.Context, ids, orgIDs []uuid.UUID, at time.Time, reason string, actor uuid.UUID) error
}

type ArchiveRiskUseCase struct {
	riskRepo archiveRiskCommandRepository
}

func NewArchiveRiskUseCase(riskRepo archiveRiskCommandRepository) *ArchiveRiskUseCase {
	return &ArchiveRiskUseCase{riskRepo: riskRepo}
}

type ArchiveRiskInput struct {
	ID     uuid.UUID `json:"id"`
	Reason string    `json:"reason"`
	Note   string    `json:"note"`
}

type ArchiveRiskOutput struct {
	Message        string     `json:"message"`
	ArchivedAt     *time.Time `json:"archivedAt,omitempty"`
	ArchivedReason string     `json:"archivedReason"`
}

type ArchiveRiskBatchInput struct {
	IDs    []uuid.UUID `json:"ids"`
	Reason string      `json:"reason"`
}

func (uc *ArchiveRiskUseCase) ExecuteBatch(ctx context.Context, input ArchiveRiskBatchInput, orgIDs []uuid.UUID, scope *entity.AccessScope) (int, error) {
	ids, err := validateRiskSelection(input.IDs)
	if err != nil {
		return 0, err
	}
	if _, err := uc.archive(ctx, ids, orgIDs, input.Reason, "", scope); err != nil {
		return 0, err
	}
	return len(ids), nil
}

func (uc *ArchiveRiskUseCase) Execute(ctx context.Context, input ArchiveRiskInput, orgIDs []uuid.UUID, scope *entity.AccessScope) (*ArchiveRiskOutput, error) {
	return uc.archive(ctx, []uuid.UUID{input.ID}, orgIDs, input.Reason, input.Note, scope)
}

func (uc *ArchiveRiskUseCase) archive(ctx context.Context, ids, orgIDs []uuid.UUID, reason, note string, scope *entity.AccessScope) (*ArchiveRiskOutput, error) {
	if err := ensureRiskArchiveRole(scope); err != nil {
		return nil, err
	}
	if !scope.IsGlobal {
		if scope.OrganizationID == nil || *scope.OrganizationID == uuid.Nil ||
			(len(orgIDs) > 0 && !slices.Contains(orgIDs, *scope.OrganizationID)) {
			return nil, errors.ErrForbidden
		}
		orgIDs = []uuid.UUID{*scope.OrganizationID}
	}
	reason = strings.TrimSpace(reason)
	if reason == "" {
		return nil, errors.ErrArchiveReasonRequired
	}
	if note = strings.TrimSpace(note); note != "" {
		reason += ": " + note
	}

	now := time.Now().UTC()
	if err := uc.riskRepo.ArchiveRisks(ctx, ids, orgIDs, now, reason, scope.UserID); err != nil {
		return nil, err
	}
	return &ArchiveRiskOutput{
		Message:        "Risk archived successfully",
		ArchivedAt:     &now,
		ArchivedReason: reason,
	}, nil
}

type RestoreRiskUseCase struct {
	riskRepo riskArchiveRepository
}

func NewRestoreRiskUseCase(riskRepo riskArchiveRepository) *RestoreRiskUseCase {
	return &RestoreRiskUseCase{riskRepo: riskRepo}
}

type RestoreRiskInput struct {
	ID uuid.UUID `json:"id"`
}

type RestoreRiskOutput struct {
	Message string `json:"message"`
}

func (uc *RestoreRiskUseCase) Execute(ctx context.Context, input RestoreRiskInput, orgIDs []uuid.UUID, scope *entity.AccessScope) (*RestoreRiskOutput, error) {
	risk, err := uc.riskRepo.GetByID(ctx, input.ID, orgIDs)
	if err != nil {
		return nil, errors.ErrRiskNotFound
	}

	if err := ensureRiskArchiveWriteAllowed(risk, scope); err != nil {
		return nil, err
	}
	if risk.ArchivedAt == nil {
		return nil, errors.ErrRiskNotArchived
	}

	risk.ArchivedAt = nil
	risk.ArchivedReason = ""

	if err := uc.riskRepo.UpdateArchiveMetadata(ctx, risk, scope.UserID); err != nil {
		return nil, errors.Wrap(err, "failed to restore risk")
	}

	return &RestoreRiskOutput{Message: "Risk restored successfully"}, nil
}

func ensureRiskArchiveRole(scope *entity.AccessScope) error {
	if scope == nil {
		return errors.ErrForbidden
	}
	role := entity.NormalizeRole(scope.Role)
	if role != entity.RoleSuperAdmin && role != entity.RoleUnit {
		return errors.ErrForbidden
	}
	return nil
}

func ensureRiskArchiveWriteAllowed(risk *entity.Risk, scope *entity.AccessScope) error {
	if err := ensureRiskArchiveRole(scope); err != nil {
		return err
	}
	if risk.OrganizationID != nil && !scope.CanWrite(*risk.OrganizationID) {
		return errors.ErrForbidden
	}
	return nil
}
