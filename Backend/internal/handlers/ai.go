package handlers

import (
	"log"
	"net/http"

	"nukev-backend/internal/services"

	"github.com/gin-gonic/gin"
)

type AIHandler struct {
	aiService *services.AIService
}

func NewAIHandler(aiService *services.AIService) *AIHandler {
	return &AIHandler{aiService: aiService}
}

type validateSpoilerRequest struct {
	VideoContext string `json:"video_context"`
	CommentText  string `json:"comment_text" binding:"required"`
}

func (h *AIHandler) ValidateSpoiler(c *gin.Context) {
	var req validateSpoilerRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	result, err := h.aiService.ValidateSpoiler(c.Request.Context(), req.VideoContext, req.CommentText)
	if err != nil {
		log.Printf("[AI ValidateSpoiler] fallback due to error: %v", err)
		c.JSON(http.StatusOK, gin.H{
			"is_spoiler": false,
			"reason":     "",
		})
		return
	}

	c.JSON(http.StatusOK, result)
}

type analyzeMediaRequest struct {
	ImageBase64 string `json:"image_base64" binding:"required"`
}

func (h *AIHandler) AnalyzeMedia(c *gin.Context) {
	var req analyzeMediaRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	result, err := h.aiService.AnalyzeMedia(c.Request.Context(), req.ImageBase64)
	if err != nil {
		log.Printf("[AI AnalyzeMedia] error: %v", err)
		c.JSON(http.StatusOK, gin.H{
			"success": false,
			"message": "Error connecting to AI service",
		})
		return
	}

	c.JSON(http.StatusOK, result)
}

type spoilerHintRequest struct {
	CommentText string `json:"commentText" binding:"required"`
	Reason      string `json:"reason"`
}

func (h *AIHandler) GenerateSpoilerHint(c *gin.Context) {
	var req spoilerHintRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	hint := h.aiService.GenerateSpoilerHint(c.Request.Context(), req.CommentText, req.Reason)
	c.JSON(http.StatusOK, gin.H{"hint": hint})
}
