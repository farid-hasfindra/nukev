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

type PostHandler struct {
	db             *pgxpool.Pool
	profileService *services.ProfileService
}

func NewPostHandler(db *pgxpool.Pool, profileService *services.ProfileService) *PostHandler {
	return &PostHandler{db: db, profileService: profileService}
}

// GetFeed returns all posts ordered by newest first, hydrated with profile, followers, comments, likes, and bookmarks.
func (h *PostHandler) GetFeed(c *gin.Context) {
	ctx := c.Request.Context()

	// 1. Fetch posts + author profile
	rows, err := h.db.Query(ctx, `
		SELECT
			p.id, p.user_id, p.media_url, p.media_type, p.duration, p.caption, p.context,
			p.is_movie, p.movie_title, p.movie_synopsis, p.likes_count, p.created_at,
			pr.id, pr.username, pr.full_name, pr.avatar_url, pr.bio, COALESCE(pr.onboarded, FALSE)
		FROM posts p
		LEFT JOIN profiles pr ON pr.id = p.user_id
		ORDER BY p.created_at DESC NULLS LAST, p.id DESC
	`)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to fetch posts"})
		return
	}
	defer rows.Close()

	posts := make([]models.Post, 0)
	postIndex := make(map[int]int)
	postIDs := make([]int, 0)
	authorIDSet := make(map[string]struct{})

	for rows.Next() {
		var post models.Post
		var profID *string
		var profUsername, profFullName, profAvatar, profBio *string
		var profOnboarded bool

		if err := rows.Scan(
			&post.ID, &post.UserID, &post.MediaURL, &post.MediaType, &post.Duration, &post.Caption, &post.Context,
			&post.IsMovie, &post.MovieTitle, &post.MovieSynopsis, &post.LikesCount, &post.CreatedAt,
			&profID, &profUsername, &profFullName, &profAvatar, &profBio, &profOnboarded,
		); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to scan posts"})
			return
		}

		post.Comments = make([]models.Comment, 0)
		post.Likes = make([]models.LikeSummary, 0)
		post.Bookmarks = make([]models.BookmarkSummary, 0)

		if profID != nil {
			post.Profile = &models.Profile{
				ID:        *profID,
				Username:  profUsername,
				FullName:  profFullName,
				AvatarURL: profAvatar,
				Bio:       profBio,
				Onboarded: profOnboarded,
				Followers: make([]models.FollowSummary, 0),
			}
			authorIDSet[*profID] = struct{}{}
		}

		postIndex[post.ID] = len(posts)
		postIDs = append(postIDs, post.ID)
		posts = append(posts, post)
	}

	if len(posts) == 0 {
		c.JSON(http.StatusOK, posts)
		return
	}

	// 2. Fetch followers for post authors
	if len(authorIDSet) > 0 {
		authorIDs := make([]string, 0, len(authorIDSet))
		for id := range authorIDSet {
			authorIDs = append(authorIDs, id)
		}
		fRows, err := h.db.Query(ctx, `
			SELECT follower_id, following_id
			FROM follows
			WHERE following_id = ANY($1)
		`, authorIDs)
		if err == nil {
			followersByAuthor := make(map[string][]models.FollowSummary)
			for fRows.Next() {
				var followerID, followingID string
				if scanErr := fRows.Scan(&followerID, &followingID); scanErr == nil {
					followersByAuthor[followingID] = append(followersByAuthor[followingID], models.FollowSummary{
						FollowerID:  followerID,
						FollowingID: followingID,
					})
				}
			}
			fRows.Close()

			for i := range posts {
				if posts[i].Profile != nil {
					if list, ok := followersByAuthor[posts[i].Profile.ID]; ok {
						posts[i].Profile.Followers = list
					}
				}
			}
		}
	}

	// 3. Fetch post likes
	lRows, err := h.db.Query(ctx, `
		SELECT post_id, user_id
		FROM likes
		WHERE post_id = ANY($1)
	`, postIDs)
	if err == nil {
		for lRows.Next() {
			var postID int
			var userID string
			if scanErr := lRows.Scan(&postID, &userID); scanErr == nil {
				if idx, ok := postIndex[postID]; ok {
					posts[idx].Likes = append(posts[idx].Likes, models.LikeSummary{UserID: userID})
				}
			}
		}
		lRows.Close()
	}

	// 4. Fetch post bookmarks
	bRows, err := h.db.Query(ctx, `
		SELECT post_id, folder_id, user_id
		FROM bookmarks
		WHERE post_id = ANY($1)
	`, postIDs)
	if err == nil {
		for bRows.Next() {
			var postID int
			var folderID *int
			var userID string
			if scanErr := bRows.Scan(&postID, &folderID, &userID); scanErr == nil {
				if idx, ok := postIndex[postID]; ok {
					posts[idx].Bookmarks = append(posts[idx].Bookmarks, models.BookmarkSummary{
						FolderID: folderID,
						UserID:   userID,
					})
				}
			}
		}
		bRows.Close()
	}

	// 5. Fetch comments + commenter profile
	cRows, err := h.db.Query(ctx, `
		SELECT
			c.id, c.post_id, c.user_id, c.text, COALESCE(c.is_spoiler, FALSE), c.reason,
			c.likes_count, c.parent_id, c.created_at,
			pr.id, pr.username, pr.full_name, pr.avatar_url
		FROM comments c
		LEFT JOIN profiles pr ON pr.id = c.user_id
		WHERE c.post_id = ANY($1)
		ORDER BY c.created_at DESC NULLS LAST, c.id DESC
	`, postIDs)
	if err == nil {
		commentIDs := make([]int, 0)
		type commentLoc struct {
			postIdx    int
			commentIdx int
		}
		commentLocMap := make(map[int]commentLoc)

		for cRows.Next() {
			var cm models.Comment
			var postID *int
			var userID *string
			var profID, profUsername, profFullName, profAvatar *string

			if scanErr := cRows.Scan(
				&cm.ID, &postID, &userID, &cm.Text, &cm.IsSpoiler, &cm.Reason,
				&cm.LikesCount, &cm.ParentID, &cm.CreatedAt,
				&profID, &profUsername, &profFullName, &profAvatar,
			); scanErr != nil || postID == nil {
				continue
			}

			cm.PostID = *postID
			if userID != nil {
				cm.UserID = *userID
			}
			cm.Likes = make([]models.LikeSummary, 0)
			if profID != nil {
				cm.Profile = &models.Profile{
					ID:        *profID,
					Username:  profUsername,
					FullName:  profFullName,
					AvatarURL: profAvatar,
					Followers: make([]models.FollowSummary, 0),
				}
			}

			if pIdx, ok := postIndex[cm.PostID]; ok {
				cIdx := len(posts[pIdx].Comments)
				posts[pIdx].Comments = append(posts[pIdx].Comments, cm)
				commentLocMap[cm.ID] = commentLoc{postIdx: pIdx, commentIdx: cIdx}
				commentIDs = append(commentIDs, cm.ID)
			}
		}
		cRows.Close()

		// 6. Fetch comment likes
		if len(commentIDs) > 0 {
			clRows, clErr := h.db.Query(ctx, `
				SELECT comment_id, user_id
				FROM comment_likes
				WHERE comment_id = ANY($1)
			`, commentIDs)
			if clErr == nil {
				for clRows.Next() {
					var commentID int
					var userID string
					if scanErr := clRows.Scan(&commentID, &userID); scanErr == nil {
						if loc, ok := commentLocMap[commentID]; ok {
							posts[loc.postIdx].Comments[loc.commentIdx].Likes = append(
								posts[loc.postIdx].Comments[loc.commentIdx].Likes,
								models.LikeSummary{UserID: userID},
							)
						}
					}
				}
				clRows.Close()
			}
		}
	}

	c.JSON(http.StatusOK, posts)
}

