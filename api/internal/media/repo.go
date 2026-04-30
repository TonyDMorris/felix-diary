package media

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repo struct {
	pool *pgxpool.Pool
}

func NewRepo(pool *pgxpool.Pool) *Repo {
	return &Repo{pool: pool}
}

const cols = `id, r2_key, mime, size_bytes, width, height, duration_ms, status, created_at`

func (r *Repo) Create(ctx context.Context, key, mime string) (*Media, error) {
	row := r.pool.QueryRow(ctx,
		`insert into media (r2_key, mime) values ($1, $2) returning `+cols,
		key, mime,
	)
	return scan(row)
}

func (r *Repo) Get(ctx context.Context, id string) (*Media, error) {
	row := r.pool.QueryRow(ctx, `select `+cols+` from media where id = $1`, id)
	m, err := scan(row)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return m, nil
}

func (r *Repo) MarkReady(ctx context.Context, id string, size int64, width, height, durationMs int) (*Media, error) {
	row := r.pool.QueryRow(ctx, `
		update media
		set status = $1,
		    size_bytes = $2,
		    width = nullif($3, 0),
		    height = nullif($4, 0),
		    duration_ms = nullif($5, 0)
		where id = $6
		returning `+cols,
		StatusReady, size, width, height, durationMs, id,
	)
	return scan(row)
}

func (r *Repo) MarkFailed(ctx context.Context, id string) error {
	_, err := r.pool.Exec(ctx, `update media set status = $1 where id = $2`, StatusFailed, id)
	return err
}

// KeysByIDs batch-loads r2_key strings for a set of media IDs. Missing IDs are
// silently absent from the returned map (e.g. references to deleted media).
func (r *Repo) KeysByIDs(ctx context.Context, ids []string) (map[string]string, error) {
	out := map[string]string{}
	if len(ids) == 0 {
		return out, nil
	}
	rows, err := r.pool.Query(ctx, `select id, r2_key from media where id = any($1)`, ids)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var id, key string
		if err := rows.Scan(&id, &key); err != nil {
			return nil, err
		}
		out[id] = key
	}
	return out, rows.Err()
}

func scan(row pgx.Row) (*Media, error) {
	var m Media
	if err := row.Scan(&m.ID, &m.R2Key, &m.Mime, &m.SizeBytes, &m.Width, &m.Height, &m.DurationMs, &m.Status, &m.CreatedAt); err != nil {
		return nil, err
	}
	return &m, nil
}
