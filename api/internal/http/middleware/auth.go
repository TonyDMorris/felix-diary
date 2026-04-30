package middleware

import (
	"errors"
	"net/http"

	"felix/api/internal/auth"
	"felix/api/internal/http/responses"
	"felix/api/internal/session"
)

func RequireAdmin(store *session.Store) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			c, err := r.Cookie(auth.CookieName)
			if err != nil {
				responses.Error(w, http.StatusUnauthorized, "unauthorized", "not signed in")
				return
			}
			if err := store.Validate(r.Context(), c.Value); err != nil {
				if errors.Is(err, session.ErrNotFound) {
					responses.Error(w, http.StatusUnauthorized, "unauthorized", "session expired")
					return
				}
				responses.Error(w, http.StatusInternalServerError, "internal", "session check failed")
				return
			}
			if !writeMethodOK(r) {
				responses.Error(w, http.StatusForbidden, "forbidden", "missing required header")
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

func writeMethodOK(r *http.Request) bool {
	switch r.Method {
	case http.MethodGet, http.MethodHead, http.MethodOptions:
		return true
	}
	return r.Header.Get("X-Requested-With") == "fetch"
}
