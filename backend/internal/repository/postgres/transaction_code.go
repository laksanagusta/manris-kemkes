package postgres

import (
	"context"
	"fmt"
	"strconv"
	"strings"

	"github.com/jackc/pgx/v5"
)

// nextTransactionCode reserves a number across organizations. PostgreSQL
// sequences allow concurrent creation without recycling deleted records' codes.
func nextTransactionCode(ctx context.Context, db interface {
	QueryRow(context.Context, string, ...any) pgx.Row
}, sequence, prefix string) (int64, string, error) {
	var number int64
	if err := db.QueryRow(ctx, `SELECT nextval($1::text::regclass)`, sequence).Scan(&number); err != nil {
		return 0, "", fmt.Errorf("reserve %s code: %w", prefix, err)
	}
	return number, fmt.Sprintf("%s-%04d", prefix, number), nil
}

// migratedRiskCode maps an exact legacy generated code to its current spelling.
func migratedRiskCode(query string) string {
	query = strings.ToUpper(strings.TrimSpace(query))
	digits, ok := strings.CutPrefix(query, "R-")
	if !ok || len(digits) > 18 {
		return ""
	}
	number, err := strconv.ParseUint(digits, 10, 64)
	if err != nil || query != fmt.Sprintf("R-%03d", number) {
		return ""
	}
	return fmt.Sprintf("MR-%04d", number)
}
