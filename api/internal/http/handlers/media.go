package handlers

import (
	"errors"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"

	"felix/api/internal/http/responses"
	"felix/api/internal/media"
)

type MediaHandler struct {
	Service *media.Service
}

type initReq struct {
	Filename string `json:"filename"`
	Mime     string `json:"mime"`
	Size     int64  `json:"size"`
}

func (h *MediaHandler) Init(w http.ResponseWriter, r *http.Request) {
	var body initReq
	if err := responses.DecodeJSON(r, &body); err != nil {
		responses.Error(w, http.StatusBadRequest, "bad_request", "invalid json body")
		return
	}
	out, err := h.Service.Init(r.Context(), media.InitInput{
		Filename: body.Filename,
		Mime:     body.Mime,
		Size:     body.Size,
	})
	if err != nil {
		responses.Error(w, http.StatusBadRequest, "bad_request", err.Error())
		return
	}
	responses.JSON(w, http.StatusOK, out)
}

func (h *MediaHandler) Complete(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	m, err := h.Service.Complete(r.Context(), id)
	if err != nil {
		if errors.Is(err, media.ErrNotFound) {
			responses.Error(w, http.StatusNotFound, "not_found", "no such media")
			return
		}
		responses.Error(w, http.StatusInternalServerError, "internal", "could not finalise upload")
		return
	}
	responses.JSON(w, http.StatusOK, m)
}

func (h *MediaHandler) Get(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	// When a public R2 domain is configured, return the direct unsigned URL.
	// Saves a presign round-trip and means the admin's <img>/<audio>/<video>
	// preview hits the same domain end-users do (so it gets CDN-cached).
	if h.Service.PublicBaseURL != "" {
		m, err := h.Service.Repo.Get(r.Context(), id)
		if err != nil {
			if errors.Is(err, media.ErrNotFound) {
				responses.Error(w, http.StatusNotFound, "not_found", "no such media")
				return
			}
			responses.Error(w, http.StatusInternalServerError, "internal", "could not load media")
			return
		}
		responses.JSON(w, http.StatusOK, map[string]any{
			"media": m,
			"url":   h.Service.PublicURLForKey(m.R2Key),
		})
		return
	}
	url, m, err := h.Service.SignedGetURL(r.Context(), id, 30*time.Minute)
	if err != nil {
		if errors.Is(err, media.ErrNotFound) {
			responses.Error(w, http.StatusNotFound, "not_found", "no such media")
			return
		}
		responses.Error(w, http.StatusBadRequest, "not_ready", "media not ready yet")
		return
	}
	responses.JSON(w, http.StatusOK, map[string]any{
		"media": m,
		"url":   url,
	})
}

func (h *MediaHandler) PublicGet(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	// Backwards-compatible fallback: any client still hitting this endpoint
	// gets redirected to the direct public URL when configured.
	if h.Service.PublicBaseURL != "" {
		m, err := h.Service.Repo.Get(r.Context(), id)
		if err != nil {
			responses.Error(w, http.StatusNotFound, "not_found", "no such media")
			return
		}
		w.Header().Set("Cache-Control", "public, max-age=86400")
		http.Redirect(w, r, h.Service.PublicURLForKey(m.R2Key), http.StatusMovedPermanently)
		return
	}
	url, _, err := h.Service.SignedGetURL(r.Context(), id, time.Hour)
	if err != nil {
		responses.Error(w, http.StatusNotFound, "not_found", "no such media")
		return
	}
	w.Header().Set("Cache-Control", "public, max-age=3600")
	http.Redirect(w, r, url, http.StatusFound)
}