type createPostRequest struct {
	MediaURL      string   `json:"mediaUrl" binding:"required"`
	MediaType     string   `json:"mediaType" binding:"required"`
	Duration      *float64 `json:"duration"`
	Caption       *string  `json:"caption"`
	Context       *string  `json:"context"`
	IsMovie       bool     `json:"isMovie"`
	MovieTitle    *string  `json:"movieTitle"`
	MovieSynopsis *string  `json:"movieSynopsis"`
}

func (h *PostHandler) CreatePost(c *gin.Context) {
	ctx := c.Request.Context()
	userID := middleware.GetUserID(c)

	var req createPostRequest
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
		INSERT INTO posts (user_id, media_url, media_type, duration, caption, context, is_movie, movie_title, movie_synopsis)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
		RETURNING id
	`, userID, req.MediaURL, req.MediaType, req.Duration, req.Caption, req.Context, req.IsMovie, req.MovieTitle, req.MovieSynopsis).Scan(&id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create post"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{"id": id})
}

func (h *PostHandler) ToggleLike(c *gin.Context) {
	ctx := c.Request.Context()
	userID := middleware.GetUserID(c)

	postID, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid post id"})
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
	err = tx.QueryRow(ctx, `SELECT id FROM likes WHERE post_id = $1 AND user_id = $2`, postID, userID).Scan(&likeID)

	var liked bool
	if err == nil {
		// Unlike
		if _, err := tx.Exec(ctx, `DELETE FROM likes WHERE id = $1`, likeID); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to remove like"})
			return
		}
		if _, err := tx.Exec(ctx, `UPDATE posts SET likes_count = GREATEST(likes_count - 1, 0) WHERE id = $1`, postID); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update likes count"})
			return
		}
		liked = false
	} else if err == pgx.ErrNoRows {
		// Like
		if _, err := tx.Exec(ctx, `INSERT INTO likes (post_id, user_id) VALUES ($1, $2)`, postID, userID); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to insert like"})
			return
		}
		if _, err := tx.Exec(ctx, `UPDATE posts SET likes_count = likes_count + 1 WHERE id = $1`, postID); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update likes count"})
			return
		}
		liked = true
	} else {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to query like"})
		return
	}

	if err := tx.Commit(ctx); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to commit transaction"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"liked": liked})
}
