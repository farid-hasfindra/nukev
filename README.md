# Nukev

Nukev adalah platform berbagi video dan gambar vertikal (9:16) yang dirancang untuk diskusi film, serial, dan konten kreatif dengan perlindungan spoiler berbasis AI serta manajemen koleksi tersimpan berstruktur hierarkis.

Repositori ini mengelola tiga layanan yang terpisah secara arsitektural — **Frontend**, **Backend**, dan **AI Backend** — sehingga masing-masing dapat dikembangkan, diuji, diskalakan, dan di-deploy secara independen.

| Layanan | Stack | Deployment Produksi |
|---|---|---|
| **1. Frontend** | Next.js 14 (App Router), Tailwind CSS, Clerk, UploadThing | https://nukev.vercel.app |
| **2. Backend** | Go 1.22, Gin, pgx/v5 (Neon PostgreSQL), Clerk SDK Go v2 | https://nukev-backend.vercel.app |
| **3. AI Backend** | Python, FastAPI, Groq (`qwen/qwen3.8-27b`), TMDB API v3 | https://asdjbfag-nukev-ai-api.hf.space |

---

## Latar Belakang Masalah

Pengalaman pengguna pada platform video pendek bertema film dan hiburan memiliki beberapa persoalan teknis yang jarang ditangani secara menyeluruh:

1. **Kebocoran spoiler di kolom komentar**
   Pendekatan moderasi konvensional berbasis daftar kata kunci (*keyword blacklist*) tidak efektif untuk spoiler. Sebuah komentar seperti *"sayang banget di akhir dia mengorbankan dirinya"* tidak mengandung kata terlarang, tetapi merusak pengalaman menonton bila konteks videonya membahas film tertentu. Deteksi spoiler membutuhkan pemahaman semantik terhadap hubungan antara konteks konten dan isi komentar.

2. **Keterbatasan rasa ingin tahu pengguna terhadap komentar yang disensor**
   Menyembunyikan komentar sepenuhnya sering memaksa pengguna memilih antara melewatkan diskusi atau nekat membuka spoiler. Diperlukan mekanisme antara berupa ringkasan samar (*hint*) yang memberi gambaran emosional tanpa membocorkan nama karakter atau alur cerita.

3. **Organisasi konten tersimpan yang datar**
   Mayoritas platform sosial hanya menyediakan satu daftar bookmark datar. Bagi pengguna yang menyimpan banyak referensi (ulasan film, tutorial, resep), pencarian ulang menjadi tidak efisien tanpa struktur direktori bersarang (*nested folders*).

4. **Beban inferensi AI yang membebani server aplikasi utama**
   Menggabungkan panggilan model LLM dan *vision* langsung ke dalam alur aplikasi frontend/monolitik membuat latensi tidak terprediksi, dependensi runtime menjadi berat, serta menyulitkan isolasi kegagalan (*fault isolation*) ketika layanan eksternal melambat atau tidak tersedia.

Nukev menyelesaikan keempat persoalan tersebut dengan memisahkan lapisan presentasi, lapisan domain transaksional, dan lapisan inferensi AI ke dalam tiga layanan mandiri.

---

## Arsitektur & System Design

### Diagram Arsitektur Sistem

```mermaid
flowchart LR
    User["Browser / Client"]

    subgraph FE["1. Frontend (Next.js 14 - Port 3000)"]
        UI["Feed, Koleksi, Profil, Komentar UI"]
        SA["Server Actions & RSC Proxy"]
        UT["UploadThing Route Handler"]
    end

    subgraph BE["2. Backend (Go + Gin - Port 8080)"]
        MW["Clerk JWT Middleware"]
        API["REST API Handlers"]
        SVC["Profile & AI Gateway Service"]
    end

    subgraph AI["3. AI Backend (Python + FastAPI - Port 7860)"]
        SD["Spoiler Detector"]
        VA["Vision Movie Analyzer"]
        TMDBSVC["TMDB Metadata Client"]
    end

    Clerk["Clerk Auth"]
    UTCloud["UploadThing Cloud"]
    Neon[("Neon PostgreSQL")]
    Groq["Groq Cloud LLM"]
    TMDB["TMDB API v3"]

    User --> UI
    UI <--> Clerk
    UI --> UT --> UTCloud
    UI --> SA
    SA -- "HTTP/JSON + Clerk Bearer JWT" --> MW
    MW --> API
    MW -. "Verify JWKS / User Sync" .-> Clerk
    API --> Neon
    API --> SVC
    SVC -- "Spoiler Hint (qwen/qwen3.8-27b)" --> Groq
    SVC -- "HTTP/JSON" --> SD
    SVC -- "HTTP/JSON" --> VA
    SD --> Groq
    VA --> Groq
    VA --> TMDBSVC --> TMDB
```

