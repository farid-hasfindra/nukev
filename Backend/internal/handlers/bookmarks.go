package handlers

import (
	"net/http"
	"strconv"
	"time"

	"nukev-backend/internal/middleware"
	"nukev-backend/internal/models"
	"nukev-backend/internal/services"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgxpool"
)

type BookmarkHandler struct {
	db             *pgxpool.Pool
	profileService *services.ProfileService
}

func NewBookmarkHandler(db *pgxpool.Pool, profileService *services.ProfileService) *BookmarkHandler {
	return &BookmarkHandler{db: db, profileService: profileService}
}

// ListMyBookmarks returns all bookmarks of the current user with hydrated post & folder objects (for /saved page).
func (h *BookmarkHandler) ListMyBookmarks(c *gin.Context) {
	ctx := c.Request.Context()
	userID := middleware.GetUserID(c)

	if err := h.profileService.EnsureProfile(ctx, userID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to ensure user profile"})
		return
	}

	rows, err := h.db.Query(ctx, `
		SELECT
			b.id, b.user_id, b.post_id, b.folder_id, b.created_at,
			p.id, p.user_id, p.media_url, p.media_type, p.caption, p.likes_count, p.created_at,
			pr.id, pr.username, pr.avatar_url,
			f.id, f.user_id, f.name, f.parent_id
		FROM bookmarks b
		LEFT JOIN posts p ON p.id = b.post_id
		LEFT JOIN profiles pr ON pr.id = p.user_id
		LEFT JOIN folders f ON f.id = b.folder_id
		WHERE b.user_id = $1
		ORDER BY b.created_at DESC NULLS LAST, b.id DESC
	`, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to fetch bookmarks"})
		return
	}
	defer rows.Close()

	items := make([]models.BookmarkWithDetails, 0)
	postIDSet := make(map[int]struct{})

	for rows.Next() {
		var b models.BookmarkWithDetails
		var pID *int
		var pUserID, pMediaURL, pMediaType, pCaption *string
		var pLikesCount *int
		var postCreatedAt *time.Time

		var prID, prUsername, prAvatar *string
		var fID *int
		var fUserID, fName *string
		var fParentID *int

		if err := rows.Scan(
			&b.ID, &b.UserID, &b.PostID, &b.FolderID, &b.CreatedAt,
			&pID, &pUserID, &pMediaURL, &pMediaType, &pCaption, &pLikesCount, &postCreatedAt,
			&prID, &prUsername, &prAvatar,
			&fID, &fUserID, &fName, &fParentID,
		); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to scan bookmarks"})
			return
		}

		if pID != nil {
			post := &models.Post{
				ID:        *pID,
				UserID:    pUserID,
				MediaType: pMediaType,
				Caption:   pCaption,
				CreatedAt: postCreatedAt,
				Likes:     make([]models.LikeSummary, 0),
				Comments:  make([]models.Comment, 0),
				Bookmarks: make([]models.BookmarkSummary, 0),
			}
			if pMediaURL != nil {
				post.MediaURL = *pMediaURL
			}
			if pLikesCount != nil {
				post.LikesCount = *pLikesCount
			}
			if prID != nil {
				post.Profile = &models.Profile{
					ID:        *prID,
					Username:  prUsername,
					AvatarURL: prAvatar,
					Followers: make([]models.FollowSummary, 0),
				}
			}
			b.Post = post
			postIDSet[*pID] = struct{}{}
		}

		if fID != nil && fName != nil {
			folder := &models.Folder{
				ID:       *fID,
				Name:     *fName,
				ParentID: fParentID,
			}
			if fUserID != nil {
				folder.UserID = *fUserID
			}
			b.Folder = folder
		}

		items = append(items, b)
	}

	if len(postIDSet) > 0 {
		postIDs := make([]int, 0, len(postIDSet))
		for id := range postIDSet {
			postIDs = append(postIDs, id)
		}

		likesByPost := make(map[int][]models.LikeSummary)
		if lRows, err := h.db.Query(ctx, `SELECT post_id, user_id FROM likes WHERE post_id = ANY($1)`, postIDs); err == nil {
			for lRows.Next() {
				var pid int
				var uid string
				if lRows.Scan(&pid, &uid) == nil {
					likesByPost[pid] = append(likesByPost[pid], models.LikeSummary{UserID: uid})
				}
			}
			lRows.Close()
		}

		commentsByPost := make(map[int][]models.Comment)
		if cRows, err := h.db.Query(ctx, `SELECT id, post_id FROM comments WHERE post_id = ANY($1)`, postIDs); err == nil {
			for cRows.Next() {
				var cid, pid int
				if cRows.Scan(&cid, &pid) == nil {
					commentsByPost[pid] = append(commentsByPost[pid], models.Comment{ID: cid, PostID: pid})
				}
			}
			cRows.Close()
		}

		for i := range items {
			if items[i].Post != nil {
				if l, ok := likesByPost[items[i].Post.ID]; ok {
					items[i].Post.Likes = l
				}
				if cm, ok := commentsByPost[items[i].Post.ID]; ok {
					items[i].Post.Comments = cm
				}
			}
		}
	}

	c.JSON(http.StatusOK, items)
}

