package main

import (
	"log"

	"nukev-backend/internal/config"
	"nukev-backend/internal/database"
	"nukev-backend/internal/server"
)

func main() {
	cfg := config.Load()

	dbPool, err := database.Connect(cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("Database connection failed: %v", err)
	}
	defer dbPool.Close()
	log.Println("Connected to Neon PostgreSQL database")

	r := server.NewRouter(cfg, dbPool)

	log.Printf("Nukev Backend API listening on :%s", cfg.Port)
	if err := r.Run(":" + cfg.Port); err != nil {
		log.Fatalf("Failed to start server: %v", err)
	}
}
