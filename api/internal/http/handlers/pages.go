package handlers

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"time"

	"github.com/go-chi/chi/v5"

	"felix/api/internal/blocks"
	"felix/api/internal/http/responses"
	"felix/api/internal/media"
	"felix/api/internal/pages"
)

type PagesHandler struct {
	Repo   *pages.Repo
	Blocks *blocks.Repo
	Votes  *blocks.VotesRepo
	Media  *media.Service
}

// wyrPayload is the subset of fields we need to resolve wyr-block media URLs.
type wyrPayload struct {
	OptionAMediaID *string `json:"option_a_media_id"`
	OptionBMediaID *string `json:"option_b_media_id"`
}

// attachMediaURLs resolves the direct public URL for every media-bearing block
// on the page in a single batched lookup, using S3_PUBLIC_BASE_URL. When that
// is not configured the function is a no-op and the frontend falls back to the
// /api/v1/public/media/{id} redirect endpoint.
func (h *PagesHandler) attachMediaURLs(ctx context.Context, bl []pages.Block) ([]pages.Block, error) {
	if h.Media == nil || h.Media.PublicBaseURL == "" {
		return bl, nil
	}
	// Collect every media id referenced — by direct block.media_id and inside
	// wyr block payloads — so we can do one round-trip to fetch r2_keys.
	idSet := map[string]struct{}{}
	wyrPayloads := make([]*wyrPayload, len(bl))
	for i := range bl {
		if bl[i].MediaID != nil {
			idSet[*bl[i].MediaID] = struct{}{}
		}
		if bl[i].Type == "wyr" && len(bl[i].Payload) > 0 {
			var p wyrPayload
			if err := json.Unmarshal(bl[i].Payload, &p); err == nil {
				wyrPayloads[i] = &p
				if p.OptionAMediaID != nil {
					idSet[*p.OptionAMediaID] = struct{}{}
				}
				if p.OptionBMediaID != nil {
					idSet[*p.OptionBMediaID] = struct{}{}
				}
			}
		}
	}
	if len(idSet) == 0 {
		return bl, nil
	}
	ids := make([]string, 0, len(idSet))
	for id := range idSet {
		ids = append(ids, id)
	}
	keys, err := h.Media.Repo.KeysByIDs(ctx, ids)
	if err != nil {
		return nil, err
	}
	urlFor := func(id string) (string, bool) {
		key, ok := keys[id]
		if !ok {
			return "", false
		}
		return h.Media.PublicURLForKey(key), true
	}
	for i := range bl {
		if bl[i].MediaID != nil {
			if u, ok := urlFor(*bl[i].MediaID); ok {
				bl[i].MediaURL = &u
			}
		}
		if p := wyrPayloads[i]; p != nil {
			urls := map[string]string{}
			if p.OptionAMediaID != nil {
				if u, ok := urlFor(*p.OptionAMediaID); ok {
					urls["a"] = u
				}
			}
			if p.OptionBMediaID != nil {
				if u, ok := urlFor(*p.OptionBMediaID); ok {
					urls["b"] = u
				}
			}
			if len(urls) > 0 {
				bl[i].MediaURLs = urls
			}
		}
	}
	return bl, nil
}

// attachVoteCounts populates VoteCounts on every wyr block in bl, using a
// single grouped query for the page. Blocks with no votes get a zero-counts
// pointer so the frontend can render `0 / 0` rather than hide the bar.
func (h *PagesHandler) attachVoteCounts(ctx context.Context, pageID string, bl []pages.Block) ([]pages.Block, error) {
	counts, err := h.Votes.CountsForPage(ctx, pageID)
	if err != nil {
		return nil, err
	}
	for i := range bl {
		if bl[i].Type != "wyr" {
			continue
		}
		c := counts[bl[i].ID]
		bl[i].VoteCounts = &pages.VoteCounts{A: c.A, B: c.B}
	}
	return bl, nil
}

