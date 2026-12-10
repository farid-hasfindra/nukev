package models

import "time"

type FollowSummary struct {
	FollowerID  string `json:"followerId"`
	FollowingID string `json:"followingId,omitempty"`
}

type LikeSummary struct {
	UserID string `json:"userId"`
}

type BookmarkSummary struct {
	ID       int    `json:"id,omitempty"`
	PostID   int    `json:"postId,omitempty"`
	FolderID *int   `json:"folderId"`
	UserID   string `json:"userId"`
}

type Profile struct {
	ID        string          `json:"id"`
	Username  *string         `json:"username"`
	FullName  *string         `json:"fullName"`
	AvatarURL *string         `json:"avatarUrl"`
	Bio       *string         `json:"bio"`
	Onboarded bool            `json:"onboarded"`
	UpdatedAt *time.Time      `json:"updatedAt,omitempty"`
	Followers []FollowSummary `json:"followers"`
	Following []FollowSummary `json:"following,omitempty"`
	Posts     []Post          `json:"posts,omitempty"`
}

type Comment struct {
	ID         int           `json:"id"`
	PostID     int           `json:"postId"`
	UserID     string        `json:"userId"`
	Text       string        `json:"text"`
	IsSpoiler  bool          `json:"isSpoiler"`
	Reason     *string       `json:"reason"`
	LikesCount int           `json:"likesCount"`
	ParentID   *int          `json:"parentId"`
	CreatedAt  *time.Time    `json:"createdAt"`
	Profile    *Profile      `json:"profile"`
	Likes      []LikeSummary `json:"likes"`
}

type Post struct {
	ID            int               `json:"id"`
	UserID        *string           `json:"userId"`
	MediaURL      string            `json:"mediaUrl"`
	MediaType     *string           `json:"mediaType"`
	Duration      *float64          `json:"duration,omitempty"`
	Caption       *string           `json:"caption"`
	Context       *string           `json:"context"`
	IsMovie       bool              `json:"isMovie"`
	MovieTitle    *string           `json:"movieTitle"`
	MovieSynopsis *string           `json:"movieSynopsis"`
	LikesCount    int               `json:"likesCount"`
	CreatedAt     *time.Time        `json:"createdAt"`
	Profile       *Profile          `json:"profile"`
	Comments      []Comment         `json:"comments"`
	Likes         []LikeSummary     `json:"likes"`
	Bookmarks     []BookmarkSummary `json:"bookmarks"`
}

type Folder struct {
	ID        int        `json:"id"`
	UserID    string     `json:"userId"`
	Name      string     `json:"name"`
	ParentID  *int       `json:"parentId"`
	CreatedAt *time.Time `json:"createdAt,omitempty"`
}

type BookmarkWithDetails struct {
	ID        int        `json:"id"`
	UserID    string     `json:"userId"`
	PostID    int        `json:"postId"`
	FolderID  *int       `json:"folderId"`
	CreatedAt *time.Time `json:"createdAt,omitempty"`
	Post      *Post      `json:"post"`
	Folder    *Folder    `json:"folder"`
}
