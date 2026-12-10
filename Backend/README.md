# Nukev Backend API (Go + Gin)

Standalone REST API backend untuk aplikasi **Nukev**, dibangun dengan **Go (Golang)**, **Gin**, **pgx/v5 (Neon PostgreSQL)**, dan **Clerk SDK Go v2**.

## Fitur & Endpoint

| Method | Endpoint | Auth | Deskripsi |
|---|---|---|---|
| `GET` | `/health` | Public | Health check server & koneksi Neon PostgreSQL |
| `GET` | `/api/v1/posts` | Optional | Feed postingan (dengan profil, komentar, like, bookmark) |
| `POST` | `/api/v1/posts` | Clerk JWT | Buat postingan baru |
| `POST` | `/api/v1/posts/:id/like` | Clerk JWT | Toggle like postingan |
| `POST` | `/api/v1/comments` | Clerk JWT | Tambah komentar / balasan |
| `DELETE` | `/api/v1/comments/:id` | Clerk JWT | Hapus komentar milik sendiri |
| `POST` | `/api/v1/comments/:id/like` | Clerk JWT | Toggle like komentar |
| `GET` | `/api/v1/folders` | Clerk JWT | Daftar folder koleksi user |
| `POST` | `/api/v1/folders` | Clerk JWT | Buat folder / sub-folder |
| `PATCH` | `/api/v1/folders/:id` | Clerk JWT | Rename folder |
| `DELETE` | `/api/v1/folders/:id` | Clerk JWT | Hapus folder & isinya |
| `POST` | `/api/v1/folders/:id/duplicate` | Clerk JWT | Duplikasi folder (struktur saja / + konten) |
| `GET` | `/api/v1/bookmarks` | Clerk JWT | Semua bookmark user beserta post & folder |
| `GET` | `/api/v1/bookmarks/post/:postId` | Clerk JWT | Bookmark user pada post tertentu |
| `POST` | `/api/v1/bookmarks/post/:postId/toggle` | Clerk JWT | Toggle simpan ke *Tonton Nanti* |
| `PUT` | `/api/v1/bookmarks/post/:postId/folders` | Clerk JWT | Atur daftar folder untuk post tertentu |
| `GET` | `/api/v1/profiles/me` | Clerk JWT | Profil user login (+ auto-sync dari Clerk) |
| `PATCH` | `/api/v1/profiles/me` | Clerk JWT | Update profil & status onboarding |
| `GET` | `/api/v1/profiles/check-username?username=...` | Clerk JWT | Cek ketersediaan username |
| `GET` | `/api/v1/profiles/by-username/:username` | Public | Lihat profil berdasarkan username |
| `POST` | `/api/v1/profiles/:userId/follow` | Clerk JWT | Follow / unfollow kreator |
| `POST` | `/api/v1/ai/validate-spoiler` | Public | Proxy validasi spoiler ke FastAPI AI Backend |
| `POST` | `/api/v1/ai/analyze-media` | Public | Proxy analisis poster/frame film ke FastAPI AI Backend |
| `POST` | `/api/v1/ai/spoiler-hint` | Public | Generate petunjuk samar (Groq `qwen/qwen3.8-27b`) |

## Menjalankan Secara Lokal

1. Pastikan Go 1.22+ terinstal.
2. Salin `.env.example` menjadi `.env` dan isi variabel yang diperlukan.
3. Jalankan:
   ```bash
   go mod tidy
   go run ./cmd/server
   ```

## Deployment

Backend mendukung dua mode deployment dengan shared router (`pkg/server/router.go`):
1. **Vercel Go Runtime (Serverless — Produksi saat ini: `https://nukev-backend.vercel.app`)**: Menggunakan `api/index.go` dan `vercel.json` dengan `Root Directory: Backend`.
2. **Docker / Container Host (Railway / Render / Fly.io / Cloud Run)**: Menggunakan `Dockerfile` multi-stage dengan entrypoint `cmd/server/main.go`.

Environment variables yang dibutuhkan:
- `DATABASE_URL`
- `CLERK_SECRET_KEY`
- `AI_BACKEND_URL`
- `GROQ_API_KEY`
- `CORS_ORIGINS` (misal: `https://nukev.vercel.app`)
- `GIN_MODE=release`
- `PORT` (opsional, default `8080` untuk mode lokal/Docker)
