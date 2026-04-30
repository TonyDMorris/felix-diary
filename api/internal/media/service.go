package media

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"os"
	"path"
	"strings"
	"time"

	"felix/api/internal/probe"
	"felix/api/internal/r2"
)

type Service struct {
	Repo          *Repo
	R2            *r2.Client
	PublicBaseURL string // unsigned public domain (e.g. https://media.example.com); empty => fall back to presign
}

// PublicURLForKey returns the direct, unsigned URL for an R2 object key when
// PublicBaseURL is configured. Returns "" when not configured so callers can
// fall back to presigned URLs.
func (s *Service) PublicURLForKey(key string) string {
	if s.PublicBaseURL == "" {
		return ""
	}
	return s.PublicBaseURL + "/" + key
}

type InitInput struct {
	Filename string
	Mime     string
	Size     int64
}

type InitOutput struct {
	MediaID   string `json:"media_id"`
	UploadURL string `json:"upload_url"`
	R2Key     string `json:"r2_key"`
	Headers   map[string]string `json:"headers"`
}

const (
	maxSize       int64 = 200 * 1024 * 1024
	presignWindow       = 10 * time.Minute
)

func (s *Service) Init(ctx context.Context, in InitInput) (*InitOutput, error) {
	in.Mime = baseMime(in.Mime)
	if !allowedMime[in.Mime] {
		return nil, fmt.Errorf("unsupported mime type: %s", in.Mime)
	}
	if in.Size <= 0 || in.Size > maxSize {
		return nil, fmt.Errorf("invalid size")
	}
	key := newKey(in.Filename, in.Mime, time.Now().UTC())
	m, err := s.Repo.Create(ctx, key, in.Mime)
	if err != nil {
		return nil, err
	}
	url, err := s.R2.PresignPut(ctx, key, in.Mime, presignWindow)
	if err != nil {
		return nil, err
	}
	return &InitOutput{
		MediaID:   m.ID,
		UploadURL: url,
		R2Key:     key,
		Headers:   map[string]string{"Content-Type": in.Mime},
	}, nil
}

func (s *Service) Complete(ctx context.Context, id string) (*Media, error) {
	m, err := s.Repo.Get(ctx, id)
	if err != nil {
		return nil, err
	}
	if m.Status == StatusReady {
		return m, nil
	}

	size, _, err := s.R2.Head(ctx, m.R2Key)
	if err != nil {
		_ = s.Repo.MarkFailed(ctx, m.ID)
		return nil, fmt.Errorf("head object: %w", err)
	}

	width, height, durationMs := 0, 0, 0
	switch {
	case strings.HasPrefix(m.Mime, "image/"):
		obj, err := s.R2.Get(ctx, m.R2Key)
		if err == nil {
			defer obj.Body.Close()
			if info, perr := probe.Image(obj.Body); perr == nil {
				width = info.Width
				height = info.Height
			}
		}
	case strings.HasPrefix(m.Mime, "video/"), strings.HasPrefix(m.Mime, "audio/"):
		tmp, err := downloadToTemp(ctx, s.R2, m.R2Key, m.Mime)
		if err == nil {
			defer os.Remove(tmp)
			if info, perr := probe.AV(ctx, tmp); perr == nil {
				width = info.Width
				height = info.Height
				durationMs = info.DurationMs
			}
		}
	}

	updated, err := s.Repo.MarkReady(ctx, m.ID, size, width, height, durationMs)
	if err != nil {
		return nil, err
	}
	return updated, nil
}

func (s *Service) SignedGetURL(ctx context.Context, id string, ttl time.Duration) (string, *Media, error) {
	m, err := s.Repo.Get(ctx, id)
	if err != nil {
		return "", nil, err
	}
	if m.Status != StatusReady {
		return "", m, errors.New("media not ready")
	}
	url, err := s.R2.PresignGet(ctx, m.R2Key, ttl)
	if err != nil {
		return "", m, err
	}
	return url, m, nil
}

var allowedMime = map[string]bool{
	"image/jpeg":      true,
	"image/png":       true,
	"image/gif":       true,
	"image/webp":      true,
	"video/mp4":       true,
	"video/webm":      true,
	"video/quicktime": true,
	"audio/webm":      true,
	"audio/mpeg":      true,
	"audio/mp4":       true,
	"audio/ogg":       true,
	"audio/wav":       true,
	"audio/x-wav":     true,
}

func baseMime(mt string) string {
	mt = strings.ToLower(strings.TrimSpace(mt))
	if i := strings.IndexByte(mt, ';'); i >= 0 {
		mt = strings.TrimSpace(mt[:i])
	}
	return mt
}

func newKey(filename, mime string, now time.Time) string {
	b := make([]byte, 8)
	_, _ = rand.Read(b)
	id := hex.EncodeToString(b)
	ext := strings.ToLower(path.Ext(filename))
	if ext == "" {
		ext = extFromMime(mime)
	}
	return fmt.Sprintf("media/%04d/%02d/%s%s", now.Year(), int(now.Month()), id, ext)
}

func extFromMime(m string) string {
	switch m {
	case "image/jpeg":
		return ".jpg"
	case "image/png":
		return ".png"
	case "image/gif":
		return ".gif"
	case "image/webp":
		return ".webp"
	case "video/mp4":
		return ".mp4"
	case "video/webm":
		return ".webm"
	case "video/quicktime":
		return ".mov"
	case "audio/webm":
		return ".webm"
	case "audio/mpeg":
		return ".mp3"
	case "audio/mp4":
		return ".m4a"
	case "audio/ogg":
		return ".ogg"
	case "audio/wav", "audio/x-wav":
		return ".wav"
	}
	return ""
}

func downloadToTemp(ctx context.Context, c *r2.Client, key, mime string) (string, error) {
	obj, err := c.Get(ctx, key)
	if err != nil {
		return "", err
	}
	defer obj.Body.Close()
	f, err := os.CreateTemp("", "felix-media-*"+extFromMime(mime))
	if err != nil {
		return "", err
	}
	if _, err := io.Copy(f, obj.Body); err != nil {
		f.Close()
		os.Remove(f.Name())
		return "", err
	}
	f.Close()
	return f.Name(), nil
}