### Alur Validasi Komentar & Proteksi Spoiler

```mermaid
sequenceDiagram
    actor User
    participant FE as Frontend (Next.js)
    participant BE as Backend (Go + Gin)
    participant AI as AI Backend (FastAPI)
    participant Groq as Groq LLM
    participant DB as Neon PostgreSQL

    User->>FE: Kirim komentar pada postingan film
    FE->>BE: POST /api/v1/ai/validate-spoiler (video_context, comment_text)
    BE->>AI: POST /api/v1/comments/validate-spoiler
    AI->>Groq: Prompt klasifikasi JSON (qwen/qwen3.8-27b)
    Groq-->>AI: { is_spoiler, confidence_score, reason }
    AI-->>BE: Hasil klasifikasi
    Note over BE: Jika AI gagal/timeout, fallback aman ke is_spoiler=false
    BE-->>FE: { is_spoiler, reason }
    FE->>BE: POST /api/v1/comments (Bearer Clerk JWT + metadata spoiler)
    BE->>DB: INSERT INTO comments
    DB-->>BE: Comment ID
    BE-->>FE: 201 Created
    FE-->>User: Render komentar (ditutup overlay spoiler jika is_spoiler=true)
```

---

## Ringkasan 3 Layanan Utama

### 1. Frontend (`Frontend/`)

Lapisan antarmuka pengguna dibangun menggunakan **Next.js 14 (App Router)**, **TypeScript**, **Tailwind CSS**, dan **Framer Motion**. Frontend tidak memiliki koneksi langsung ke database; seluruh pembacaan dan mutasi data diteruskan ke Go Backend melalui modul [backend.ts](Frontend/src/lib/backend.ts).

**Tanggung jawab utama:**
- **Feed Vertikal 9:16**: Navigasi *scroll-snap* layar penuh, *double-tap like*, tombol follow, share tautan langsung (`/?post=ID`), serta pemutaran video otomatis untuk item aktif.
- **Upload Media & Auto-Scan Film**: Dialog unggah bertahap yang mengunggah gambar (maks. 4 MB) dan video (maks. 16 MB) langsung ke UploadThing Cloud. Jika pengguna menandai konten sebagai film, frontend mengambil frame awal video (via HTML5 Canvas) atau gambar dalam bentuk base64 untuk dianalisis judul dan sinopsisnya secara otomatis.
- **Panel Komentar & Spoiler Shield**: Menampilkan balasan bertingkat (*nested replies*), menutup komentar spoiler dengan overlay interaktif, serta menyediakan fitur *Komentar Samaran* yang hasilnya di-cache di `localStorage` untuk menekan panggilan LLM berulang.
- **Explorer Koleksi Tersimpan (`/saved`)**: Navigasi ala *file explorer* dengan *breadcrumb*, riwayat *back/forward* berbasis query URL, folder bersarang tanpa batas kedalaman, rename inline, duplikasi folder (struktur saja atau beserta kontennya), dan daftar default *Tonton Nanti*.
- **Manajemen Profil & Onboarding (`/profile`)**: Pemilihan username unik secara real-time dengan *debounce* serta penyuntingan bio dan avatar.
- **Mode Demo Terisolasi**: Memungkinkan eksplorasi antarmuka dan pengujian fitur secara lokal melalui `localStorage` tanpa membuat akun.

**Alasan pemilihan teknologi:**
- **Next.js App Router + Server Actions**: Digunakan sebagai lapisan *Backend-for-Frontend (BFF)* tipis. Token sesi Clerk diambil di sisi server (`auth().getToken()`) dan diteruskan ke Go Backend, sehingga kredensial dan konfigurasi URL internal tidak perlu terekspos ke kode klien.
- **UploadThing**: Memisahkan lalu lintas file biner (video/gambar) dari Go Backend agar server API utama tidak terbebani *bandwidth* dan memori *multipart upload*.
- **Clerk**: Menangani alur autentikasi lengkap (OAuth, sesi, manajemen akun) dan menerbitkan JWT bertanda tangan RS256 yang dapat diverifikasi secara stateless oleh Go Backend.

