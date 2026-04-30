package http

import (
	"net/http"

	"github.com/go-chi/chi/v5"
	chimw "github.com/go-chi/chi/v5/middleware"

	"felix/api/internal/config"
	"felix/api/internal/http/handlers"
	mw "felix/api/internal/http/middleware"
	"felix/api/internal/session"
)

type Deps struct {
	Cfg      *config.Config
	Sessions *session.Store
	Auth     *handlers.AuthHandler
	Pages    *handlers.PagesHandler
	Settings *handlers.SettingsHandler
	Media    *handlers.MediaHandler
	Blocks   *handlers.BlocksHandler
}

func NewRouter(d Deps) http.Handler {
	r := chi.NewRouter()

	r.Use(chimw.RequestID)
	r.Use(chimw.RealIP)
	r.Use(chimw.Logger)
	r.Use(chimw.Recoverer)
	r.Use(chimw.Heartbeat("/healthz"))
	r.Use(mw.CORS(d.Cfg.PublicBaseURL))

	r.Route("/api/v1", func(r chi.Router) {
		r.Get("/health", handlers.Health)

		r.Route("/auth", func(r chi.Router) {
			r.Post("/login", d.Auth.Login)
			r.Get("/session", d.Auth.Session)
			r.Post("/logout", d.Auth.Logout)
		})

		r.Route("/public", func(r chi.Router) {
			r.Get("/latest", d.Pages.PublicLatest)
			r.Get("/pages/{slug}", d.Pages.PublicBySlug)
			r.Get("/settings", d.Settings.Public)
			r.Get("/media/{id}", d.Media.PublicGet)
			r.Post("/blocks/{id}/vote", d.Blocks.PublicVote)
		})

		r.Route("/admin", func(r chi.Router) {
			r.Use(mw.RequireAdmin(d.Sessions))
			r.Get("/ping", func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(http.StatusNoContent) })

			r.Route("/pages", func(r chi.Router) {
				r.Get("/", d.Pages.List)
				r.Post("/", d.Pages.Create)
				r.Post("/reorder", d.Pages.Reorder)
				r.Get("/{id}", d.Pages.Get)
				r.Patch("/{id}", d.Pages.Patch)
				r.Delete("/{id}", d.Pages.Delete)
				r.Post("/{id}/publish", d.Pages.Publish)
				r.Post("/{id}/unpublish", d.Pages.Unpublish)
				r.Put("/{id}/blocks", d.Blocks.Replace)
			})

			r.Route("/settings", func(r chi.Router) {
				r.Get("/", d.Settings.Get)
				r.Put("/", d.Settings.Put)
			})

			r.Route("/media", func(r chi.Router) {
				r.Post("/init", d.Media.Init)
				r.Post("/{id}/complete", d.Media.Complete)
				r.Get("/{id}", d.Media.Get)
			})
		})
	})

	return r
}
