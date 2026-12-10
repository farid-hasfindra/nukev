"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { backendFetch } from "@/lib/backend";

export async function ensureProfile() {
  const { userId } = auth();
  if (!userId) return null;

  try {
    await backendFetch("/api/v1/profiles/me", { requireAuth: true });
    return userId;
  } catch (error) {
    console.error("ensureProfile error:", error);
    return null;
  }
}

export async function createPost(data: {
  mediaUrl: string;
  mediaType: "video" | "image";
  duration?: number;
  caption?: string;
  context?: string;
  isMovie?: boolean;
  movieTitle?: string;
  movieSynopsis?: string;
}) {
  await backendFetch("/api/v1/posts", {
    method: "POST",
    requireAuth: true,
    body: {
      ...data,
      isMovie: data.isMovie ?? false,
    },
  });

  revalidatePath("/");
}

export async function analyzeMediaContent(imageBase64: string) {
  try {
    return await backendFetch("/api/v1/ai/analyze-media", {
      method: "POST",
      body: { image_base64: imageBase64 },
    });
  } catch (error) {
    console.error("Analyze Media Error:", error);
    return { success: false, message: "Error connecting to AI service" };
  }
}

export async function createComment(data: {
  postId: number;
  text: string;
  isSpoiler: boolean;
  reason?: string;
  parentId?: number;
}) {
  await backendFetch("/api/v1/comments", {
    method: "POST",
    requireAuth: true,
    body: data,
  });

  revalidatePath("/");
}

export async function validateCommentSpoiler(context: string, text: string) {
  try {
    const data = await backendFetch<{ is_spoiler: boolean; reason: string }>(
      "/api/v1/ai/validate-spoiler",
      {
        method: "POST",
        body: {
          video_context: context,
          comment_text: text,
        },
      }
    );
    return {
      is_spoiler: data.is_spoiler,
      reason: data.reason,
    };
  } catch (error) {
    console.error("AI Validation Error:", error);
    return { is_spoiler: false, reason: "" };
  }
}

export async function toggleLike(postId: number) {
  await backendFetch(`/api/v1/posts/${postId}/like`, {
    method: "POST",
    requireAuth: true,
  });

  revalidatePath("/");
}

export async function toggleCommentLike(commentId: number) {
  await backendFetch(`/api/v1/comments/${commentId}/like`, {
    method: "POST",
    requireAuth: true,
  });

  revalidatePath("/");
}

export async function deleteComment(commentId: number) {
  await backendFetch(`/api/v1/comments/${commentId}`, {
    method: "DELETE",
    requireAuth: true,
  });

  revalidatePath("/");
}

export async function getSpoilerHint(commentText: string, reason: string): Promise<string> {
  try {
    const data = await backendFetch<{ hint: string }>("/api/v1/ai/spoiler-hint", {
      method: "POST",
      body: { commentText, reason },
    });
    return (
      data?.hint ||
      "Komentar ini menyimpan sesuatu yang mungkin akan mengubah cara Anda menikmati ceritanya..."
    );
  } catch (error) {
    console.error("getSpoilerHint Error:", error);
    return "Ada sesuatu yang tersembunyi di sini... sesuatu yang mungkin akan mengejutkan Anda.";
  }
}

export async function getFolders() {
  const { userId } = auth();
  if (!userId) return [];

  try {
    return await backendFetch<any[]>("/api/v1/folders", { requireAuth: true });
  } catch (error) {
    console.error("getFolders Error:", error);
    return [];
  }
}

export async function getBookmarksForPost(postId: number) {
  const { userId } = auth();
  if (!userId) return [];

  try {
    return await backendFetch<any[]>(`/api/v1/bookmarks/post/${postId}`, {
      requireAuth: true,
    });
  } catch (error) {
    console.error("getBookmarksForPost Error:", error);
    return [];
  }
}

export async function createFolder(name: string, parentId?: number | null) {
  const newFolder = await backendFetch("/api/v1/folders", {
    method: "POST",
    requireAuth: true,
    body: {
      name,
      parentId: parentId || null,
    },
  });

  revalidatePath("/");
  revalidatePath("/saved");
  return newFolder;
}

export async function toggleBookmark(postId: number) {
  await backendFetch(`/api/v1/bookmarks/post/${postId}/toggle`, {
    method: "POST",
    requireAuth: true,
  });

  revalidatePath("/");
  revalidatePath("/saved");
}

export async function setFoldersForBookmark(postId: number, folderIds: (number | null)[]) {
  await backendFetch(`/api/v1/bookmarks/post/${postId}/folders`, {
    method: "PUT",
    requireAuth: true,
    body: { folderIds },
  });

  revalidatePath("/");
  revalidatePath("/saved");
}

export async function deleteFolder(folderId: number) {
  await backendFetch(`/api/v1/folders/${folderId}`, {
    method: "DELETE",
    requireAuth: true,
  });

  revalidatePath("/");
  revalidatePath("/saved");
}

export async function updateFolderName(folderId: number, newName: string) {
  await backendFetch(`/api/v1/folders/${folderId}`, {
    method: "PATCH",
    requireAuth: true,
    body: { name: newName },
  });

  revalidatePath("/");
  revalidatePath("/saved");
}

export async function duplicateFolder(folderId: number, includeContent: boolean) {
  const newFolder = await backendFetch(`/api/v1/folders/${folderId}/duplicate`, {
    method: "POST",
    requireAuth: true,
    body: { includeContent },
  });

  revalidatePath("/");
  revalidatePath("/saved");
  return newFolder;
}

export async function checkUsernameAvailability(username: string) {
  const data = await backendFetch<{ available: boolean }>(
    `/api/v1/profiles/check-username?username=${encodeURIComponent(username)}`,
    { requireAuth: true }
  );
  return data.available;
}

export async function updateProfile(data: {
  username?: string;
  fullName?: string;
  bio?: string;
  avatarUrl?: string;
  onboarded?: boolean;
}) {
  await backendFetch("/api/v1/profiles/me", {
    method: "PATCH",
    requireAuth: true,
    body: data,
  });

  revalidatePath("/");
  revalidatePath("/profile");
}

export async function toggleFollow(followingId: string) {
  await backendFetch(`/api/v1/profiles/${encodeURIComponent(followingId)}/follow`, {
    method: "POST",
    requireAuth: true,
  });

  revalidatePath("/");
}

export async function getMe() {
  const { userId } = auth();
  if (!userId) return null;

  try {
    return await backendFetch<any>("/api/v1/profiles/me", { requireAuth: true });
  } catch (error) {
    console.error("getMe Error:", error);
    return null;
  }
}

export async function getProfileByUsername(username: string) {
  try {
    return await backendFetch<any>(
      `/api/v1/profiles/by-username/${encodeURIComponent(username)}`
    );
  } catch {
    return null;
  }
}