---

### 2. Backend (`Backend/`)

Lapisan logika bisnis utama dan akses database dibangun secara terpisah menggunakan **Go (Golang) 1.22**, **Gin**, **pgx/v5**, dan **Clerk SDK Go v2**.

**Tanggung jawab utama:**
- **Autentikasi & Sinkronisasi Profil**: Memverifikasi `Authorization: Bearer <token>` pada setiap endpoint terproteksi menggunakan Clerk JWKS. Saat user baru pertama kali berinteraksi, `ProfileService.EnsureProfile` otomatis mengambil metadata dasar dari Clerk dan membuat baris profil di PostgreSQL.
- **Hidrasi Feed Tanpa N+1 Query**: Endpoint `GET /api/v1/posts` memuat postingan beserta profil pembuat, daftar *followers*, komentar, *likes*, dan *bookmarks* menggunakan query batch (`WHERE ... = ANY($1)`), lalu merakit strukturnya di memori Go.
- **Integritas Transaksional (ACID)**: Operasi multi-langkah seperti toggle like (insert/delete baris `likes` + pembaruan kolom `likes_count`), penghapusan komentar beserta balasan dan like-nya, pembaruan daftar folder bookmark, serta duplikasi folder dijalankan di dalam transaksi PostgreSQL (`pgx.Tx`).
- **AI Gateway & Spoiler Hint**: Bertindak sebagai pintu tunggal dari Frontend menuju FastAPI AI Backend (`/api/v1/ai/validate-spoiler`, `/api/v1/ai/analyze-media`) serta menghasilkan *Komentar Samaran* langsung melalui Groq Chat Completions API (`qwen/qwen3.8-27b`).
- **Dual-Entrypoint Portability & Ketahanan Koneksi**: Seluruh definisi route dipusatkan di `pkg/server/router.go` dan dipakai bersama oleh dua entrypoint — `api/index.go` (+ `vercel.json`) untuk deployment serverless di Vercel Go Runtime dengan *lazy singleton initialization* berbasis `sync.Mutex`, serta `cmd/server/main.go` (+ `Dockerfile`) untuk eksekusi lokal maupun container standar. Proses koneksi awal `pgxpool` ke Neon PostgreSQL menerapkan retry otomatis 3 kali (jeda 2 detik) untuk mengantisipasi *cold start* database atau gangguan DNS sesaat.

**Alasan pemilihan teknologi:**
- **Go + Gin**: Memisahkan backend aplikasi dari Next.js memberikan *footprint* memori yang rendah, waktu *cold start* singkat baik pada runtime serverless maupun container, serta penanganan konkurensi yang kuat untuk kombinasi query database dan panggilan HTTP ke layanan AI eksternal. Paket domain ditempatkan di bawah `pkg/` (bukan `internal/`) agar kompatibel dengan modul pembungkus (*wrapper*) pada builder Go di Vercel.
- **`pgx/v5` (pgxpool) dibanding ORM berat**: SQL eksplisit memberikan kontrol penuh terhadap indeks, transaksi, klausa `ON CONFLICT`, dan batching `ANY($1)`, sekaligus menghindari overhead refleksi dan query tersembunyi yang sering muncul pada ORM.
- **Neon PostgreSQL**: Skema Nukev sangat relasional — meliputi relasi *self-referencing* pada `folders.parent_id` dan `comments.parent_id`, *cascading delete*, serta *composite unique constraint* pada `likes`, `comment_likes`, `bookmarks`, dan `follows`. Neon menyediakan PostgreSQL standar yang cocok untuk model deployment serverless/cloud.

**Ringkasan Skema Database (`Backend/migrations/0000_init.sql`):**

| Tabel | Fungsi Utama | Relasi / Constraint Kunci |
|---|---|---|
| `profiles` | Identitas pengguna (Clerk ID) | `username UNIQUE`, `onboarded` |
| `posts` | Postingan video/gambar & metadata film | FK ke `profiles`, kolom `is_movie`, `movie_title`, `movie_synopsis`, `likes_count` |
| `comments` | Komentar utama & balasan | Self-FK `parent_id`, flag `is_spoiler` & `reason`, `likes_count` |
| `likes` | Status like postingan | `UNIQUE(user_id, post_id)` |
| `comment_likes` | Status like komentar | `UNIQUE(user_id, comment_id)` |
| `folders` | Direktori koleksi bersarang | Self-FK `parent_id` (`ON DELETE CASCADE`) |
| `bookmarks` | Pemetaan postingan ke folder | `folder_id NULL` = *Tonton Nanti*, `UNIQUE(user_id, post_id, folder_id)` |
| `follows` | Relasi mengikuti antar pengguna | `UNIQUE(follower_id, following_id)` |

