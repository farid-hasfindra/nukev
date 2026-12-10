import ClientFeed from "@/components/ClientFeed";
import { backendFetch } from "@/lib/backend";
import { auth } from "@clerk/nextjs/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function Home() {
  const { userId } = auth();

  let data: any[] = [];
  let userFolders: any[] = [];

  try {
    data = await backendFetch<any[]>("/api/v1/posts");
  } catch (err) {
    console.error("Failed to fetch feed from Go Backend:", err);
  }

  if (userId) {
    try {
      userFolders = await backendFetch<any[]>("/api/v1/folders", {
        requireAuth: true,
      });
    } catch (err) {
      console.error("Failed to fetch folders from Go Backend:", err);
    }
  }

  return (
    <ClientFeed
      initialPosts={data}
      currentUserId={userId}
      initialFolders={userFolders}
    />
  );
}
