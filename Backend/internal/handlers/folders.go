package handlers

import (
	"net/http"
	"strconv"

	"nukev-backend/internal/middleware"
	"nukev-backend/internal/models"
	"nukev-backend/internal/services"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type FolderHandler struct {
	db             *pgxpool.Pool
	profileService *services.ProfileService
}

func NewFolderHandler(db *pgxpool.Pool, profileService *services.ProfileService) *FolderHandler {
	return &FolderHandler{db: db, profileService: profileService}
}

func (h *FolderHandler) ListFolders(c *gin.Context) {
	ctx := c.Request.Context()
	userID := middleware.GetUserID(c)

	if err := h.profileService.EnsureProfile(ctx, userID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to ensure user profile"})
		return
	}

	rows, err := h.db.Query(ctx, `
		SELECT id, user_id, name, parent_id, created_at
		FROM folders
		WHERE user_id = $1
		ORDER BY created_at ASC NULLS LAST, id ASC
	`, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to fetch folders"})
		return
	}
	defer rows.Close()

	folders := make([]models.Folder, 0)
	for rows.Next() {
		var f models.Folder
		if err := rows.Scan(&f.ID, &f.UserID, &f.Name, &f.ParentID, &f.CreatedAt); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to scan folders"})
			return
		}
		folders = append(folders, f)
	}

	c.JSON(http.StatusOK, folders)
}

type createFolderRequest struct {
	Name     string `json:"name" binding:"required"`
	ParentID *int   `json:"parentId"`
}

func (h *FolderHandler) CreateFolder(c *gin.Context) {
	ctx := c.Request.Context()
	userID := middleware.GetUserID(c)

	var req createFolderRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if err := h.profileService.EnsureProfile(ctx, userID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to ensure user profile"})
		return
	}

	var f models.Folder
	err := h.db.QueryRow(ctx, `
		INSERT INTO folders (user_id, name, parent_id)
		VALUES ($1, $2, $3)
		RETURNING id, user_id, name, parent_id, created_at
	`, userID, req.Name, req.ParentID).Scan(&f.ID, &f.UserID, &f.Name, &f.ParentID, &f.CreatedAt)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create folder"})
		return
	}

	c.JSON(http.StatusCreated, f)
}

type updateFolderRequest struct {
	Name string `json:"name" binding:"required"`
}

func (h *FolderHandler) UpdateFolder(c *gin.Context) {
	ctx := c.Request.Context()
	userID := middleware.GetUserID(c)

	folderID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid folder id"})
		return
	}

	var req updateFolderRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if err := h.profileService.EnsureProfile(ctx, userID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to ensure user profile"})
		return
	}

	_, err = h.db.Exec(ctx, `
		UPDATE folders
		SET name = $1
		WHERE id = $2 AND user_id = $3
	`, req.Name, folderID, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update folder"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"updated": true})
}

func (h *FolderHandler) DeleteFolder(c *gin.Context) {
	ctx := c.Request.Context()
	userID := middleware.GetUserID(c)

	folderID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid folder id"})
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

	_, _ = tx.Exec(ctx, `DELETE FROM bookmarks WHERE folder_id = $1 AND user_id = $2`, folderID, userID)
	if _, err := tx.Exec(ctx, `DELETE FROM folders WHERE id = $1 AND user_id = $2`, folderID, userID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to delete folder"})
		return
	}

	if err := tx.Commit(ctx); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to commit transaction"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"deleted": true})
}

type duplicateFolderRequest struct {
	IncludeContent bool `json:"includeContent"`
}

func (h *FolderHandler) DuplicateFolder(c *gin.Context) {
	ctx := c.Request.Context()
	userID := middleware.GetUserID(c)

	folderID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid folder id"})
		return
	}

	var req duplicateFolderRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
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

	var source models.Folder
	err = tx.QueryRow(ctx, `
		SELECT id, user_id, name, parent_id, created_at
		FROM folders
		WHERE id = $1 AND user_id = $2
	`, folderID, userID).Scan(&source.ID, &source.UserID, &source.Name, &source.ParentID, &source.CreatedAt)
	if err == pgx.ErrNoRows {
		c.JSON(http.StatusNotFound, gin.H{"error": "folder not found"})
		return
	}
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to find folder"})
		return
	}

	var newFolder models.Folder
	err = tx.QueryRow(ctx, `
		INSERT INTO folders (user_id, name, parent_id)
		VALUES ($1, $2, $3)
		RETURNING id, user_id, name, parent_id, created_at
	`, userID, source.Name+" (Copy)", source.ParentID).Scan(
		&newFolder.ID, &newFolder.UserID, &newFolder.Name, &newFolder.ParentID, &newFolder.CreatedAt,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to duplicate folder"})
		return
	}

	if req.IncludeContent {
		_, err = tx.Exec(ctx, `
			INSERT INTO bookmarks (user_id, post_id, folder_id)
			SELECT user_id, post_id, $1
			FROM bookmarks
			WHERE folder_id = $2 AND user_id = $3
			ON CONFLICT DO NOTHING
		`, newFolder.ID, folderID, userID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to copy folder bookmarks"})
			return
		}
	}

	if err := tx.Commit(ctx); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to commit transaction"})
		return
	}

	c.JSON(http.StatusCreated, newFolder)
}
