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
	// ID is the existing block ID to update in place. When nil (or unknown for
	// this page) the row is inserted as a new block. Preserving IDs keeps
	// child rows like wyr_votes attached across edits.
	ID      *string         `json:"id"`
	Type    string          `json:"type"`
	Payload json.RawMessage `json:"payload"`
	MediaID *string         `json:"media_id"`
}

// Replace synchronises the page's blocks with the supplied list: matching IDs
// are updated in place, unmatched IDs are inserted as new blocks, and any
// existing block whose ID isn't in the list is deleted. Positions are
// renumbered by slice index.
func (r *Repo) Replace(ctx context.Context, pageID string, items []Replacement) ([]pages.Block, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	rows, err := tx.Query(ctx, `select id from blocks where page_id = $1`, pageID)
	if err != nil {
		return nil, err
	}
	existing := make(map[string]bool)
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			rows.Close()
			return nil, err
		}
		existing[id] = true
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return nil, err
	}

	keep := make(map[string]bool, len(items))
	out := make([]pages.Block, 0, len(items))
	for i, it := range items {
		payload := it.Payload
		if len(payload) == 0 {
			payload = json.RawMessage("{}")
		}
		var b pages.Block
		if it.ID != nil && existing[*it.ID] {
			row := tx.QueryRow(ctx,
				`update blocks set type = $1, position = $2, payload = $3, media_id = $4, updated_at = now()
				 where id = $5 returning `+cols,
				it.Type, i, []byte(payload), it.MediaID, *it.ID,
			)
			if err := row.Scan(&b.ID, &b.PageID, &b.Type, &b.Position, &b.Payload, &b.MediaID, &b.CreatedAt, &b.UpdatedAt); err != nil {
				return nil, err
			}
		} else {
			row := tx.QueryRow(ctx,
				`insert into blocks (page_id, type, position, payload, media_id)
				 values ($1, $2, $3, $4, $5) returning `+cols,
				pageID, it.Type, i, []byte(payload), it.MediaID,
			)
			if err := row.Scan(&b.ID, &b.PageID, &b.Type, &b.Position, &b.Payload, &b.MediaID, &b.CreatedAt, &b.UpdatedAt); err != nil {
				return nil, err
			}
		}
		keep[b.ID] = true
		out = append(out, b)
	}

	toDelete := make([]string, 0)
	for id := range existing {
		if !keep[id] {
			toDelete = append(toDelete, id)
		}
	}
	if len(toDelete) > 0 {
		if _, err := tx.Exec(ctx, `delete from blocks where id = any($1)`, toDelete); err != nil {
			return nil, err
		}
	}

	if _, err := tx.Exec(ctx, `update pages set updated_at = now() where id = $1`, pageID); err != nil {
		return nil, err
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return out, nil
}
