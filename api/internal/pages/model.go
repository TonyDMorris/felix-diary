package pages

import (
	"encoding/json"
	"time"
)

type Page struct {
	ID              string          `json:"id"`
	Slug            string          `json:"slug"`
	Title           string          `json:"title"`
	TitleStyle      json.RawMessage `json:"title_style"`
	BackgroundColor string          `json:"background_color"`
	ThemeOverride   *string         `json:"theme_override"`
	Position        int             `json:"position"`
	PublishedAt     *time.Time      `json:"published_at"`
	CreatedAt       time.Time       `json:"created_at"`
	UpdatedAt       time.Time       `json:"updated_at"`
}

type PageWithBlocks struct {
	Page
	Blocks   []Block `json:"blocks"`
	PrevSlug *string `json:"prev_slug"`
	NextSlug *string `json:"next_slug"`
}

type Block struct {
	ID         string          `json:"id"`
	PageID     string          `json:"page_id"`
	Type       string          `json:"type"`
	Position   int             `json:"position"`
	Payload    json.RawMessage `json:"payload"`
	MediaID    *string         `json:"media_id"`
	CreatedAt  time.Time       `json:"created_at"`
	UpdatedAt  time.Time       `json:"updated_at"`
	VoteCounts *VoteCounts     `json:"vote_counts,omitempty"`
}

// VoteCounts is set on Block only for type='wyr' in public responses.
type VoteCounts struct {
	A int `json:"a"`
	B int `json:"b"`
}