**Ringkasan Endpoint REST API (`/api/v1`):**

| Domain | Method & Path | Auth | Keterangan |
|---|---|---|---|
| System | `GET /health` | Public | Cek status server & koneksi database |
| Feed | `GET /api/v1/posts` | Optional | Daftar postingan terhidrasi lengkap |
| Feed | `POST /api/v1/posts` | JWT | Publikasi postingan baru |
| Feed | `POST /api/v1/posts/:id/like` | JWT | Toggle like postingan |
| Comments | `POST /api/v1/comments` | JWT | Tambah komentar atau balasan |
| Comments | `DELETE /api/v1/comments/:id` | JWT | Hapus komentar milik sendiri beserta balasannya |
| Comments | `POST /api/v1/comments/:id/like` | JWT | Toggle like komentar |
| Folders | `GET / POST /api/v1/folders` | JWT | Ambil daftar atau buat folder/sub-folder |
| Folders | `PATCH / DELETE /api/v1/folders/:id` | JWT | Ubah nama atau hapus folder |
| Folders | `POST /api/v1/folders/:id/duplicate` | JWT | Duplikasi struktur folder (opsional + isi) |
| Bookmarks | `GET /api/v1/bookmarks` | JWT | Semua simpanan user dengan detail post & folder |
| Bookmarks | `GET /api/v1/bookmarks/post/:postId` | JWT | Daftar folder tempat suatu post disimpan |
| Bookmarks | `POST /api/v1/bookmarks/post/:postId/toggle` | JWT | Toggle simpan cepat ke *Tonton Nanti* |
| Bookmarks | `PUT /api/v1/bookmarks/post/:postId/folders` | JWT | Sinkronisasi penempatan post ke beberapa folder |
| Profiles | `GET / PATCH /api/v1/profiles/me` | JWT | Ambil atau perbarui profil user aktif |
| Profiles | `GET /api/v1/profiles/check-username` | JWT | Validasi ketersediaan username |
| Profiles | `GET /api/v1/profiles/by-username/:username` | Public | Lihat profil publik berdasarkan username |
| Profiles | `POST /api/v1/profiles/:userId/follow` | JWT | Follow atau unfollow pengguna |
| AI Proxy | `POST /api/v1/ai/validate-spoiler` | Public | Validasi spoiler via AI Backend |
| AI Proxy | `POST /api/v1/ai/analyze-media` | Public | Analisis poster/frame film via AI Backend |
| AI Proxy | `POST /api/v1/ai/spoiler-hint` | Public | Generate petunjuk samar via Groq |

---

### 3. AI Backend (`AI Backend/`)

Layanan inferensi AI dan pengayaan metadata eksternal dibangun secara independen menggunakan **Python 3.11+**, **FastAPI**, **Pydantic v2**, **Groq SDK**, dan **HTTPX**.

**Tanggung jawab utama:**
- **Deteksi Spoiler Kontekstual (`POST /api/v1/comments/validate-spoiler`)**: Mengevaluasi komentar terhadap `video_context` (judul dan sinopsis film) sebagai *ground truth* menggunakan model `qwen/qwen3.8-27b` dengan `response_format={"type": "json_object"}` dan `temperature=0.1` untuk menjaga konsistensi output (`is_spoiler`, `confidence_score`, `reason`).
- **Identifikasi Film Berbasis Vision & Pengayaan TMDB (`POST /api/v1/media/analyze`)**:
  1. Menerima gambar atau potongan frame video dalam format base64 lalu mengidentifikasi judul film/serial/anime melalui kapabilitas multimodal `qwen/qwen3.8-27b`.
  2. Melakukan pencarian asinkron ke **TMDB API v3** (`id-ID` dengan fallback otomatis ke `en-US`) untuk mengambil judul resmi, sinopsis, tanggal rilis, dan URL poster. Sinopsis inilah yang disimpan ke database agar klasifikasi spoiler pada komentar berikutnya jauh lebih akurat.