func (h *PagesHandler) List(w http.ResponseWriter, r *http.Request) {
	limit := atoiDefault(r.URL.Query().Get("limit"), 50)
	offset := atoiDefault(r.URL.Query().Get("offset"), 0)
	if limit > 200 {
		limit = 200
	}
	list, err := h.Repo.List(r.Context(), limit, offset)
	if err != nil {
		responses.Error(w, http.StatusInternalServerError, "internal", "could not list pages")
		return
	}
	responses.JSON(w, http.StatusOK, map[string]any{"pages": list})
}

type createPageReq struct {
	Title string `json:"title"`
	Slug  string `json:"slug"`
}

func (h *PagesHandler) Create(w http.ResponseWriter, r *http.Request) {
	var body createPageReq
	_ = responses.DecodeJSON(r, &body)
	slug := pages.NormalizeSlug(body.Slug)
	if slug == "" {
		slug = pages.AutoSlug(time.Now().UTC())
	}
	p, err := h.Repo.Create(r.Context(), slug, body.Title)
	if err != nil {
		responses.Error(w, http.StatusInternalServerError, "internal", "could not create page")
		return
	}
	responses.JSON(w, http.StatusCreated, p)
}

func (h *PagesHandler) Get(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	p, err := h.Repo.Get(r.Context(), id)
	if err != nil {
		if errors.Is(err, pages.ErrNotFound) {
			responses.Error(w, http.StatusNotFound, "not_found", "no such page")
			return
		}
		responses.Error(w, http.StatusInternalServerError, "internal", "could not load page")
		return
	}
	bl, err := h.Blocks.ListByPage(r.Context(), p.ID)
	if err != nil {
		responses.Error(w, http.StatusInternalServerError, "internal", "could not load blocks")
		return
	}
	bl, err = h.attachVoteCounts(r.Context(), p.ID, bl)
	if err != nil {
		responses.Error(w, http.StatusInternalServerError, "internal", "could not load vote counts")
		return
	}
	bl, err = h.attachMediaURLs(r.Context(), bl)
	if err != nil {
		responses.Error(w, http.StatusInternalServerError, "internal", "could not load media urls")
		return
	}
	responses.JSON(w, http.StatusOK, pages.PageWithBlocks{Page: *p, Blocks: bl})
}

func (h *PagesHandler) Patch(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	var body pages.Patch
	if err := responses.DecodeJSON(r, &body); err != nil {
		responses.Error(w, http.StatusBadRequest, "bad_request", "invalid json body")
		return
	}
	if body.Slug != nil {
		s := pages.NormalizeSlug(*body.Slug)
		body.Slug = &s
	}
	p, err := h.Repo.Patch(r.Context(), id, body)
	if err != nil {
		if errors.Is(err, pages.ErrNotFound) {
			responses.Error(w, http.StatusNotFound, "not_found", "no such page")
			return
		}
		responses.Error(w, http.StatusInternalServerError, "internal", "could not update page")
		return
	}
	responses.JSON(w, http.StatusOK, p)
}

func (h *PagesHandler) Delete(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if err := h.Repo.Delete(r.Context(), id); err != nil {
		if errors.Is(err, pages.ErrNotFound) {
			responses.Error(w, http.StatusNotFound, "not_found", "no such page")
			return
		}
		responses.Error(w, http.StatusInternalServerError, "internal", "could not delete page")
		return
	}
	responses.NoContent(w)
}

func (h *PagesHandler) Publish(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	p, err := h.Repo.Publish(r.Context(), id, true)
	if err != nil {
		if errors.Is(err, pages.ErrNotFound) {
			responses.Error(w, http.StatusNotFound, "not_found", "no such page")
			return
		}
		responses.Error(w, http.StatusInternalServerError, "internal", "could not publish")
		return
	}
	responses.JSON(w, http.StatusOK, p)
}

