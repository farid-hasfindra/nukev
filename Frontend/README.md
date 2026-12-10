# Nukev Frontend (Next.js 14)

Frontend aplikasi **Nukev** berbasis Next.js 14 App Router, Tailwind CSS, Clerk Authentication, dan UploadThing. Seluruh operasi data dan AI diarahkan ke **Nukev Go + Gin Backend** melalui `BACKEND_API_URL`.

## Menjalankan Lokal

```bash
npm install
cp .env.example .env.local
# Isi BACKEND_API_URL, Clerk keys, dan UPLOADTHING_TOKEN
npm run dev
```

## Build Produksi

```bash
npm run build
npm run start
```
