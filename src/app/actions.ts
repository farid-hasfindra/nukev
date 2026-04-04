"use server";

import { db } from "@/db";
import { comments, likes, posts, profiles } from "@/db/schema";
import { auth, currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";

export async function ensureProfile() {
  const { userId } = auth();
  const user = await currentUser();

  if (!userId || !user) return null;

  // Cek apakah profil sudah ada
  const existingProfile = await db.query.profiles.findFirst({
    where: eq(profiles.id, userId),
  });

  if (!existingProfile) {
    await db.insert(profiles).values({
      id: userId,
      username: user.username || `user_${userId.slice(-5)}`,
      fullName: `${user.firstName || ""} ${user.lastName || ""}`.trim(),
      avatarUrl: user.imageUrl,
    });
  }

  return userId;
}

export async function createPost(data: {
  mediaUrl: string;
  mediaType: "video" | "image";
  duration?: number;
  caption?: string;
  context?: string;
}) {
  const userId = await ensureProfile();
  if (!userId) throw new Error("Unauthorized");

  await db.insert(posts).values({
    userId,
    ...data,
  });

  revalidatePath("/");
}

export async function createComment(data: {
  postId: number;
  text: string;
  isSpoiler: boolean;
  reason?: string;
}) {
  const userId = await ensureProfile();
  if (!userId) throw new Error("Unauthorized");

  await db.insert(comments).values({
    userId,
    ...data,
  });

  revalidatePath("/");
}

export async function validateCommentSpoiler(context: string, text: string) {
  try {
    const response = await fetch(`${process.env.AI_BACKEND_URL}/api/comments/validate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ context, text }),
    });

    if (!response.ok) throw new Error("Gagal mengambil data dari AI Backend");

    const data = await response.json();
    return {
      is_spoiler: data.is_spoiler,
      reason: data.reason
    };
  } catch (error) {
    console.error("AI Validation Error:", error);
    // Fallback jika API backend mati: dianggap bukan spoiler agar tidak mengganggu user experience berlebihan
    return { is_spoiler: false, reason: "" };
  }
}

export async function toggleLike(postId: number) {
  const userId = await ensureProfile();
  if (!userId) throw new Error("Unauthorized");

  // Cek apakah sudah di-like
  const existingLike = await db.query.likes.findFirst({
    where: and(eq(likes.postId, postId), eq(likes.userId, userId)),
  });

  if (existingLike) {
    // Unlike: hapus baris di likes dan kurangi counter di posts
    await db.transaction(async (tx) => {
      await tx.delete(likes).where(
        and(eq(likes.postId, postId), eq(likes.userId, userId))
      );
      await tx.update(posts)
        .set({ likesCount: sql`${posts.likesCount} - 1` })
        .where(eq(posts.id, postId));
    });
  } else {
    // Like: tambah baris di likes dan tambah counter di posts
    await db.transaction(async (tx) => {
      await tx.insert(likes).values({ postId, userId });
      await tx.update(posts)
        .set({ likesCount: sql`${posts.likesCount} + 1` })
        .where(eq(posts.id, postId));
    });
  }

  revalidatePath("/");
}
