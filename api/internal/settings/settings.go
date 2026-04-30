package settings

import (
	"context"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

type Settings struct {
	Theme     string    `json:"theme"`
	SiteTitle string    `json:"site_title"`
	UpdatedAt time.Time `json:"updated_at"`
}

type Repo struct {
	pool *pgxpool.Pool
}

func NewRepo(pool *pgxpool.Pool) *Repo {
	return &Repo{pool: pool}
}

func (r *Repo) Get(ctx context.Context) (*Settings, error) {
	row := r.pool.QueryRow(ctx, `select theme, site_title, updated_at from site_settings where id = 1`)
	var s Settings
	if err := row.Scan(&s.Theme, &s.SiteTitle, &s.UpdatedAt); err != nil {
		return nil, err
	}
	return &s, nil
}

type Update struct {
	Theme     *string `json:"theme"`
	SiteTitle *string `json:"site_title"`
}

func (r *Repo) Update(ctx context.Context, u Update) (*Settings, error) {
	if u.Theme != nil {
		if _, err := r.pool.Exec(ctx, `update site_settings set theme = $1, updated_at = now() where id = 1`, *u.Theme); err != nil {
			return nil, err
		}
	}
	if u.SiteTitle != nil {
		if _, err := r.pool.Exec(ctx, `update site_settings set site_title = $1, updated_at = now() where id = 1`, *u.SiteTitle); err != nil {
			return nil, err
		}
	}
	return r.Get(ctx)
}
