package media

import (
	"errors"
	"time"
)

const (
	StatusPending = "pending"
	StatusReady   = "ready"
	StatusFailed  = "failed"
)

var ErrNotFound = errors.New("media not found")

type Media struct {
	ID         string    `json:"id"`
	R2Key      string    `json:"r2_key"`
	Mime       string    `json:"mime"`
	SizeBytes  *int64    `json:"size_bytes"`
	Width      *int      `json:"width"`
	Height     *int      `json:"height"`
	DurationMs *int      `json:"duration_ms"`
	Status     string    `json:"status"`
	CreatedAt  time.Time `json:"created_at"`
}
