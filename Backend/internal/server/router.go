package server

import (
	"time"

	"nukev-backend/internal/config"
	"nukev-backend/internal/handlers"
	"nukev-backend/internal/middleware"
	"nukev-backend/internal/services"

	"github.com/clerk/clerk-sdk-go/v2"
	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgxpool"
)

func NewRouter(cfg *config.Config, dbPool *pgxpool.Pool) *gin.Engine {
	gin.SetMode(cfg.GinMode)
	if cfg.ClerkSecretKey != "" {
		clerk.SetKey(cfg.ClerkSecretKey)
	}

	// Services
	profileService := services.NewProfileService(dbPool)
	aiService := services.NewAIService(cfg.AIBackendURL, cfg.GroqAPIKey)

	// Handlers
	healthHandler := handlers.NewHealthHandler(dbPool)
	postHandler := handlers.NewPostHandler(dbPool, profileService)
	commentHandler := handlers.NewCommentHandler(dbPool, profileService)
	folderHandler := handlers.NewFolderHandler(dbPool, profileService)
	bookmarkHandler := handlers.NewBookmarkHandler(dbPool, profileService)
	profileHandler := handlers.NewProfileHandler(dbPool, profileService)
	aiHandler := handlers.NewAIHandler(aiService)

	r := gin.Default()
	r.Use(cors.New(cors.Config{
		AllowOrigins:     cfg.CORSOrigins,
		AllowMethods:     []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Accept", "Authorization"},
		ExposeHeaders:    []string{"Content-Length"},
		AllowCredentials: true,
		MaxAge:           12 * time.Hour,
	}))

	// Health check & root
	r.GET("/health", healthHandler.Check)
	r.GET("/", func(c *gin.Context) {
		c.JSON(200, gin.H{"message": "Nukev Go + Gin Backend API"})
	})
	r.GET("/api/index", func(c *gin.Context) {
		c.JSON(200, gin.H{"message": "Nukev Go + Gin Backend API"})
	})

	api := r.Group("/api/v1")
	{
		// Public endpoints
		api.GET("/posts", middleware.OptionalAuth(), postHandler.GetFeed)
		api.GET("/profiles/by-username/:username", profileHandler.GetByUsername)

		// AI proxy / helper endpoints (accessible in demo mode & logged-in mode)
		aiGroup := api.Group("/ai")
		{
			aiGroup.POST("/validate-spoiler", aiHandler.ValidateSpoiler)
			aiGroup.POST("/analyze-media", aiHandler.AnalyzeMedia)
			aiGroup.POST("/spoiler-hint", aiHandler.GenerateSpoilerHint)
		}

		// Authenticated endpoints (Clerk Bearer JWT required)
		authGroup := api.Group("")
		authGroup.Use(middleware.RequireAuth())
		{
			// Posts
			authGroup.POST("/posts", postHandler.CreatePost)
			authGroup.POST("/posts/:id/like", postHandler.ToggleLike)

			// Comments
			authGroup.POST("/comments", commentHandler.CreateComment)
			authGroup.DELETE("/comments/:id", commentHandler.DeleteComment)
			authGroup.POST("/comments/:id/like", commentHandler.ToggleCommentLike)

			// Folders
			authGroup.GET("/folders", folderHandler.ListFolders)
			authGroup.POST("/folders", folderHandler.CreateFolder)
			authGroup.PATCH("/folders/:id", folderHandler.UpdateFolder)
			authGroup.DELETE("/folders/:id", folderHandler.DeleteFolder)
			authGroup.POST("/folders/:id/duplicate", folderHandler.DuplicateFolder)

			// Bookmarks
			authGroup.GET("/bookmarks", bookmarkHandler.ListMyBookmarks)
			authGroup.GET("/bookmarks/post/:postId", bookmarkHandler.GetBookmarksForPost)
			authGroup.POST("/bookmarks/post/:postId/toggle", bookmarkHandler.ToggleBookmark)
			authGroup.PUT("/bookmarks/post/:postId/folders", bookmarkHandler.SetFoldersForBookmark)

			// Profiles & Follow
			authGroup.GET("/profiles/me", profileHandler.GetMe)
			authGroup.PATCH("/profiles/me", profileHandler.UpdateMe)
			authGroup.GET("/profiles/check-username", profileHandler.CheckUsername)
			authGroup.POST("/profiles/:userId/follow", profileHandler.ToggleFollow)
		}
	}

	return r
}
