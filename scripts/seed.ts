import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "../src/db/schema";
import * as dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

const sql = neon(process.env.DATABASE_URL!);
const db = drizzle(sql, { schema });

async function seed() {
  console.log("🌱 Memulai proses seeding database Nukev...\n");

  // ─── 1. BERSIHKAN DATA LAMA ───────────────────────────────────────────
  console.log("🧹 Membersihkan data lama...");
  await db.delete(schema.comments);
  await db.delete(schema.posts);
  await db.delete(schema.profiles);
  console.log("   ✓ Data lama berhasil dihapus.\n");

  // ─── 2. INSERT PROFILES ──────────────────────────────────────────────
  console.log("👤 Memasukkan data user...");
  await db.insert(schema.profiles).values([
    {
      id: "seed_user_alex",
      username: "alex_studio",
      fullName: "Alex Pratama",
      avatarUrl: "https://api.dicebear.com/8.x/avataaars/svg?seed=alex",
      bio: "📸 Fotografer & Travel Enthusiast | Keliling dunia satu jepretan",
    },
    {
      id: "seed_user_movie",
      username: "movie_geek99",
      fullName: "Sinta Novia",
      avatarUrl: "https://api.dicebear.com/8.x/avataaars/svg?seed=sinta",
      bio: "🎬 Pecinta film sejati | Review jujur tanpa basa-basi",
    },
    {
      id: "seed_user_chef",
      username: "chef_hendra",
      fullName: "Hendra Wijaya",
      avatarUrl: "https://api.dicebear.com/8.x/avataaars/svg?seed=hendra",
      bio: "👨‍🍳 Chef rumahan | Masak enak itu mudah!",
    },
    {
      id: "seed_user_tech",
      username: "tech_ridwan",
      fullName: "Ridwan Fauzi",
      avatarUrl: "https://api.dicebear.com/8.x/avataaars/svg?seed=ridwan",
      bio: "💻 Software Engineer | Tools, AI, dan segala hal tech",
    },
    {
      id: "seed_user_fitness",
      username: "fitness_sari",
      fullName: "Sari Rahayu",
      avatarUrl: "https://api.dicebear.com/8.x/avataaars/svg?seed=sari",
      bio: "🏃‍♀️ Personal Trainer | Sehat itu gaya hidup, bukan beban",
    },
  ]);
  console.log("   ✓ 5 akun user berhasil dibuat.\n");

  // ─── 3. INSERT POSTS ─────────────────────────────────────────────────
  console.log("📸 Memasukkan data postingan...");
  const insertedPosts = await db
    .insert(schema.posts)
    .values([
      // --- Alex Studio (Fotografi & Travel) ---
      {
        userId: "seed_user_alex",
        mediaUrl: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800&auto=format&fit=crop&q=80",
        mediaType: "image",
        caption: "Golden hour di puncak Rinjani 🌅 Worth every step of the climb. Pemandangan yang tidak akan pernah kulupakan seumur hidup.",
        context: "Travel Indonesia Rinjani Lombok Sunset Mountain",
      },
      {
        userId: "seed_user_alex",
        mediaUrl: "https://images.unsplash.com/photo-1537953773345-d172ccf13cf1?w=800&auto=format&fit=crop&q=80",
        mediaType: "image",
        caption: "Bali streets at dawn 🌺 Saat kota belum terbangun, kamera sudah berbicara. #BaliBelieving",
        context: "Travel Bali Indonesia Street Photography",
      },

      // --- Movie Geek (Review Film) ---
      {
        userId: "seed_user_movie",
        mediaUrl: "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=800&auto=format&fit=crop&q=80",
        mediaType: "image",
        caption: "Top 5 film yang WAJIB ditonton sebelum 2025 berakhir 🍿 Siapkan popcorn dan kopi, kita bahas satu persatu di kolom komentar!",
        context: "Movie Review Film Rekomendasi Cinema 2024",
      },
      {
        userId: "seed_user_movie",
        mediaUrl: "https://images.unsplash.com/photo-1460881680858-30d872d5b530?w=800&auto=format&fit=crop&q=80",
        mediaType: "image",
        caption: "Endgame vs Infinity War — mana yang lebih epik menurut kalian? 🔥 ⬇️ Drop pendapat kalian di kolom komentar! (HATI-HATI SPOILER ya...)",
        context: "Marvel Avengers Endgame Infinity War MCU Superhero",
      },

      // --- Chef Hendra (Kuliner) ---
      {
        userId: "seed_user_chef",
        mediaUrl: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=800&auto=format&fit=crop&q=80",
        mediaType: "image",
        caption: "Rendang 6 jam akhirnya jadi! 🔥 Hasilnya... Chef mencium jari. Resep lengkap di bio. #MasakDiBumbu",
        context: "Resep Masakan Indonesia Rendang Kuliner Food",
      },
      {
        userId: "seed_user_chef",
        mediaUrl: "https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=800&auto=format&fit=crop&q=80",
        mediaType: "image",
        caption: "Pancake matcha premium dengan fresh berries 🍓 Sarapan mewah yang ternyata mudah dibuat di rumah. Coba dulu, komentar nanti!",
        context: "Breakfast Pancake Matcha Recipe Food Photography",
      },

      // --- Tech Ridwan (Teknologi) ---
      {
        userId: "seed_user_tech",
        mediaUrl: "https://images.unsplash.com/photo-1555949963-aa79dcee981c?w=800&auto=format&fit=crop&q=80",
        mediaType: "image",
        caption: "Setup kerja 2024 yang bikin produktivitas naik 3x lipat 🖥️ Detail gear list di kolom komentar. Yang relate, like dulu! #TechSetup",
        context: "Tech Setup Programming Developer Workspace Productivity",
      },
      {
        userId: "seed_user_tech",
        mediaUrl: "https://images.unsplash.com/photo-1677442135703-1787eea5ce01?w=800&auto=format&fit=crop&q=80",
        mediaType: "image",
        caption: "5 tools AI yang mengubah cara saya kerja sebagai developer 🤖 Spoiler: ChatGPT bukan yang pertama di list ini. #AITools",
        context: "AI Tools Developer Productivity Software Engineering Technology",
      },

      // --- Fitness Sari (Olahraga) ---
      {
        userId: "seed_user_fitness",
        mediaUrl: "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=800&auto=format&fit=crop&q=80",
        mediaType: "image",
        caption: "Morning run 5km selesai! ☀️ Mulai hari dengan bergerak. Siapa yang tadi pagi olahraga juga? Drop di komentar! #FitnessCommunity",
        context: "Fitness Running Exercise Morning Workout Health Lifestyle",
      },
      {
        userId: "seed_user_fitness",
        mediaUrl: "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=800&auto=format&fit=crop&q=80",
        mediaType: "image",
        caption: "3 gerakan efektif untuk core yang kuat tanpa gym peralatan 💪 Cukup dengan bodyweight di rumah, hasilnya MAX. Simpan video ini ya!",
        context: "Fitness Core Workout Bodyweight Exercise Home Gym",
      },
    ])
    .returning();
  console.log(`   ✓ ${insertedPosts.length} postingan berhasil dibuat.\n`);

  // ─── 4. INSERT COMMENTS ──────────────────────────────────────────────
  console.log("💬 Memasukkan data komentar...");
  await db.insert(schema.comments).values([
    // Komentar di postingan travel Alex
    { postId: insertedPosts[0].id, userId: "seed_user_movie", text: "AMAZING VIEW! Rinjani masuk bucket list aku nihh 🔥", isSpoiler: false },
    { postId: insertedPosts[0].id, userId: "seed_user_fitness", text: "Naik gunung juga olahraga loh! Kapan kita hiking bareng? 😄", isSpoiler: false },
    { postId: insertedPosts[1].id, userId: "seed_user_chef", text: "Foto ini bikin pengen balik ke Bali lagi 😍 Kapan trip bareng kak?", isSpoiler: false },

    // Komentar di postingan film (ada spoiler!)
    { postId: insertedPosts[2].id, userId: "seed_user_alex", text: "Setuju banget! Oppenheimer dan Dune 2 paling kerasa di sinema 🎬", isSpoiler: false },
    { postId: insertedPosts[3].id, userId: "seed_user_tech", text: "Ternyata di Endgame, Tony Stark meninggal setelah berhasil mengalahkan Thanos menggunakan Infinity Gauntlet! Scene tersebut sangat mengharukan.", isSpoiler: true, reason: "Mengandung spoiler besar tentang kematian karakter utama di Avengers: Endgame" },
    { postId: insertedPosts[3].id, userId: "seed_user_fitness", text: "Infinity War lebih emosional sih menurutku, ending-nya devastating 💔", isSpoiler: false },

    // Komentar di postingan kuliner
    { postId: insertedPosts[4].id, userId: "seed_user_alex", text: "Rendangnya kelihatan juicy banget! Share resepnya dong Kak Hendra 🙏", isSpoiler: false },
    { postId: insertedPosts[4].id, userId: "seed_user_movie", text: "6 jam masak... dedikasi yang luar biasa! Hasilnya pasti worth it 👏", isSpoiler: false },
    { postId: insertedPosts[5].id, userId: "seed_user_fitness", text: "Pancake matcha = sehat + enak? Boleh nih buat cheat meal setelah workout! 🍃", isSpoiler: false },

    // Komentar di postingan tech
    { postId: insertedPosts[6].id, userId: "seed_user_chef", text: "Setup-nya keren! Monitor ultrawide itu yang mana brand-nya? Tertarik beli 🖥️", isSpoiler: false },
    { postId: insertedPosts[7].id, userId: "seed_user_alex", text: "Cobain Midjourney buat photography reference, gamechangerr! Sudah coba belum?", isSpoiler: false },

    // Komentar di postingan fitness
    { postId: insertedPosts[8].id, userId: "seed_user_tech", text: "Aku juga tadi pagi lari 3km! Morning run itu mood booster terbaik 🏃", isSpoiler: false },
    { postId: insertedPosts[8].id, userId: "seed_user_movie", text: "Weekend run bareng yuk! Aku mau mulai lagi nih, udah lama males gerak 😅", isSpoiler: false },
    { postId: insertedPosts[9].id, userId: "seed_user_chef", text: "Langsung dipraktikkan nih gerakannya! Cocok banget sambil nunggu masakan matang 😂", isSpoiler: false },
    { postId: insertedPosts[9].id, userId: "seed_user_alex", text: "Ini gerakan plank variation-nya? Susah apa gampang buat pemula? Mau coba soalnya.", isSpoiler: false },
  ]);
  console.log("   ✓ 15 komentar berhasil dibuat.\n");

  console.log("🎉 SEEDING SELESAI!");
  console.log("   📊 Ringkasan:");
  console.log("   - 5 user profiles");
  console.log("   - 10 postingan (gambar dari Unsplash)");
  console.log("   - 15 komentar (1 di antaranya spoiler terdeteksi)");
  console.log("\n   Sekarang jalankan: npm run dev");
  process.exit(0);
}

seed().catch((err) => {
  console.error("❌ Seeding gagal:", err);
  process.exit(1);
});
