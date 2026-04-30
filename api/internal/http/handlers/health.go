package handlers

import (
	"net/http"

	"felix/api/internal/http/responses"
)

func Health(w http.ResponseWriter, r *http.Request) {
	responses.JSON(w, http.StatusOK, map[string]string{"status": "ok"})
}
