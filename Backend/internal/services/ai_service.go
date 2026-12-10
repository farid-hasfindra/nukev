package services

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

type AIService struct {
	aiBackendURL string
	groqAPIKey   string
	httpClient   *http.Client
}

func NewAIService(aiBackendURL, groqAPIKey string) *AIService {
	return &AIService{
		aiBackendURL: strings.TrimRight(aiBackendURL, "/"),
		groqAPIKey:   groqAPIKey,
		httpClient: &http.Client{
			Timeout: 30 * time.Second,
		},
	}
}

type SpoilerValidationResult struct {
	IsSpoiler       bool    `json:"is_spoiler"`
	ConfidenceScore float64 `json:"confidence_score,omitempty"`
	Reason          string  `json:"reason"`
}

type MediaAnalysisResult struct {
	Title       string  `json:"title"`
	Synopsis    *string `json:"synopsis,omitempty"`
	ReleaseDate *string `json:"release_date,omitempty"`
	PosterURL   *string `json:"poster_url,omitempty"`
	Success     bool    `json:"success"`
	Message     *string `json:"message,omitempty"`
}

func (s *AIService) ValidateSpoiler(ctx context.Context, videoContext, commentText string) (*SpoilerValidationResult, error) {
	payload := map[string]string{
		"video_context": videoContext,
		"comment_text":  commentText,
	}
	body, err := json.Marshal(payload)
	if err != nil {
		return nil, err
	}

	req, err := http.NewRequestWithContext(
		ctx,
		http.MethodPost,
		s.aiBackendURL+"/api/v1/comments/validate-spoiler",
		bytes.NewReader(body),
	)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := s.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		errBody, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("AI backend status %d: %s", resp.StatusCode, string(errBody))
	}

	var result SpoilerValidationResult
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, err
	}
	return &result, nil
}

func (s *AIService) AnalyzeMedia(ctx context.Context, imageBase64 string) (*MediaAnalysisResult, error) {
	payload := map[string]string{
		"image_base64": imageBase64,
	}
	body, err := json.Marshal(payload)
	if err != nil {
		return nil, err
	}

	req, err := http.NewRequestWithContext(
		ctx,
		http.MethodPost,
		s.aiBackendURL+"/api/v1/media/analyze",
		bytes.NewReader(body),
	)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := s.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		errBody, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("AI backend status %d: %s", resp.StatusCode, string(errBody))
	}

	var result MediaAnalysisResult
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, err
	}
	return &result, nil
}

// GenerateSpoilerHint calls Groq Chat Completions API (qwen/qwen3.8-27b) to produce a subtle spoiler hint.
func (s *AIService) GenerateSpoilerHint(ctx context.Context, commentText, reason string) string {
	const fallback = "Ada sesuatu yang tersembunyi di sini... sesuatu yang mungkin akan mengejutkan Anda."

	if s.groqAPIKey == "" {
		return fallback
	}

	if strings.TrimSpace(reason) == "" {
		reason = "Mengandung informasi sensitif"
	}

	systemPrompt := `Kamu adalah asisten yang ahli dalam memberi petunjuk samar tentang isi sebuah komentar spoiler film/serial.
Tugasmu: Jelaskan isi komentar berikut ini secara SANGAT SAMARAN — jangan sebutkan nama karakter, nama tempat, atau kejadian spesifik secara langsung.
Gunakan kiasan, metafora, atau deskripsi emosional untuk memberi gambaran umum tanpa membocorkan detail.
Jawab dalam 1-2 kalimat singkat bahasa Indonesia yang mengalir natural.
Jangan gunakan kata-kata seperti "spoiler", "komentar", atau "film" secara eksplisit.`

	userPrompt := fmt.Sprintf("Komentar: \"%s\"\nAlasan terdeteksi spoiler: %s\n\nBerikan petunjuk samaran:", commentText, reason)

	reqBody := map[string]any{
		"model": "qwen/qwen3.8-27b",
		"messages": []map[string]string{
			{"role": "system", "content": systemPrompt},
			{"role": "user", "content": userPrompt},
		},
		"temperature": 0.8,
		"max_tokens":  100,
	}

	encoded, err := json.Marshal(reqBody)
	if err != nil {
		return fallback
	}

	req, err := http.NewRequestWithContext(
		ctx,
		http.MethodPost,
		"https://api.groq.com/openai/v1/chat/completions",
		bytes.NewReader(encoded),
	)
	if err != nil {
		return fallback
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+s.groqAPIKey)

	resp, err := s.httpClient.Do(req)
	if err != nil {
		return fallback
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fallback
	}

	var parsed struct {
		Choices []struct {
			Message struct {
				Content string `json:"content"`
			} `json:"message"`
		} `json:"choices"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&parsed); err != nil {
		return fallback
	}

	if len(parsed.Choices) > 0 {
		hint := strings.TrimSpace(parsed.Choices[0].Message.Content)
		if hint != "" {
			return hint
		}
	}
	return "Komentar ini menyimpan sesuatu yang mungkin akan mengubah cara Anda menikmati ceritanya..."
}
