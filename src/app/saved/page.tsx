import { db } from "@/db";
import { auth } from "@clerk/nextjs/server";
import { eq, and, isNull } from "drizzle-orm";
import { bookmarks, folders, posts, profiles } from "@/db/schema";
import { redirect } from "next/navigation";
import SavedCollectionClient from "@/components/SavedCollectionClient";

export const dynamic = "force-dynamic";

export default async function SavedPage() {
  const { userId } = auth();
  
  let userFolders: any[] = [];
  let userBookmarks: any[] = [];

  if (userId) {
    // Ambil semua folder milik user
    userFolders = await db.query.folders.findMany({
      where: eq(folders.userId, userId),
      orderBy: (f, { asc }) => [asc(f.createdAt)],
    });

    // Ambil semua bookmark milik user beserta data post-nya
    userBookmarks = await db.query.bookmarks.findMany({
      where: eq(bookmarks.userId, userId),
      with: {
        post: {
          with: {
            profile: true,
            likes: true,
            comments: true,
          }
        },
        folder: true,
      },
      orderBy: (b, { desc }) => [desc(b.createdAt)],
    });
  }

  return (
    <SavedCollectionClient
      userId={userId ?? ""}
      folders={userFolders}
      bookmarks={userBookmarks}
    />
  );
}
