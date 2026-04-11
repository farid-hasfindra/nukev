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
      profile: {
        with: {
          followers: true,
        }
      },
      comments: {
        with: {
          likes: true,
          profile: true
        }
      },
      likes: true,
      bookmarks: true,
    },
  });

  let userFolders: any[] = [];
  if (userId) {
    userFolders = await db.query.folders.findMany({
      where: (f, { eq }) => eq(f.userId, userId),
      orderBy: (f, { asc }) => [asc(f.createdAt)],
    });
  }

  return <ClientFeed initialPosts={data} currentUserId={userId} initialFolders={userFolders} />;
}
