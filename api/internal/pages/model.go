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
	ID         string            `json:"id"`
	PageID     string            `json:"page_id"`
	Type       string            `json:"type"`
	Position   int               `json:"position"`
	Payload    json.RawMessage   `json:"payload"`
	MediaID    *string           `json:"media_id"`
	CreatedAt  time.Time         `json:"created_at"`
	UpdatedAt  time.Time         `json:"updated_at"`
	VoteCounts *VoteCounts       `json:"vote_counts,omitempty"`
	// MediaURL is the direct public URL for single-asset blocks
	// (image/video/audio). Set on public responses when S3_PUBLIC_BASE_URL is
	// configured.
	MediaURL *string `json:"media_url,omitempty"`
	// MediaURLs holds resolved URLs for multi-asset blocks like wyr (keys "a",
	// "b" matching option_a_media_id / option_b_media_id).
	MediaURLs map[string]string `json:"media_urls,omitempty"`
}

// VoteCounts is set on Block only for type='wyr' in public responses.
type VoteCounts struct {
	A int `json:"a"`
	B int `json:"b"`
}
