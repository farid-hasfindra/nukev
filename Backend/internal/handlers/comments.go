package handlers

import (
	"net/http"
	"strconv"

	"nukev-backend/internal/middleware"
	"nukev-backend/internal/services"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type CommentHandler struct {
	db             *pgxpool.Pool
	profileService *services.ProfileService
}

func NewCommentHandler(db *pgxpool.Pool, profileService *services.ProfileService) *CommentHandler {
	return &CommentHandler{db: db, profileService: profileService}
}

type createCommentRequest struct {
	PostID    int     `json:"postId" binding:"required"`
	Text      string  `json:"text" binding:"required"`
	IsSpoiler bool    `json:"isSpoiler"`
	Reason    *string `json:"reason"`
	ParentID  *int    `json:"parentId"`
}

func (h *CommentHandler) CreateComment(c *gin.Context) {
	ctx := c.Request.Context()
	userID := middleware.GetUserID(c)

	var req createCommentRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if err := h.profileService.EnsureProfile(ctx, userID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to ensure user profile"})
		return
	}

	var id int
	err := h.db.QueryRow(ctx, `
		INSERT INTO comments (post_id, user_id, text, is_spoiler, reason, parent_id)
		VALUES ($1, $2, $3, $4, $5, $6)
		RETURNING id
	`, req.PostID, userID, req.Text, req.IsSpoiler, req.Reason, req.ParentID).Scan(&id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create comment"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{"id": id})
}

func (h *CommentHandler) DeleteComment(c *gin.Context) {
	ctx := c.Request.Context()
	userID := middleware.GetUserID(c)

	commentID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid comment id"})
		return
	}

	if err := h.profileService.EnsureProfile(ctx, userID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to ensure user profile"})
		return
	}

	tx, err := h.db.Begin(ctx)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to start transaction"})
		return
	}
	defer tx.Rollback(ctx)

	var ownerID string
	err = tx.QueryRow(ctx, `SELECT user_id FROM comments WHERE id = $1`, commentID).Scan(&ownerID)
	if err == pgx.ErrNoRows || ownerID != userID {
		c.JSON(http.StatusForbidden, gin.H{"error": "Komentar tidak ditemukan atau bukan milik Anda"})
		return
	}
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to check comment ownership"})
		return
	}

	// Delete likes on replies and on the comment itself, then replies, then the comment
	_, _ = tx.Exec(ctx, `DELETE FROM comment_likes WHERE comment_id IN (SELECT id FROM comments WHERE parent_id = $1)`, commentID)
	_, _ = tx.Exec(ctx, `DELETE FROM comment_likes WHERE comment_id = $1`, commentID)
	_, _ = tx.Exec(ctx, `DELETE FROM comments WHERE parent_id = $1`, commentID)
	if _, err := tx.Exec(ctx, `DELETE FROM comments WHERE id = $1`, commentID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to delete comment"})
		return
	}

	if err := tx.Commit(ctx); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to commit transaction"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"deleted": true})
}

func (h *CommentHandler) ToggleCommentLike(c *gin.Context) {
	ctx := c.Request.Context()
	userID := middleware.GetUserID(c)

	commentID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid comment id"})
		return
	}

	if err := h.profileService.EnsureProfile(ctx, userID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to ensure user profile"})
		return
	}

	tx, err := h.db.Begin(ctx)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to start transaction"})
		return
	}
	defer tx.Rollback(ctx)

	var likeID int
	err = tx.QueryRow(ctx, `SELECT id FROM comment_likes WHERE comment_id = $1 AND user_id = $2`, commentID, userID).Scan(&likeID)

	var liked bool
	if err == nil {
		if _, err := tx.Exec(ctx, `DELETE FROM comment_likes WHERE id = $1`, likeID); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to unlike comment"})
			return
		}
		if _, err := tx.Exec(ctx, `UPDATE comments SET likes_count = GREATEST(likes_count - 1, 0) WHERE id = $1`, commentID); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update comment likes count"})
			return
		}
		liked = false
	} else if err == pgx.ErrNoRows {
		if _, err := tx.Exec(ctx, `INSERT INTO comment_likes (comment_id, user_id) VALUES ($1, $2)`, commentID, userID); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to like comment"})
			return
		}
		if _, err := tx.Exec(ctx, `UPDATE comments SET likes_count = likes_count + 1 WHERE id = $1`, commentID); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update comment likes count"})
			return
		}
		liked = true
	} else {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to query comment like"})
		return
	}

	if err := tx.Commit(ctx); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to commit transaction"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"liked": liked})
}
