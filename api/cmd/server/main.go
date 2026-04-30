package main

import (
	"context"
	"errors"
	stdhttp "net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"log/slog"

	"felix/api/internal/auth"
	"felix/api/internal/blocks"
	"felix/api/internal/config"
	"felix/api/internal/db"
	apphttp "felix/api/internal/http"
	"felix/api/internal/http/handlers"
	"felix/api/internal/media"
	"felix/api/internal/pages"
	"felix/api/internal/r2"
	"felix/api/internal/session"
	"felix/api/internal/settings"
	"felix/api/migrations"
)

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	slog.SetDefault(logger)

	cfg, err := config.Load()
	if err != nil {
		logger.Error("config", "err", err)
		os.Exit(1)
	}

	rootCtx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	pool, err := db.Connect(rootCtx, cfg.DatabaseURL)
	if err != nil {
		logger.Error("postgres connect", "err", err)
		os.Exit(1)
	}
	defer pool.Close()

	if err := db.Migrate(rootCtx, pool, migrations.FS); err != nil {
		logger.Error("migrate", "err", err)
		os.Exit(1)
	}
	logger.Info("migrations applied")

	rdb, err := session.ConnectRedis(cfg.RedisURL)
	if err != nil {
		logger.Error("redis connect", "err", err)
		os.Exit(1)
	}
	defer rdb.Close()
	if err := rdb.Ping(rootCtx).Err(); err != nil {
		logger.Error("redis ping", "err", err)
		os.Exit(1)
	}

	authn, err := auth.New(cfg.AdminUsername, cfg.AdminPassword)
	if err != nil {
		logger.Error("auth init", "err", err)
		os.Exit(1)
	}

	sessions := session.NewStore(rdb, 7*24*time.Hour)

	pagesRepo := pages.NewRepo(pool)
	settingsRepo := settings.NewRepo(pool)
	mediaRepo := media.NewRepo(pool)
	blocksRepo := blocks.NewRepo(pool)
	votesRepo := blocks.NewVotesRepo(pool)

	r2c, err := r2.New(rootCtx, r2.Settings{
		InternalEndpoint: cfg.S3Endpoint,
		PublicEndpoint:   cfg.S3PublicEndpoint,
		Region:           cfg.S3Region,
		Bucket:           cfg.S3Bucket,
		AccessKey:        cfg.S3AccessKey,
		SecretKey:        cfg.S3SecretKey,
		UsePathStyle:     cfg.S3PathStyle,
	})
	if err != nil {
		logger.Error("r2 init", "err", err)
		os.Exit(1)
	}

	mediaSvc := &media.Service{Repo: mediaRepo, R2: r2c, PublicBaseURL: cfg.S3PublicBaseURL}

	router := apphttp.NewRouter(apphttp.Deps{
		Cfg:      cfg,
		Sessions: sessions,
		Auth: &handlers.AuthHandler{
			Auth:         authn,
			Sessions:     sessions,
			CookieSecure: cfg.CookieSecure,
		},
		Pages:    &handlers.PagesHandler{Repo: pagesRepo, Blocks: blocksRepo, Votes: votesRepo, Media: mediaSvc},
		Settings: &handlers.SettingsHandler{Repo: settingsRepo},
		Media:    &handlers.MediaHandler{Service: mediaSvc},
		Blocks:   &handlers.BlocksHandler{Repo: blocksRepo, Votes: votesRepo},
	})

	srv := &stdhttp.Server{
		Addr:              cfg.ListenAddr,
		Handler:           router,
		ReadHeaderTimeout: 10 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	go func() {
		logger.Info("listening", "addr", cfg.ListenAddr, "env", cfg.AppEnv)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, stdhttp.ErrServerClosed) {
			logger.Error("server", "err", err)
			stop()
		}
	}()

	<-rootCtx.Done()
	logger.Info("shutting down")

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		logger.Error("shutdown", "err", err)
	}
}
