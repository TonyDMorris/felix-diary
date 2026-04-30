package blocks

import (
	"encoding/json"
	"strings"

	"github.com/microcosm-cc/bluemonday"
)

var textPolicy = func() *bluemonday.Policy {
	p := bluemonday.NewPolicy()
	p.AllowElements("p", "br", "strong", "b", "em", "i", "u", "s", "ul", "ol", "li", "h2", "h3")
	return p
}()

// SanitizeText takes a payload like {"html": "..."} and returns a payload with
// the html field cleaned. Anything not in the allowlist is stripped.
func SanitizeText(raw json.RawMessage) (json.RawMessage, error) {
	if len(raw) == 0 {
		return json.RawMessage(`{"html":""}`), nil
	}
	var body struct {
		HTML string `json:"html"`
	}
	if err := json.Unmarshal(raw, &body); err != nil {
		return nil, err
	}
	body.HTML = strings.TrimSpace(textPolicy.Sanitize(body.HTML))
	out, err := json.Marshal(body)
	if err != nil {
		return nil, err
	}
	return out, nil
}
