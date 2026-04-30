package handlers

import (
	"net/http"

	"felix/api/internal/http/responses"
	"felix/api/internal/settings"
)

type SettingsHandler struct {
	Repo *settings.Repo
}

func (h *SettingsHandler) Get(w http.ResponseWriter, r *http.Request) {
	s, err := h.Repo.Get(r.Context())
	if err != nil {
		responses.Error(w, http.StatusInternalServerError, "internal", "could not load settings")
		return
	}
	responses.JSON(w, http.StatusOK, s)
}

func (h *SettingsHandler) Put(w http.ResponseWriter, r *http.Request) {
	var body settings.Update
	if err := responses.DecodeJSON(r, &body); err != nil {
		responses.Error(w, http.StatusBadRequest, "bad_request", "invalid json body")
		return
	}
	s, err := h.Repo.Update(r.Context(), body)
	if err != nil {
		responses.Error(w, http.StatusInternalServerError, "internal", "could not update settings")
		return
	}
	responses.JSON(w, http.StatusOK, s)
}

func (h *SettingsHandler) Public(w http.ResponseWriter, r *http.Request) {
	s, err := h.Repo.Get(r.Context())
	if err != nil {
		responses.Error(w, http.StatusInternalServerError, "internal", "could not load settings")
		return
	}
	responses.JSON(w, http.StatusOK, map[string]string{
		"theme":      s.Theme,
		"site_title": s.SiteTitle,
	})
}