func (h *BookmarkHandler) GetBookmarksForPost(c *gin.Context) {
	ctx := c.Request.Context()
	userID := middleware.GetUserID(c)

	postID, err := strconv.Atoi(c.Param("postId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid post id"})
		return
	}

	rows, err := h.db.Query(ctx, `
		SELECT id, user_id, post_id, folder_id
		FROM bookmarks
		WHERE post_id = $1 AND user_id = $2
	`, postID, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to fetch bookmarks"})
		return
	}
	defer rows.Close()

	marks := make([]models.BookmarkSummary, 0)
	for rows.Next() {
		var m models.BookmarkSummary
		if err := rows.Scan(&m.ID, &m.UserID, &m.PostID, &m.FolderID); err == nil {
			marks = append(marks, m)
		}
	}

	c.JSON(http.StatusOK, marks)
}

func (h *BookmarkHandler) ToggleBookmark(c *gin.Context) {
	ctx := c.Request.Context()
	userID := middleware.GetUserID(c)

	postID, err := strconv.Atoi(c.Param("postId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid post id"})
		return
	}

	if err := h.profileService.EnsureProfile(ctx, userID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to ensure user profile"})
		return
	}

	var count int
	if err := h.db.QueryRow(ctx, `SELECT COUNT(*) FROM bookmarks WHERE post_id = $1 AND user_id = $2`, postID, userID).Scan(&count); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to check bookmark"})
		return
	}

	if count > 0 {
		if _, err := h.db.Exec(ctx, `DELETE FROM bookmarks WHERE post_id = $1 AND user_id = $2`, postID, userID); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to remove bookmark"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"saved": false})
		return
	}

	if _, err := h.db.Exec(ctx, `INSERT INTO bookmarks (user_id, post_id, folder_id) VALUES ($1, $2, NULL)`, userID, postID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create bookmark"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"saved": true})
}

type setBookmarkFoldersRequest struct {
	FolderIDs []*int `json:"folderIds"`
}

func (h *BookmarkHandler) SetFoldersForBookmark(c *gin.Context) {
	ctx := c.Request.Context()
	userID := middleware.GetUserID(c)

	postID, err := strconv.Atoi(c.Param("postId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid post id"})
		return
	}

	var req setBookmarkFoldersRequest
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

	if _, err := tx.Exec(ctx, `DELETE FROM bookmarks WHERE post_id = $1 AND user_id = $2`, postID, userID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to clear bookmarks"})
		return
	}

	seenNull := false
	seenFolders := make(map[int]bool)
	for _, fID := range req.FolderIDs {
		if fID == nil {
			if seenNull {
				continue
			}
			seenNull = true
		} else {
			if seenFolders[*fID] {
				continue
			}
			seenFolders[*fID] = true
		}
		if _, err := tx.Exec(ctx, `
			INSERT INTO bookmarks (user_id, post_id, folder_id)
			VALUES ($1, $2, $3)
			ON CONFLICT DO NOTHING
		`, userID, postID, fID); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to insert bookmark"})
			return
		}
	}

	if err := tx.Commit(ctx); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to commit transaction"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"updated": true})
}
