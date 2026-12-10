package config

import (
	"fmt"
	"log"
	"os"
	"strings"

	"github.com/joho/godotenv"
)

type Config struct {
	Port           string
	GinMode        string
	DatabaseURL    string
	ClerkSecretKey string
	AIBackendURL   string
	GroqAPIKey     string
	CORSOrigins    []string
}

func LoadSafe() (*Config, error) {
	// Load .env if present (ignore only when file does not exist)
	if err := godotenv.Load(); err != nil && !os.IsNotExist(err) {
		log.Printf("WARNING: failed to parse .env file: %v", err)
	}

	port := getEnv("PORT", "8080")
	ginMode := getEnv("GIN_MODE", "debug")
	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		return nil, fmt.Errorf("DATABASE_URL environment variable is required")
	}

	clerkKey := os.Getenv("CLERK_SECRET_KEY")
	if clerkKey == "" {
		log.Println("WARNING: CLERK_SECRET_KEY is not set; authenticated endpoints will fail JWT verification")
	}

	aiURL := strings.TrimRight(getEnv("AI_BACKEND_URL", "http://127.0.0.1:7860"), "/")
	groqKey := os.Getenv("GROQ_API_KEY")

	rawOrigins := getEnv("CORS_ORIGINS", "http://localhost:3000")
	var origins []string
	for _, o := range strings.Split(rawOrigins, ",") {
		trimmed := strings.TrimSpace(o)
		if trimmed != "" {
			origins = append(origins, trimmed)
		}
	}

	return &Config{
		Port:           port,
		GinMode:        ginMode,
		DatabaseURL:    dbURL,
		ClerkSecretKey: clerkKey,
		AIBackendURL:   aiURL,
		GroqAPIKey:     groqKey,
		CORSOrigins:    origins,
	}, nil
}

func Load() *Config {
	cfg, err := LoadSafe()
	if err != nil {
		log.Fatal(err)
	}
	return cfg
}

func getEnv(key, fallback string) string {
	if val := os.Getenv(key); val != "" {
		return val
	}
	return fallback
}
