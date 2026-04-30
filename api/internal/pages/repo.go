package pages

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var ErrNotFound = errors.New("page not found")

type Repo struct {
	pool *pgxpool.Pool
}

func NewRepo(pool *pgxpool.Pool) *Repo {
	return &Repo{pool: pool}
}

const pageCols = `id, slug, title, title_style, background_color, theme_override, position, published_at, created_at, updated_at`

func scanPage(row pgx.Row) (*Page, error) {
	var p Page
	if err := row.Scan(&p.ID, &p.Slug, &p.Title, &p.TitleStyle, &p.BackgroundColor, &p.ThemeOverride, &p.Position, &p.PublishedAt, &p.CreatedAt, &p.UpdatedAt); err != nil {
		return nil, err
	}
	return &p, nil
}

func (r *Repo) Create(ctx context.Context, slug, title string) (*Page, error) {
	row := r.pool.QueryRow(ctx,
		`insert into pages (slug, title) values ($1, $2) returning `+pageCols,
		slug, title,
	)
	return scanPage(row)
}

func (r *Repo) Get(ctx context.Context, id string) (*Page, error) {
	row := r.pool.QueryRow(ctx, `select `+pageCols+` from pages where id = $1`, id)
	p, err := scanPage(row)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return p, nil
}

func (r *Repo) GetBySlug(ctx context.Context, slug string) (*Page, error) {
	row := r.pool.QueryRow(ctx, `select `+pageCols+` from pages where slug = $1`, slug)
	p, err := scanPage(row)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return p, nil
}

// Neighbors returns the slugs of the published pages immediately older (prev)
// and newer (next) than p, ordered by published_at. Drafts are excluded.
// Returns nil for either slug when there is no neighbour on that side.
func (r *Repo) Neighbors(ctx context.Context, p *Page) (prevSlug, nextSlug *string, err error) {
	if p == nil || p.PublishedAt == nil {
		return nil, nil, nil
	}
	var prev, next *string
	row := r.pool.QueryRow(ctx,
		`select slug from pages where published_at is not null and published_at < $1
		 order by published_at desc limit 1`,
		*p.PublishedAt,
	)
	var s string
	if err := row.Scan(&s); err == nil {
		prev = &s
	} else if !errors.Is(err, pgx.ErrNoRows) {
		return nil, nil, err
	}
	row = r.pool.QueryRow(ctx,
		`select slug from pages where published_at is not null and published_at > $1
		 order by published_at asc limit 1`,
		*p.PublishedAt,
	)
	var s2 string
	if err := row.Scan(&s2); err == nil {
		next = &s2
	} else if !errors.Is(err, pgx.ErrNoRows) {
		return nil, nil, err
	}
	return prev, next, nil
}

func (r *Repo) GetLatestPublished(ctx context.Context) (*Page, error) {
	row := r.pool.QueryRow(ctx,
		`select `+pageCols+` from pages where published_at is not null order by published_at desc limit 1`,
	)
	p, err := scanPage(row)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return p, nil
}

func (r *Repo) List(ctx context.Context, limit, offset int) ([]Page, error) {
	rows, err := r.pool.Query(ctx,
		`select `+pageCols+` from pages order by position asc, created_at desc limit $1 offset $2`,
		limit, offset,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := make([]Page, 0)
	for rows.Next() {
		var p Page
		if err := rows.Scan(&p.ID, &p.Slug, &p.Title, &p.TitleStyle, &p.BackgroundColor, &p.ThemeOverride, &p.Position, &p.PublishedAt, &p.CreatedAt, &p.UpdatedAt); err != nil {
			return nil, err
		}
		out = append(out, p)
	}
	return out, rows.Err()
}

type Patch struct {
	Slug            *string          `json:"slug"`
	Title           *string          `json:"title"`
	TitleStyle      *json.RawMessage `json:"title_style"`
	BackgroundColor *string          `json:"background_color"`
	ThemeOverride   *string          `json:"theme_override"`
	Position        *int             `json:"position"`
}

func (r *Repo) Patch(ctx context.Context, id string, p Patch) (*Page, error) {
	sets := []string{}
	args := []any{}
	add := func(col string, v any) {
		args = append(args, v)
		sets = append(sets, fmt.Sprintf("%s = $%d", col, len(args)))
	}
	if p.Slug != nil {
		add("slug", *p.Slug)
	}
	if p.Title != nil {
		add("title", *p.Title)
	}
	if p.TitleStyle != nil {
		add("title_style", []byte(*p.TitleStyle))
	}
	if p.BackgroundColor != nil {
		add("background_color", *p.BackgroundColor)
	}
	if p.ThemeOverride != nil {
		if *p.ThemeOverride == "" {
			add("theme_override", nil)
		} else {
			add("theme_override", *p.ThemeOverride)
		}
	}
	if p.Position != nil {
		add("position", *p.Position)
	}
	if len(sets) == 0 {
		return r.Get(ctx, id)
	}
	sets = append(sets, "updated_at = now()")
	args = append(args, id)
	q := `update pages set ` + strings.Join(sets, ", ") + fmt.Sprintf(" where id = $%d returning ", len(args)) + pageCols
	row := r.pool.QueryRow(ctx, q, args...)
	page, err := scanPage(row)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return page, nil
}

func (r *Repo) Delete(ctx context.Context, id string) error {
	tag, err := r.pool.Exec(ctx, `delete from pages where id = $1`, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func (r *Repo) Publish(ctx context.Context, id string, publish bool) (*Page, error) {
	var q string
	if publish {
		q = `update pages set published_at = now(), updated_at = now() where id = $1 returning ` + pageCols
	} else {
		q = `update pages set published_at = null, updated_at = now() where id = $1 returning ` + pageCols
	}
	row := r.pool.QueryRow(ctx, q, id)
	page, err := scanPage(row)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return page, nil
}

func (r *Repo) Reorder(ctx context.Context, ordered []struct {
	ID       string `json:"id"`
	Position int    `json:"position"`
}) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	for _, item := range ordered {
		if _, err := tx.Exec(ctx, `update pages set position = $1, updated_at = now() where id = $2`, item.Position, item.ID); err != nil {
			return err
		}
	}
	return tx.Commit(ctx)
}
