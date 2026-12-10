package services

import (
	"context"
	"fmt"
	"strings"

	"github.com/clerk/clerk-sdk-go/v2/user"
	"github.com/jackc/pgx/v5/pgxpool"
)

type ProfileService struct {
	db *pgxpool.Pool
}

func NewProfileService(db *pgxpool.Pool) *ProfileService {
	return &ProfileService{db: db}
}

// EnsureProfile checks if a profile row exists for the Clerk userID; if not, it fetches
// basic user info from Clerk and inserts the profile into PostgreSQL.
func (s *ProfileService) EnsureProfile(ctx context.Context, userID string) error {
	var exists bool
	err := s.db.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM profiles WHERE id = $1)`, userID).Scan(&exists)
	if err != nil {
		return fmt.Errorf("check profile existence: %w", err)
	}
	if exists {
		return nil
	}

	suffix := userID
	if len(userID) > 5 {
		suffix = userID[len(userID)-5:]
	}
	username := "user_" + suffix
	fullName := ""
	var avatarURL *string

	if clerkUser, err := user.Get(ctx, userID); err == nil && clerkUser != nil {
		if clerkUser.Username != nil && *clerkUser.Username != "" {
			username = *clerkUser.Username
		}
		var first, last string
		if clerkUser.FirstName != nil {
			first = *clerkUser.FirstName
		}
		if clerkUser.LastName != nil {
			last = *clerkUser.LastName
		}
		fullName = strings.TrimSpace(first + " " + last)
		if clerkUser.ImageURL != nil && *clerkUser.ImageURL != "" {
			avatarURL = clerkUser.ImageURL
		}
	}

	_, err = s.db.Exec(ctx, `
		INSERT INTO profiles (id, username, full_name, avatar_url, onboarded)
		VALUES ($1, $2, $3, $4, FALSE)
		ON CONFLICT (id) DO NOTHING
	`, userID, username, fullName, avatarURL)
	if err != nil {
		// Handle rare username collision by falling back to user_<suffix>
		fallbackUsername := "user_" + suffix
		_, err = s.db.Exec(ctx, `
			INSERT INTO profiles (id, username, full_name, avatar_url, onboarded)
			VALUES ($1, $2, $3, $4, FALSE)
			ON CONFLICT (id) DO NOTHING
		`, userID, fallbackUsername, fullName, avatarURL)
	}
	return err
}
