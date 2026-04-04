import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "../src/db/schema";
import * as dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

const sql = neon(process.env.DATABASE_URL!);
const db = drizzle(sql, { schema });

async function clear() {
  console.log("🧹 Membersihkan semua data dari database...\n");

  const deletedComments = await db.delete(schema.comments);
  console.log("   ✓ Semua komentar dihapus.");

  const deletedPosts = await db.delete(schema.posts);
  console.log("   ✓ Semua postingan dihapus.");

  const deletedProfiles = await db.delete(schema.profiles);
  console.log("   ✓ Semua profil user dihapus.");

  console.log("\n✅ Database sekarang bersih dan siap digunakan!");
  console.log("   Silakan daftar akun dan upload konten sendiri dari aplikasi.\n");
  process.exit(0);
}

clear().catch((err) => {
  console.error("❌ Gagal membersihkan database:", err);
  process.exit(1);
});
