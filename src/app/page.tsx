import { db } from "@/db";
import { desc } from "drizzle-orm";
import { posts } from "@/db/schema";
import ClientFeed from "@/components/ClientFeed";
import { auth } from "@clerk/nextjs/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function Home() {
  const { userId } = auth();

  const data = await db.query.posts.findMany({
    orderBy: [desc(posts.createdAt)],
    with: {
      profile: true,
      comments: true,
      likes: true, // Ambil semua like untuk cek status like di client (untuk feed kecil aman)
    },
  });

  return <ClientFeed initialPosts={data} currentUserId={userId} />;
}
