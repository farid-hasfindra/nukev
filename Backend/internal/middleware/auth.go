package middleware

import (
	"net/http"
	"strings"

	"github.com/clerk/clerk-sdk-go/v2/jwt"
	"github.com/gin-gonic/gin"
)

const ContextUserIDKey = "userID"

// RequireAuth verifies the Clerk Bearer JWT and stores the Clerk user ID in Gin context.
func RequireAuth() gin.HandlerFunc {
	return func(c *gin.Context) {
		token, ok := extractBearerToken(c)
		if !ok {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "missing or invalid authorization header"})
			return
		}

		claims, err := jwt.Verify(c.Request.Context(), &jwt.VerifyParams{
			Token: token,
		})
		if err != nil || claims == nil || claims.Subject == "" {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
			return
		}

		c.Set(ContextUserIDKey, claims.Subject)
		c.Next()
	}
}

// OptionalAuth attempts to verify a Clerk Bearer JWT if present, but continues even without one.
func OptionalAuth() gin.HandlerFunc {
	return func(c *gin.Context) {
		if token, ok := extractBearerToken(c); ok {
			if claims, err := jwt.Verify(c.Request.Context(), &jwt.VerifyParams{Token: token}); err == nil && claims != nil && claims.Subject != "" {
				c.Set(ContextUserIDKey, claims.Subject)
			}
		}
		c.Next()
	}
}

// GetUserID retrieves the authenticated Clerk user ID from Gin context.
func GetUserID(c *gin.Context) string {
	if val, exists := c.Get(ContextUserIDKey); exists {
		if uid, ok := val.(string); ok {
			return uid
		}
	}
	return ""
}

func extractBearerToken(c *gin.Context) (string, bool) {
	authHeader := c.GetHeader("Authorization")
	if authHeader == "" {
		return "", false
	}
	parts := strings.SplitN(authHeader, " ", 2)
	if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") || strings.TrimSpace(parts[1]) == "" {
		return "", false
	}
	return strings.TrimSpace(parts[1]), true
}
