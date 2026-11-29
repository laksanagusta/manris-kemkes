package http

import (
	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"github.com/manris/backend/internal/middleware"
	approvaluc "github.com/manris/backend/internal/usecase/approval"
)

// ApprovalHandler handles HTTP requests for Approval operations using clean architecture
type ApprovalHandler struct {
	submitUC      *approvaluc.SubmitApprovalUseCase
	actionUC      *approvaluc.ApprovalActionUseCase
	getDetailUC   *approvaluc.GetApprovalDetailUseCase
	getByEntityUC *approvaluc.GetApprovalByEntityUseCase
}

// NewApprovalHandler creates a new approval handler
func NewApprovalHandler(
	submitUC *approvaluc.SubmitApprovalUseCase,
	actionUC *approvaluc.ApprovalActionUseCase,
	getDetailUC *approvaluc.GetApprovalDetailUseCase,
	getByEntityUC *approvaluc.GetApprovalByEntityUseCase,
) *ApprovalHandler {
	return &ApprovalHandler{
		submitUC:      submitUC,
		actionUC:      actionUC,
		getDetailUC:   getDetailUC,
		getByEntityUC: getByEntityUC,
	}
}

// GetDetail handles GET /api/approvals/:id
func (h *ApprovalHandler) GetDetail(c *fiber.Ctx) error {
	id := c.Params("id")
	if id == "" {
		return sendProblemDetails(c, 400, "Permintaan Tidak Valid", "https://api.manris.com/errors/bad-request", "ID persetujuan wajib diisi")
	}

	scope := middleware.GetAccessScope(c)
	var orgIDs []uuid.UUID
	if scope != nil && !scope.IsGlobal {
		orgIDs = scope.AccessibleOrgIDs
	}

	input := approvaluc.GetApprovalDetailInput{
		ApprovalID: id,
		OrgIDs:     orgIDs,
	}

	result, err := h.getDetailUC.Execute(c.Context(), input)
	if err != nil {
		return handleError(c, err)
	}

	return c.JSON(fiber.Map{"data": result})
}

// Submit handles POST /api/approvals/submit
func (h *ApprovalHandler) Submit(c *fiber.Ctx) error {
	var input approvaluc.SubmitApprovalInput
	if err := c.BodyParser(&input); err != nil {
		return sendProblemDetails(c, 400, "Permintaan Tidak Valid", "https://api.manris.com/errors/bad-request", "body permintaan tidak valid")
	}

	userID, ok := c.Locals("userId").(uuid.UUID)
	if !ok {
		return sendProblemDetails(c, 401, "Tidak Sah", "https://api.manris.com/errors/unauthorized", "tidak sah")
	}

	userRole, ok := c.Locals("role").(string)
	if !ok {
		return sendProblemDetails(c, 401, "Tidak Sah", "https://api.manris.com/errors/unauthorized", "tidak sah")
	}

	userName, ok := c.Locals("username").(string)
	if !ok {
		userName = ""
	}

	scope := middleware.GetAccessScope(c)
	var orgIDs []uuid.UUID
	if scope != nil && !scope.IsGlobal {
		orgIDs = scope.AccessibleOrgIDs
	}

	input.RequestedBy = userID.String()
	input.ActorName = userName
	input.Role = userRole
	input.OrgIDs = orgIDs

	if input.Notes == "" {
		input.Notes = "Submitted for approval by " + userName
	}

	result, err := h.submitUC.Execute(c.Context(), input)
	if err != nil {
		return handleError(c, err)
	}

	return c.Status(201).JSON(fiber.Map{"data": result})
}

// Action handles POST /api/approvals/:id/action
func (h *ApprovalHandler) Action(c *fiber.Ctx) error {
	approvalID := c.Params("id")
	if approvalID == "" {
		return sendProblemDetails(c, 400, "Permintaan Tidak Valid", "https://api.manris.com/errors/bad-request", "ID persetujuan wajib diisi")
	}

	var input approvaluc.ApprovalActionInput
	if err := c.BodyParser(&input); err != nil {
		return sendProblemDetails(c, 400, "Permintaan Tidak Valid", "https://api.manris.com/errors/bad-request", "body permintaan tidak valid")
	}

	userID, ok := c.Locals("userId").(uuid.UUID)
	if !ok {
		return sendProblemDetails(c, 401, "Tidak Sah", "https://api.manris.com/errors/unauthorized", "tidak sah")
	}

	userRole, ok := c.Locals("role").(string)
	if !ok {
		return sendProblemDetails(c, 401, "Tidak Sah", "https://api.manris.com/errors/unauthorized", "tidak sah")
	}

	userName, ok := c.Locals("username").(string)
	if !ok {
		userName = ""
	}

	scope := middleware.GetAccessScope(c)
	var orgIDs []uuid.UUID
	if scope != nil && !scope.IsGlobal {
		orgIDs = scope.AccessibleOrgIDs
	}

	input.ApprovalID = approvalID
	input.ActorID = userID.String()
	input.ActorRole = userRole
	input.ActorName = userName
	input.OrgIDs = orgIDs

	result, err := h.actionUC.Execute(c.Context(), input)
	if err != nil {
		return handleError(c, err)
	}

	return c.JSON(fiber.Map{"data": result})
}

// GetByEntity handles GET /api/approvals/by-entity
func (h *ApprovalHandler) GetByEntity(c *fiber.Ctx) error {
	requestType := c.Query("request_type")
	entityID := c.Query("entity_id")

	if requestType == "" || entityID == "" {
		return sendProblemDetails(c, 400, "Permintaan Tidak Valid", "https://api.manris.com/errors/bad-request", "request_type dan entity_id wajib diisi")
	}

	scope := middleware.GetAccessScope(c)
	var orgIDs []uuid.UUID
	if scope != nil && !scope.IsGlobal {
		orgIDs = scope.AccessibleOrgIDs
	}

	result, err := h.getByEntityUC.Execute(c.Context(), approvaluc.GetApprovalByEntityInput{
		RequestType: requestType,
		EntityID:    entityID,
		OrgIDs:      orgIDs,
	})
	if err != nil {
		return handleError(c, err)
	}

	return c.JSON(fiber.Map{"data": result})
}
