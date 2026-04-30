package handlers

import (
	"errors"
	"net/http"

	"felix/api/internal/auth"
	"felix/api/internal/http/responses"
	"felix/api/internal/session"
)

type AuthHandler struct {
	Auth         *auth.Authenticator
	Sessions     *session.Store
	CookieSecure bool
}

type loginReq struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

func (h *AuthHandler) Login(w http.ResponseWriter, r *http.Request) {
	var body loginReq
	if err := responses.DecodeJSON(r, &body); err != nil {
		responses.Error(w, http.StatusBadRequest, "bad_request", "invalid json body")
		return
	}
	if !h.Auth.Verify(body.Username, body.Password) {
		responses.Error(w, http.StatusUnauthorized, "invalid_credentials", "wrong username or password")
		return
	}
	tok, err := h.Sessions.Create(r.Context())
	if err != nil {
		responses.Error(w, http.StatusInternalServerError, "internal", "could not start session")
		return
	}
	auth.SetSessionCookie(w, tok, h.CookieSecure)
	responses.NoContent(w)
}

func (h *AuthHandler) Logout(w http.ResponseWriter, r *http.Request) {
	if c, err := r.Cookie(auth.CookieName); err == nil {
		_ = h.Sessions.Destroy(r.Context(), c.Value)
	}
	auth.ClearSessionCookie(w, h.CookieSecure)
	responses.NoContent(w)
}

func (h *AuthHandler) Session(w http.ResponseWriter, r *http.Request) {
	c, err := r.Cookie(auth.CookieName)
	if err != nil {
		responses.JSON(w, http.StatusOK, map[string]bool{"authenticated": false})
		return
	}
	if err := h.Sessions.Validate(r.Context(), c.Value); err != nil {
		if errors.Is(err, session.ErrNotFound) {
			responses.JSON(w, http.StatusOK, map[string]bool{"authenticated": false})
			return
		}
		responses.Error(w, http.StatusInternalServerError, "internal", "session check failed")
		return
	}
	responses.JSON(w, http.StatusOK, map[string]bool{"authenticated": true})
}
