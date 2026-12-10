package database

import (
	"context"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

func Connect(databaseURL string) (*pgxpool.Pool, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()

	poolConfig, err := pgxpool.ParseConfig(databaseURL)
	if err != nil {
		return nil, fmt.Errorf("failed to parse DATABASE_URL: %w", err)
	}

	poolConfig.MaxConns = 15
	poolConfig.MinConns = 1
	poolConfig.MaxConnLifetime = 30 * time.Minute
	poolConfig.MaxConnIdleTime = 5 * time.Minute

	pool, err := pgxpool.NewWithConfig(ctx, poolConfig)
	if err != nil {
		return nil, fmt.Errorf("failed to create pgx pool: %w", err)
	}

	var lastErr error
	for attempt := 1; attempt <= 3; attempt++ {
		pingCtx, pingCancel := context.WithTimeout(context.Background(), 10*time.Second)
		lastErr = pool.Ping(pingCtx)
		pingCancel()
		if lastErr == nil {
			return pool, nil
		}
		if attempt < 3 {
			time.Sleep(2 * time.Second)
		}
	}

	pool.Close()
	return nil, fmt.Errorf("failed to ping database after 3 attempts: %w", lastErr)
}