**Alasan pemilihan teknologi:**
- **Python + FastAPI**: Ekosistem library AI/LLM paling matang berada di Python. FastAPI memberikan validasi skema request/response yang ketat via Pydantic, dukungan `async/await` untuk I/O ke TMDB, serta dokumentasi OpenAPI/Swagger otomatis (`/docs`).
- **Pemisahan layanan AI dari Go Backend**: Memungkinkan siklus pembaruan prompt, penggantian model LLM, atau penyesuaian konfigurasi container (misalnya di Hugging Face Spaces) dilakukan tanpa perlu membangun ulang atau me-restart Backend transaksional.
- **Groq Cloud (`qwen/qwen3.8-27b`)**: Dipilih karena latensi inferensi yang sangat rendah (sub-detik) untuk interaksi komentar real-time, dukungan bahasa Indonesia yang baik, mode output JSON terstruktur, serta dukungan multimodal (teks + gambar) dalam satu model yang konsisten.

---

## Keputusan Teknis & Trade-offs

Beberapa keputusan desain yang diterapkan secara sadar dalam sistem ini:

- **Fail-open pada validasi spoiler**: Jika AI Backend mengalami timeout atau gangguan jaringan, Go Backend dan FastAPI mengembalikan `is_spoiler: false` alih-alih melempar error `500` ke pengguna. Ketersediaan fitur berkomentar diprioritaskan daripada pemblokiran total saat dependensi eksternal terganggu.
- **Denormalisasi `likes_count`**: Jumlah like disimpan langsung pada tabel `posts` dan `comments` serta diperbarui di dalam transaksi yang sama dengan tabel `likes` / `comment_likes`. Pembacaan feed menjadi lebih cepat karena tidak memerlukan agregasi `COUNT(*)` pada setiap permintaan.
- **Caching *Komentar Samaran* di sisi klien**: Permintaan hint LLM untuk satu komentar disimpan di `localStorage` dengan kunci `nukev_hint_<commentId>` dan menyediakan tombol *regenerate* eksplisit, sehingga pengguna yang membuka-tutup petunjuk tidak memicu pemanggilan API berulang.
- **Pemisahan otoritas upload dan metadata**: UploadThing menangani penyimpanan file media dan mengembalikan URL publik, sedangkan Go Backend hanya memvalidasi dan menyimpan metadata URL tersebut ke PostgreSQL.
- **Lazy initialization dengan `sync.Mutex` (bukan `sync.Once`) pada adapter serverless Go**: Pada `Backend/api/index.go`, inisialisasi `pgxpool` dan Gin engine menggunakan `sync.Mutex` agar jika percobaan inisialisasi pertama gagal (misalnya Neon sedang bangun dari idle), request berikutnya tetap dapat mencoba inisialisasi ulang tanpa membuat instance serverless gagal permanen.

---

## Struktur Direktori

```text
nukev/
├── Frontend/                        # Next.js 14 App Router
│   ├── public/                      # Aset statis
│   ├── src/
│   │   ├── app/                     # Halaman (/, /saved, /profile, auth), Server Actions, UploadThing handler
│   │   ├── components/              # ClientFeed, CommentSidebar, UploadModal, SavedCollectionClient, dll.
│   │   ├── lib/backend.ts           # HTTP client terpusat ke Go Backend (+ Clerk JWT forwarding)
│   │   └── middleware.ts            # Clerk route protection
│   ├── .env.example
│   └── package.json
│
├── Backend/                         # Go + Gin REST API
│   ├── api/index.go                 # Entrypoint serverless (Vercel Go Function)
│   ├── cmd/
│   │   ├── server/main.go           # Entry point server & registrasi route (lokal / Docker)
│   │   └── seed/main.go             # CLI seeder data awal ke PostgreSQL
│   ├── pkg/
│   │   ├── config/                  # Loader konfigurasi environment
│   │   ├── database/                # Koneksi pgxpool ke Neon PostgreSQL
│   │   ├── middleware/              # Clerk JWT verification (RequireAuth & OptionalAuth)
│   │   ├── models/                  # Struct domain & kontrak JSON
│   │   ├── server/                  # Shared Gin router setup
│   │   ├── services/                # Profile sync (Clerk) & AI gateway (FastAPI + Groq)
│   │   └── handlers/                # HTTP handlers (health, posts, comments, folders, bookmarks, profiles, ai)
│   ├── migrations/0000_init.sql     # DDL skema PostgreSQL
│   ├── Dockerfile                   # Multi-stage build Alpine
│   ├── vercel.json                  # Konfigurasi routing Vercel Go Runtime
│   ├── .env.example
│   └── go.mod
│
└── AI Backend/                      # Python + FastAPI
    ├── app/
    │   ├── api/v1/                  # Router comments & media
    │   ├── core/config.py           # Pydantic settings
    │   ├── llm/                     # SpoilerDetector & VisionAnalyzer (Groq)
    │   ├── schemas/                 # Kontrak request/response Pydantic
    │   ├── services/tmdb.py         # Klien asinkron TMDB API v3
    │   └── main.py                  # Aplikasi FastAPI & konfigurasi CORS
    ├── app.py                       # Entry point container (port 7860)
    ├── Dockerfile                   # Image Python 3.11-slim
    ├── .env.example
    └── requirements.txt
```

