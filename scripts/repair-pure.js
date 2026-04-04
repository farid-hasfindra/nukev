const { neon } = require("@neondatabase/serverless");
const dotenv = require("dotenv");

dotenv.config({ path: ".env.local" });

const sql = neon(process.env.DATABASE_URL);

async function repair() {
  console.log("🛠️ Memulai perbaikan skema database via Node.js murni...");

  try {
    console.log("➡️ Menambah kolom likes_count...");
    await sql(`
      ALTER TABLE posts 
      ADD COLUMN IF NOT EXISTS likes_count INTEGER DEFAULT 0 NOT NULL;
    `);
    console.log("✅ Kolom likes_count siap.");

    console.log("➡️ Membuat tabel likes...");
    await sql(`
      CREATE TABLE IF NOT EXISTS likes (
        id SERIAL PRIMARY KEY,
        user_id TEXT NOT NULL,
        post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
        created_at TIMESTAMP DEFAULT NOW(),
        UNIQUE(user_id, post_id)
      );
    `);
    console.log("✅ Tabel likes siap.");

    console.log("\n🎉 Database berhasil diperbaiki! Silakan refresh browser.");
  } catch (error) {
    console.error("❌ Gagal:", error.message);
  }
}

repair();
