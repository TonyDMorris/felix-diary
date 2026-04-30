package blocks

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var ErrNotPoll = errors.New("block is not a poll")

type VotesRepo struct {
	pool *pgxpool.Pool
}

func NewVotesRepo(pool *pgxpool.Pool) *VotesRepo {
	return &VotesRepo{pool: pool}
}

type VoteCounts struct {
	A int `json:"a"`
	B int `json:"b"`
}

// Insert records a vote, but only if the target block exists and has type 'wyr'.
// Returns ErrNotPoll if the block is missing or the wrong type.
func (r *VotesRepo) Insert(ctx context.Context, blockID, choice string) error {
	var id string
	err := r.pool.QueryRow(ctx,
		`insert into wyr_votes (block_id, choice)
		 select id, $2 from blocks where id = $1 and type = 'wyr'
		 returning id`,
		blockID, choice,
	).Scan(&id)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrNotPoll
		}
		return err
	}
	return nil
}

func (r *VotesRepo) CountsForBlock(ctx context.Context, blockID string) (VoteCounts, error) {
	var c VoteCounts
	rows, err := r.pool.Query(ctx,
		`select choice, count(*) from wyr_votes where block_id = $1 group by choice`,
		blockID,
	)
	if err != nil {
		return c, err
	}
	defer rows.Close()
	for rows.Next() {
		var choice string
		var n int
		if err := rows.Scan(&choice, &n); err != nil {
			return c, err
		}
		switch choice {
		case "a":
			c.A = n
		case "b":
			c.B = n
		}
	}
	return c, rows.Err()
}

// CountsForPage returns vote counts keyed by block_id for every wyr block on the page.
// Blocks with no votes yet are not included; callers should default to zero counts.
func (r *VotesRepo) CountsForPage(ctx context.Context, pageID string) (map[string]VoteCounts, error) {
	rows, err := r.pool.Query(ctx,
		`select v.block_id, v.choice, count(*)
		 from wyr_votes v
		 join blocks b on b.id = v.block_id
		 where b.page_id = $1 and b.type = 'wyr'
		 group by v.block_id, v.choice`,
		pageID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := map[string]VoteCounts{}
	for rows.Next() {
		var blockID, choice string
		var n int
		if err := rows.Scan(&blockID, &choice, &n); err != nil {
			return nil, err
		}
		c := out[blockID]
		switch choice {
		case "a":
			c.A = n
		case "b":
			c.B = n
		}
		out[blockID] = c
	}
	return out, rows.Err()
}
