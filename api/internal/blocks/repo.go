package blocks

import (
	"context"
	"encoding/json"

	"github.com/jackc/pgx/v5/pgxpool"

	"felix/api/internal/pages"
)

type Repo struct {
	pool *pgxpool.Pool
}

func NewRepo(pool *pgxpool.Pool) *Repo {
	return &Repo{pool: pool}
}

const cols = `id, page_id, type, position, payload, media_id, created_at, updated_at`

func (r *Repo) ListByPage(ctx context.Context, pageID string) ([]pages.Block, error) {
	rows, err := r.pool.Query(ctx,
		`select `+cols+` from blocks where page_id = $1 order by position asc`,
		pageID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make([]pages.Block, 0)
	for rows.Next() {
		var b pages.Block
		if err := rows.Scan(&b.ID, &b.PageID, &b.Type, &b.Position, &b.Payload, &b.MediaID, &b.CreatedAt, &b.UpdatedAt); err != nil {
			return nil, err
		}
		out = append(out, b)
	}
	return out, rows.Err()
}

type Replacement struct {
	Type    string          `json:"type"`
	Payload json.RawMessage `json:"payload"`
	MediaID *string         `json:"media_id"`
}

// Replace deletes all blocks for the page and re-inserts the supplied list,
// numbering positions by slice index.
func (r *Repo) Replace(ctx context.Context, pageID string, items []Replacement) ([]pages.Block, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	if _, err := tx.Exec(ctx, `delete from blocks where page_id = $1`, pageID); err != nil {
		return nil, err
	}

	out := make([]pages.Block, 0, len(items))
	for i, it := range items {
		payload := it.Payload
		if len(payload) == 0 {
			payload = json.RawMessage("{}")
		}
		row := tx.QueryRow(ctx,
			`insert into blocks (page_id, type, position, payload, media_id)
			 values ($1, $2, $3, $4, $5) returning `+cols,
			pageID, it.Type, i, []byte(payload), it.MediaID,
		)
		var b pages.Block
		if err := row.Scan(&b.ID, &b.PageID, &b.Type, &b.Position, &b.Payload, &b.MediaID, &b.CreatedAt, &b.UpdatedAt); err != nil {
			return nil, err
		}
		out = append(out, b)
	}

	if _, err := tx.Exec(ctx, `update pages set updated_at = now() where id = $1`, pageID); err != nil {
		return nil, err
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return out, nil
}
