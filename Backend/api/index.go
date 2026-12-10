package handler

import (
	"encoding/json"
	"net/http"
	"sync"

	"nukev-backend/internal/config"
	"nukev-backend/internal/database"
	"nukev-backend/internal/server"

	"github.com/gin-gonic/gin"
)

var (
	initMu sync.Mutex
	engine *gin.Engine
)

func getEngine() (*gin.Engine, error) {
	initMu.Lock()
	defer initMu.Unlock()

	if engine != nil {
		return engine, nil
	}

	cfg, err := config.LoadSafe()
	if err != nil {
		return nil, err
	}
	if cfg.GinMode == "" || cfg.GinMode == "debug" {
		cfg.GinMode = gin.ReleaseMode
	}

	dbPool, err := database.Connect(cfg.DatabaseURL)
	if err != nil {
		return nil, err
	}

	engine = server.NewRouter(cfg, dbPool)
	return engine, nil
}

// Handler is the Vercel Go Serverless Function entrypoint.
func Handler(w http.ResponseWriter, r *http.Request) {
	app, err := getEngine()
	if err != nil {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusInternalServerError)
		_ = json.NewEncoder(w).Encode(map[string]string{
			"error":   "backend initialization failed",
			"details": err.Error(),
		})
		return
	}
	app.ServeHTTP(w, r)
}
