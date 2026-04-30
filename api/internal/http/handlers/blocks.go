package handlers

import (
	"errors"
	"net/http"

	"github.com/go-chi/chi/v5"

	"felix/api/internal/blocks"
	"felix/api/internal/http/responses"
)

type BlocksHandler struct {
	Repo  *blocks.Repo
	Votes *blocks.VotesRepo
}

func (h *BlocksHandler) Replace(w http.ResponseWriter, r *http.Request) {
	pageID := chi.URLParam(r, "id")
	var body []blocks.Replacement
	if err := responses.DecodeJSON(r, &body); err != nil {
		responses.Error(w, http.StatusBadRequest, "bad_request", "invalid json body")
		return
	}
	for i := range body {
		switch body[i].Type {
		case "text":
			cleaned, err := blocks.SanitizeText(body[i].Payload)
			if err != nil {
				responses.Error(w, http.StatusBadRequest, "bad_request", "invalid text payload")
				return
			}
			body[i].Payload = cleaned
		case "image", "video", "audio", "wyr":
			// payload free-form; media refs carried in media_id (single-asset
			// blocks) or inside payload (wyr stores option_a_media_id / option_b_media_id)
		default:
			responses.Error(w, http.StatusBadRequest, "bad_request", "unknown block type: "+body[i].Type)
			return
		}
	}
	out, err := h.Repo.Replace(r.Context(), pageID, body)
	if err != nil {
		responses.Error(w, http.StatusInternalServerError, "internal", "could not save blocks")
		return
	}
	responses.JSON(w, http.StatusOK, out)
}

type voteReq struct {
	Choice string `json:"choice"`
}

// PublicVote records an unauthenticated vote on a wyr (would-you-rather) block
// and returns the updated counts. No server-side dedupe — the client guards
// against double-voting via localStorage.
func (h *BlocksHandler) PublicVote(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	var body voteReq
	if err := responses.DecodeJSON(r, &body); err != nil {
		responses.Error(w, http.StatusBadRequest, "bad_request", "invalid json body")
		return
	}
	if body.Choice != "a" && body.Choice != "b" {
		responses.Error(w, http.StatusBadRequest, "bad_request", "choice must be 'a' or 'b'")
		return
	}
	if err := h.Votes.Insert(r.Context(), id, body.Choice); err != nil {
		if errors.Is(err, blocks.ErrNotPoll) {
			responses.Error(w, http.StatusNotFound, "not_found", "no such poll")
			return
		}
		responses.Error(w, http.StatusInternalServerError, "internal", "could not record vote")
		return
	}
	counts, err := h.Votes.CountsForBlock(r.Context(), id)
	if err != nil {
		responses.Error(w, http.StatusInternalServerError, "internal", "could not load counts")
		return
	}
	responses.JSON(w, http.StatusOK, counts)
}