func (h *PagesHandler) Unpublish(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	p, err := h.Repo.Publish(r.Context(), id, false)
	if err != nil {
		if errors.Is(err, pages.ErrNotFound) {
			responses.Error(w, http.StatusNotFound, "not_found", "no such page")
			return
		}
		responses.Error(w, http.StatusInternalServerError, "internal", "could not unpublish")
		return
	}
	responses.JSON(w, http.StatusOK, p)
}

type reorderItem struct {
	ID       string `json:"id"`
	Position int    `json:"position"`
}

func (h *PagesHandler) Reorder(w http.ResponseWriter, r *http.Request) {
	var body []reorderItem
	if err := responses.DecodeJSON(r, &body); err != nil {
		responses.Error(w, http.StatusBadRequest, "bad_request", "invalid json body")
		return
	}
	conv := make([]struct {
		ID       string `json:"id"`
		Position int    `json:"position"`
	}, len(body))
	for i, b := range body {
		conv[i].ID = b.ID
		conv[i].Position = b.Position
	}
	if err := h.Repo.Reorder(r.Context(), conv); err != nil {
		responses.Error(w, http.StatusInternalServerError, "internal", "could not reorder")
		return
	}
	responses.NoContent(w)
}

func (h *PagesHandler) PublicLatest(w http.ResponseWriter, r *http.Request) {
	p, err := h.Repo.GetLatestPublished(r.Context())
	if err != nil {
		if errors.Is(err, pages.ErrNotFound) {
			responses.JSON(w, http.StatusOK, nil)
			return
		}
		responses.Error(w, http.StatusInternalServerError, "internal", "could not load latest")
		return
	}
	bl, err := h.Blocks.ListByPage(r.Context(), p.ID)
	if err != nil {
		responses.Error(w, http.StatusInternalServerError, "internal", "could not load blocks")
		return
	}
	bl, err = h.attachVoteCounts(r.Context(), p.ID, bl)
	if err != nil {
		responses.Error(w, http.StatusInternalServerError, "internal", "could not load vote counts")
		return
	}
	bl, err = h.attachMediaURLs(r.Context(), bl)
	if err != nil {
		responses.Error(w, http.StatusInternalServerError, "internal", "could not load media urls")
		return
	}
	prev, next, err := h.Repo.Neighbors(r.Context(), p)
	if err != nil {
		responses.Error(w, http.StatusInternalServerError, "internal", "could not load neighbours")
		return
	}
	responses.JSON(w, http.StatusOK, pages.PageWithBlocks{Page: *p, Blocks: bl, PrevSlug: prev, NextSlug: next})
}

func (h *PagesHandler) PublicBySlug(w http.ResponseWriter, r *http.Request) {
	slug := chi.URLParam(r, "slug")
	p, err := h.Repo.GetBySlug(r.Context(), slug)
	if err != nil || p.PublishedAt == nil {
		responses.Error(w, http.StatusNotFound, "not_found", "no such page")
		return
	}
	bl, err := h.Blocks.ListByPage(r.Context(), p.ID)
	if err != nil {
		responses.Error(w, http.StatusInternalServerError, "internal", "could not load blocks")
		return
	}
	bl, err = h.attachVoteCounts(r.Context(), p.ID, bl)
	if err != nil {
		responses.Error(w, http.StatusInternalServerError, "internal", "could not load vote counts")
		return
	}
	bl, err = h.attachMediaURLs(r.Context(), bl)
	if err != nil {
		responses.Error(w, http.StatusInternalServerError, "internal", "could not load media urls")
		return
	}
	prev, next, err := h.Repo.Neighbors(r.Context(), p)
	if err != nil {
		responses.Error(w, http.StatusInternalServerError, "internal", "could not load neighbours")
		return
	}
	responses.JSON(w, http.StatusOK, pages.PageWithBlocks{Page: *p, Blocks: bl, PrevSlug: prev, NextSlug: next})
}

func atoiDefault(s string, def int) int {
	if s == "" {
		return def
	}
	i, err := strconv.Atoi(s)
	if err != nil {
		return def
	}
	return i
}
