import { auth } from "@clerk/nextjs/server";
import SavedCollectionClient from "@/components/SavedCollectionClient";
import { backendFetch } from "@/lib/backend";

export const dynamic = "force-dynamic";

export default async function SavedPage() {
  const { userId } = auth();

  let userFolders: any[] = [];
  let userBookmarks: any[] = [];

  if (userId) {
    try {
      const [foldersRes, bookmarksRes] = await Promise.all([
        backendFetch<any[]>("/api/v1/folders", { requireAuth: true }),
        backendFetch<any[]>("/api/v1/bookmarks", { requireAuth: true }),
      ]);
      userFolders = foldersRes;
      userBookmarks = bookmarksRes;
    } catch (err) {
      console.error("Failed to fetch saved collection from Go Backend:", err);
    }
  }

  return (
    <SavedCollectionClient
      userId={userId ?? ""}
      folders={userFolders}
      bookmarks={userBookmarks}
    />
  );
}