---

## Panduan Menjalankan Lokal

### Prasyarat
- Node.js 18+ dan npm
- Go 1.22+
- Python 3.11+
- Akun aktif untuk Neon PostgreSQL, Clerk, UploadThing, Groq Cloud, dan TMDB API

### 1. Menjalankan AI Backend (Port `7860`)

```bash
cd "AI Backend"
python -m venv venv

# Windows:
venv\Scripts\activate
# macOS / Linux:
source venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
# Lengkapi GROQ_API_KEY, TMDB_API_KEY, dan TMDB_READ_ACCESS_TOKEN di .env

uvicorn app.main:app --host 127.0.0.1 --port 7860 --reload
```

Swagger UI tersedia di `http://127.0.0.1:7860/docs`.

### 2. Menjalankan Backend (Port `8080`)

Jalankan migrasi SQL [Backend/migrations/0000_init.sql](Backend/migrations/0000_init.sql) pada database Neon PostgreSQL Anda terlebih dahulu jika tabel belum tersedia.

```bash
cd Backend
cp .env.example .env
# Lengkapi DATABASE_URL, CLERK_SECRET_KEY, AI_BACKEND_URL, dan GROQ_API_KEY di .env

go mod tidy
go run ./cmd/server
```

Untuk mengisi data awal (opsional):
```bash
go run ./cmd/seed
```

Verifikasi kesehatan server di `http://localhost:8080/health`.

### 3. Menjalankan Frontend (Port `3000`)

```bash
cd Frontend
npm install
cp .env.example .env.local
# Lengkapi BACKEND_API_URL=http://localhost:8080, Clerk keys, dan UPLOADTHING_TOKEN

npm run dev
```

Aplikasi dapat diakses di `http://localhost:3000`.

---

## Deployment Terpisah

Setiap folder didesain agar dapat dideploy ke layanan hosting berbeda sesuai karakteristik runtime-nya:

| Layanan | Root Directory | Target Hosting | URL Produksi | Environment Variables Wajib |
|---|---|---|---|---|
| **1. Frontend** | `Frontend` | Vercel (proyek `nukev`) | `https://nukev.vercel.app` | `BACKEND_API_URL`, `NEXT_PUBLIC_BACKEND_API_URL`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `UPLOADTHING_TOKEN` |
| **2. Backend** | `Backend` | Vercel Go Runtime (proyek terpisah `nukev-backend`), atau container host via `Dockerfile` (Railway / Render / Fly.io / Cloud Run) | `https://nukev-backend.vercel.app` | `GIN_MODE=release`, `DATABASE_URL`, `CLERK_SECRET_KEY`, `AI_BACKEND_URL`, `GROQ_API_KEY`, `CORS_ORIGINS` (`PORT` untuk mode container) |
| **3. AI Backend** | `AI Backend` | Hugging Face Spaces (`Dockerfile`), atau Railway / Render | `https://asdjbfag-nukev-ai-api.hf.space` | `GROQ_API_KEY`, `TMDB_API_KEY`, `TMDB_READ_ACCESS_TOKEN`, `BACKEND_CORS_ORIGINS` |

Pastikan urutan deployment dimulai dari **AI Backend**, dilanjutkan **Backend** (mengisi `AI_BACKEND_URL` dengan URL publik AI Backend dan menonaktifkan Vercel Deployment Protection / SSO pada proyek API agar request server-to-server tidak tertahan), lalu **Frontend** (mengisi `BACKEND_API_URL` dengan URL publik Backend dan mendaftarkan domain Frontend pada `CORS_ORIGINS` di Backend).
