package main

import (
	"context"
	"log"

	"nukev-backend/internal/config"
	"nukev-backend/internal/database"
)

func main() {
	cfg := config.Load()

	pool, err := database.Connect(cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("Database connection failed: %v", err)
	}
	defer pool.Close()

	ctx := context.Background()
	log.Println("Memulai proses seeding database Nukev (Go)...")

	// 1. Clear old data
	for _, stmt := range []string{
		"DELETE FROM comments",
		"DELETE FROM posts",
		"DELETE FROM profiles",
	} {
		if _, err := pool.Exec(ctx, stmt); err != nil {
			log.Fatalf("Failed to clear table (%s): %v", stmt, err)
		}
	}

	// 2. Insert profiles
	profiles := []struct {
		id, username, fullName, avatarURL, bio string
	}{
		{"seed_user_alex", "alex_studio", "Alex Pratama", "https://api.dicebear.com/8.x/avataaars/svg?seed=alex", "Fotografer & Travel Enthusiast | Keliling dunia satu jepretan"},
		{"seed_user_movie", "movie_geek99", "Sinta Novia", "https://api.dicebear.com/8.x/avataaars/svg?seed=sinta", "Pecinta film sejati | Review jujur tanpa basa-basi"},
		{"seed_user_chef", "chef_hendra", "Hendra Wijaya", "https://api.dicebear.com/8.x/avataaars/svg?seed=hendra", "Chef rumahan | Masak enak itu mudah!"},
		{"seed_user_tech", "tech_ridwan", "Ridwan Fauzi", "https://api.dicebear.com/8.x/avataaars/svg?seed=ridwan", "Software Engineer | Tools, AI, dan segala hal tech"},
		{"seed_user_fitness", "fitness_sari", "Sari Rahayu", "https://api.dicebear.com/8.x/avataaars/svg?seed=sari", "Personal Trainer | Sehat itu gaya hidup, bukan beban"},
	}
	for _, p := range profiles {
		if _, err := pool.Exec(ctx, `
			INSERT INTO profiles (id, username, full_name, avatar_url, bio, onboarded)
			VALUES ($1, $2, $3, $4, $5, TRUE)
		`, p.id, p.username, p.fullName, p.avatarURL, p.bio); err != nil {
			log.Fatalf("Failed to insert profile %s: %v", p.username, err)
		}
	}

	// 3. Insert posts
	posts := []struct {
		userID, mediaURL, mediaType, caption, context string
	}{
		{"seed_user_alex", "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800&auto=format&fit=crop&q=80", "image", "Golden hour di puncak Rinjani. Worth every step of the climb.", "Travel Indonesia Rinjani Lombok Sunset Mountain"},
		{"seed_user_movie", "https://images.unsplash.com/photo-1460881680858-30d872d5b530?w=800&auto=format&fit=crop&q=80", "image", "Endgame vs Infinity War — mana yang lebih epik menurut kalian? (HATI-HATI SPOILER ya...)", "Marvel Avengers Endgame Infinity War MCU Superhero"},
		{"seed_user_chef", "https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=800&auto=format&fit=crop&q=80", "image", "Rendang 6 jam akhirnya jadi! Resep lengkap di bio.", "Resep Masakan Indonesia Rendang Kuliner Food"},
		{"seed_user_tech", "https://images.unsplash.com/photo-1677442135703-1787eea5ce01?w=800&auto=format&fit=crop&q=80", "image", "5 tools AI yang mengubah cara saya kerja sebagai developer.", "AI Tools Developer Productivity Software Engineering Technology"},
		{"seed_user_fitness", "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=800&auto=format&fit=crop&q=80", "image", "Morning run 5km selesai! Mulai hari dengan bergerak.", "Fitness Running Exercise Morning Workout Health Lifestyle"},
	}

	postIDs := make([]int, 0, len(posts))
	for _, p := range posts {
		var id int
		if err := pool.QueryRow(ctx, `
			INSERT INTO posts (user_id, media_url, media_type, caption, context)
			VALUES ($1, $2, $3, $4, $5)
			RETURNING id
		`, p.userID, p.mediaURL, p.mediaType, p.caption, p.context).Scan(&id); err != nil {
			log.Fatalf("Failed to insert post: %v", err)
		}
		postIDs = append(postIDs, id)
	}

	// 4. Insert sample comments (including 1 spoiler)
	comments := []struct {
		postIdx   int
		userID    string
		text      string
		isSpoiler bool
		reason    string
	}{
		{0, "seed_user_movie", "AMAZING VIEW! Rinjani masuk bucket list aku nih!", false, ""},
		{1, "seed_user_tech", "Ternyata di Endgame, Tony Stark meninggal setelah berhasil mengalahkan Thanos menggunakan Infinity Gauntlet!", true, "Mengandung spoiler besar tentang kematian karakter utama di Avengers: Endgame"},
		{1, "seed_user_fitness", "Infinity War lebih emosional sih menurutku, ending-nya devastating.", false, ""},
		{2, "seed_user_alex", "Rendangnya kelihatan juicy banget! Share resepnya dong Kak Hendra.", false, ""},
		{3, "seed_user_alex", "Cobain tools AI terbaru buat coding, gamechanger banget!", false, ""},
	}
	for _, cm := range comments {
		var reason *string
		if cm.reason != "" {
			r := cm.reason
			reason = &r
		}
		if _, err := pool.Exec(ctx, `
			INSERT INTO comments (post_id, user_id, text, is_spoiler, reason)
			VALUES ($1, $2, $3, $4, $5)
		`, postIDs[cm.postIdx], cm.userID, cm.text, cm.isSpoiler, reason); err != nil {
			log.Fatalf("Failed to insert comment: %v", err)
		}
	}

	log.Println("Seeding selesai! (5 profiles, 5 posts, 5 comments)")
}
