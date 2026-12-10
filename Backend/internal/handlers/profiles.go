package handlers

import (
	"fmt"
	"net/http"
	"strings"

	"nukev-backend/internal/middleware"
	"nukev-backend/internal/models"
	"nukev-backend/internal/services"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type ProfileHandler struct {
	db             *pgxpool.Pool
	profileService *services.ProfileService
}

func NewProfileHandler(db *pgxpool.Pool, profileService *services.ProfileService) *ProfileHandler {
	return &ProfileHandler{db: db, profileService: profileService}
}

func (h *ProfileHandler) GetMe(c *gin.Context) {
	ctx := c.Request.Context()
	userID := middleware.GetUserID(c)

	if err := h.profileService.EnsureProfile(ctx, userID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to ensure user profile"})
		return
	}

	profile, err := h.loadProfileWithRelations(c, `id = $1`, userID)
	if err == pgx.ErrNoRows {
		c.JSON(http.StatusNotFound, gin.H{"error": "profile not found"})
		return
	}
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load profile"})
		return
	}

	c.JSON(http.StatusOK, profile)
}

func (h *ProfileHandler) GetByUsername(c *gin.Context) {
	username := c.Param("username")
	profile, err := h.loadProfileWithRelations(c, `username = $1`, username)
	if err == pgx.ErrNoRows {
		c.JSON(http.StatusNotFound, gin.H{"error": "profile not found"})
		return
	}
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load profile"})
		return
	}

	c.JSON(http.StatusOK, profile)
}

func (h *ProfileHandler) loadProfileWithRelations(c *gin.Context, whereClause string, arg any) (*models.Profile, error) {
	ctx := c.Request.Context()

	var p models.Profile
	query := fmt.Sprintf(`
		SELECT id, username, full_name, avatar_url, bio, COALESCE(onboarded, FALSE), updated_at
		FROM profiles
		WHERE %s
	`, whereClause)

	if err := h.db.QueryRow(ctx, query, arg).Scan(
		&p.ID, &p.Username, &p.FullName, &p.AvatarURL, &p.Bio, &p.Onboarded, &p.UpdatedAt,
	); err != nil {
		return nil, err
	}

	p.Followers = make([]models.FollowSummary, 0)
	p.Following = make([]models.FollowSummary, 0)
	p.Posts = make([]models.Post, 0)

	if rows, err := h.db.Query(ctx, `SELECT follower_id, following_id FROM follows WHERE following_id = $1`, p.ID); err == nil {
		for rows.Next() {
			var f models.FollowSummary
			if rows.Scan(&f.FollowerID, &f.FollowingID) == nil {
				p.Followers = append(p.Followers, f)
			}
		}
		rows.Close()
	}

	if rows, err := h.db.Query(ctx, `SELECT follower_id, following_id FROM follows WHERE follower_id = $1`, p.ID); err == nil {
		for rows.Next() {
			var f models.FollowSummary
			if rows.Scan(&f.FollowerID, &f.FollowingID) == nil {
				p.Following = append(p.Following, f)
			}
		}
		rows.Close()
	}

	if rows, err := h.db.Query(ctx, `
		SELECT id, user_id, media_url, media_type, caption, likes_count, created_at
		FROM posts
		WHERE user_id = $1
		ORDER BY created_at DESC NULLS LAST
	`, p.ID); err == nil {
		for rows.Next() {
			var post models.Post
			if rows.Scan(&post.ID, &post.UserID, &post.MediaURL, &post.MediaType, &post.Caption, &post.LikesCount, &post.CreatedAt) == nil {
				post.Comments = make([]models.Comment, 0)
				post.Likes = make([]models.LikeSummary, 0)
				post.Bookmarks = make([]models.BookmarkSummary, 0)
				p.Posts = append(p.Posts, post)
			}
		}
		rows.Close()
	}

	return &p, nil
}

func (h *ProfileHandler) CheckUsername(c *gin.Context) {
	ctx := c.Request.Context()
	userID := middleware.GetUserID(c)
	username := strings.TrimSpace(c.Query("username"))

	if username == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "username query param is required"})
		return
	}

	var existingID string
	err := h.db.QueryRow(ctx, `SELECT id FROM profiles WHERE username = $1`, username).Scan(&existingID)
	if err == pgx.ErrNoRows || existingID == userID {
		c.JSON(http.StatusOK, gin.H{"available": true})
		return
	}
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to check username"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"available": false})
}

type updateProfileRequest struct {
	Username  *string `json:"username"`
	FullName  *string `json:"fullName"`
	Bio       *string `json:"bio"`
	AvatarURL *string `json:"avatarUrl"`
	Onboarded *bool   `json:"onboarded"`
}

func (h *ProfileHandler) UpdateMe(c *gin.Context) {
	ctx := c.Request.Context()
	userID := middleware.GetUserID(c)

	var req updateProfileRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if err := h.profileService.EnsureProfile(ctx, userID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to ensure user profile"})
		return
	}

	if req.Username != nil && *req.Username != "" {
		var existingID string
		err := h.db.QueryRow(ctx, `SELECT id FROM profiles WHERE username = $1`, *req.Username).Scan(&existingID)
		if err == nil && existingID != userID {
			c.JSON(http.StatusConflict, gin.H{"error": "Username sudah digunakan orang lain"})
			return
		}
	}

	setClauses := make([]string, 0)
	args := make([]any, 0)
	argPos := 1

	if req.Username != nil {
		setClauses = append(setClauses, fmt.Sprintf("username = $%d", argPos))
		args = append(args, *req.Username)
		argPos++
	}
	if req.FullName != nil {
		setClauses = append(setClauses, fmt.Sprintf("full_name = $%d", argPos))
		args = append(args, *req.FullName)
		argPos++
	}
	if req.Bio != nil {
		setClauses = append(setClauses, fmt.Sprintf("bio = $%d", argPos))
		args = append(args, *req.Bio)
		argPos++
	}
	if req.AvatarURL != nil {
		setClauses = append(setClauses, fmt.Sprintf("avatar_url = $%d", argPos))
		args = append(args, *req.AvatarURL)
		argPos++
	}
	if req.Onboarded != nil {
		setClauses = append(setClauses, fmt.Sprintf("onboarded = $%d", argPos))
		args = append(args, *req.Onboarded)
		argPos++
	}

	setClauses = append(setClauses, "updated_at = NOW()")
	args = append(args, userID)

	query := fmt.Sprintf("UPDATE profiles SET %s WHERE id = $%d", strings.Join(setClauses, ", "), argPos)
	if _, err := h.db.Exec(ctx, query, args...); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update profile"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"updated": true})
}

func (h *ProfileHandler) ToggleFollow(c *gin.Context) {
	ctx := c.Request.Context()
	followerID := middleware.GetUserID(c)
	followingID := c.Param("userId")

	if followerID == followingID {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Tidak bisa mengikuti diri sendiri"})
		return
	}

	if err := h.profileService.EnsureProfile(ctx, followerID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to ensure user profile"})
		return
	}

	var followID int
	err := h.db.QueryRow(ctx, `
		SELECT id FROM follows WHERE follower_id = $1 AND following_id = $2
	`, followerID, followingID).Scan(&followID)

	if err == nil {
		if _, err := h.db.Exec(ctx, `DELETE FROM follows WHERE id = $1`, followID); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to unfollow"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"following": false})
		return
	}

	if err == pgx.ErrNoRows {
		if _, err := h.db.Exec(ctx, `
			INSERT INTO follows (follower_id, following_id) VALUES ($1, $2)
		`, followerID, followingID); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to follow"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"following": true})
		return
	}

	c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to toggle follow"})
}
