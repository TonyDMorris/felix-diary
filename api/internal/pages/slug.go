package pages

import (
	"crypto/rand"
	"encoding/hex"
	"strings"
	"time"
)

// AutoSlug generates a slug like "2026-04-29-ab12" so a kid can create pages
// without thinking about uniqueness.
func AutoSlug(now time.Time) string {
	b := make([]byte, 2)
	_, _ = rand.Read(b)
	return now.Format("2006-01-02") + "-" + hex.EncodeToString(b)
}

func NormalizeSlug(s string) string {
	s = strings.TrimSpace(strings.ToLower(s))
	out := make([]rune, 0, len(s))
	prevDash := false
	for _, r := range s {
		switch {
		case r >= 'a' && r <= 'z', r >= '0' && r <= '9':
			out = append(out, r)
			prevDash = false
		case r == '-' || r == ' ' || r == '_':
			if !prevDash && len(out) > 0 {
				out = append(out, '-')
				prevDash = true
			}
		}
	}
	for len(out) > 0 && out[len(out)-1] == '-' {
		out = out[:len(out)-1]
	}
	return string(out)
}
