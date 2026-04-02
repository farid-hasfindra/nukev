import { db } from "@/db";
import ClientFeed from "@/components/ClientFeed";

export const dynamic = "force-dynamic";

export default async function Home() {
  // Ambil data postingan asli dari database Neon
  const posts = await db.query.posts.findMany({
    orderBy: (posts, { desc }) => [desc(posts.createdAt)],
    with: {
      comments: true,
      // Jika Anda nanti menambahkan relasi profile, bisa ditambahkan di sini:
      // profile: true 
    }
  });

  return (
    <ClientFeed initialPosts={posts} />
  );
}
