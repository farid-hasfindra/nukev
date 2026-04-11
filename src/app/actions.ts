"use server";

import { db } from "@/db";
import { comments, likes, commentLikes, posts, profiles, folders, bookmarks, follows } from "@/db/schema";
import { auth, currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import Groq from "groq-sdk";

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
  isMovie?: boolean;
  movieTitle?: string;
  movieSynopsis?: string;
}) {
  const userId = await ensureProfile();
  if (!userId) throw new Error("Unauthorized");

  await db.insert(posts).values({
    userId,
    ...data,
    isMovie: data.isMovie ?? false,
  });

  revalidatePath("/");
}

export async function analyzeMediaContent(imageBase64: string) {
  try {
    const response = await fetch(`${process.env.AI_BACKEND_URL}/api/v1/media/analyze`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ 
        image_base64: imageBase64 
      }),
    });

    if (!response.ok) throw new Error("Gagal menganalisis media");
    
    return await response.json();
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
    const response = await fetch(`${process.env.AI_BACKEND_URL}/api/v1/comments/validate-spoiler`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ 
        video_context: context, 
        comment_text: text 
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI Backend returned an error:", response.status, errorText);
      throw new Error(`Gagal mengambil data dari AI Backend (Status ${response.status})`);
    }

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
    await db.delete(likes).where(
      and(eq(likes.postId, postId), eq(likes.userId, userId))
    );
    await db.update(posts)
      .set({ likesCount: sql`${posts.likesCount} - 1` })
      .where(eq(posts.id, postId));
  } else {
    // Like: tambah baris di likes dan tambah counter di posts
    await db.insert(likes).values({ postId, userId });
    await db.update(posts)
      .set({ likesCount: sql`${posts.likesCount} + 1` })
      .where(eq(posts.id, postId));
  }

  revalidatePath("/");
}

export async function toggleCommentLike(commentId: number) {
  const userId = await ensureProfile();
  if (!userId) throw new Error("Unauthorized");

  const existingLike = await db.query.commentLikes.findFirst({
    where: and(eq(commentLikes.commentId, commentId), eq(commentLikes.userId, userId)),
  });

  if (existingLike) {
    await db.delete(commentLikes).where(
      and(eq(commentLikes.commentId, commentId), eq(commentLikes.userId, userId))
    );
    await db.update(comments)
      .set({ likesCount: sql`${comments.likesCount} - 1` })
      .where(eq(comments.id, commentId));
  } else {
    await db.insert(commentLikes).values({ commentId, userId });
    await db.update(comments)
      .set({ likesCount: sql`${comments.likesCount} + 1` })
      .where(eq(comments.id, commentId));
  }

  revalidatePath("/");
}

export async function deleteComment(commentId: number) {
  const userId = await ensureProfile();
  if (!userId) throw new Error("Unauthorized");

  // Hanya boleh menghapus komentar milik sendiri
  const comment = await db.query.comments.findFirst({
    where: and(eq(comments.id, commentId), eq(comments.userId, userId)),
  });

  if (!comment) throw new Error("Komentar tidak ditemukan atau bukan milik Anda");

  // Hapus likes komentar ini terlebih dahulu (FK constraint)
  await db.delete(commentLikes).where(eq(commentLikes.commentId, commentId));
  // Hapus balasan (replies) dari komentar ini juga
  await db.delete(comments).where(eq(comments.parentId, commentId));
  // Hapus komentar itu sendiri
  await db.delete(comments).where(eq(comments.id, commentId));

  revalidatePath("/");
}

export async function getSpoilerHint(commentText: string, reason: string): Promise<string> {
  try {
    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

    const completion = await groq.chat.completions.create({
      model: "llama-3.1-8b-instant",
      messages: [
        {
          role: "system",
          content: `Kamu adalah asisten yang ahli dalam memberi petunjuk samar tentang isi sebuah komentar spoiler film/serial.
Tugasmu: Jelaskan isi komentar berikut ini secara SANGAT SAMARAN — jangan sebutkan nama karakter, nama tempat, atau kejadian spesifik secara langsung.
Gunakan kiasan, metafora, atau deskripsi emosional untuk memberi gambaran umum tanpa membocorkan detail.
Jawab dalam 1-2 kalimat singkat bahasa Indonesia yang mengalir natural.
Jangan gunakan kata-kata seperti "spoiler", "komentar", atau "film" secara eksplisit.`,
        },
        {
          role: "user",
          content: `Komentar: "${commentText}"\nAlasan terdeteksi spoiler: ${reason || "Mengandung informasi sensitif"}\n\nBerikan petunjuk samaran:`
        }
      ],
      temperature: 0.8,
      max_tokens: 100,
    });

    return completion.choices[0]?.message?.content?.trim() || "Komentar ini menyimpan sesuatu yang mungkin akan mengubah cara Anda menikmati ceritanya...";
  } catch (error) {
    console.error("Groq getSpoilerHint Error:", error);
    return "Ada sesuatu yang tersembunyi di sini... sesuatu yang mungkin akan mengejutkan Anda.";
  }
}

export async function getFolders() {
  const userId = await ensureProfile();
  if (!userId) return [];
  return await db.query.folders.findMany({
    where: eq(folders.userId, userId),
    orderBy: (folders, { asc }) => [asc(folders.createdAt)],
  });
}

export async function getBookmarksForPost(postId: number) {
  const userId = await ensureProfile();
  if (!userId) return [];
  return await db.query.bookmarks.findMany({
    where: and(eq(bookmarks.postId, postId), eq(bookmarks.userId, userId)),
  });
}

export async function createFolder(name: string, parentId?: number | null) {
  const userId = await ensureProfile();
  if (!userId) throw new Error("Unauthorized");
  
  const [newFolder] = await db.insert(folders).values({
    userId,
    name,
    parentId: parentId || null
  }).returning();
  
  revalidatePath("/");
  return newFolder;
}

export async function toggleBookmark(postId: number) {
  const userId = await ensureProfile();
  if (!userId) throw new Error("Unauthorized");

  const existingMarks = await db.query.bookmarks.findMany({
    where: and(eq(bookmarks.postId, postId), eq(bookmarks.userId, userId)),
  });

  if (existingMarks.length > 0) {
    // Unsave dari semua lokasi
    await db.delete(bookmarks).where(
      and(eq(bookmarks.postId, postId), eq(bookmarks.userId, userId))
    );
  } else {
    // Default save ke "Tonton Nanti" (folderId null)
    await db.insert(bookmarks).values({
      userId,
      postId,
      folderId: null
    });
  }
  revalidatePath("/");
}

export async function setFoldersForBookmark(postId: number, folderIds: (number | null)[]) {
  const userId = await ensureProfile();
  if (!userId) throw new Error("Unauthorized");

  await db.delete(bookmarks).where(
    and(eq(bookmarks.postId, postId), eq(bookmarks.userId, userId))
  );

  if (folderIds.length > 0) {
    const values = folderIds.map((fId) => ({
      userId,
      postId,
      folderId: fId
    }));
    await db.insert(bookmarks).values(values);
  }
  
  revalidatePath("/");
}

export async function deleteFolder(folderId: number) {
  const userId = await ensureProfile();
  if (!userId) throw new Error("Unauthorized");

  // Hapus semua bookmark yang ada di folder ini
  await db.delete(bookmarks).where(and(eq(bookmarks.folderId, folderId), eq(bookmarks.userId, userId)));
  
  // Hapus folder itu sendiri
  // Catatan: Jika ada sub-folder, ini mungkin gagal jika ada foreign key constraint tanpa cascade.
  // Untuk Nukev, kita asumsikan struktur sederhana atau cascade sudah aktif.
  await db.delete(folders).where(and(eq(folders.id, folderId), eq(folders.userId, userId)));

  revalidatePath("/");
}

export async function updateFolderName(folderId: number, newName: string) {
  const userId = await ensureProfile();
  if (!userId) throw new Error("Unauthorized");

  await db.update(folders)
    .set({ name: newName })
    .where(and(eq(folders.id, folderId), eq(folders.userId, userId)));

  revalidatePath("/");
}

export async function duplicateFolder(folderId: number, includeContent: boolean) {
  const userId = await ensureProfile();
  if (!userId) throw new Error("Unauthorized");

  // 1. Ambil folder asli
  const source = await db.query.folders.findFirst({
    where: and(eq(folders.id, folderId), eq(folders.userId, userId))
  });
  if (!source) throw new Error("Folder not found");

  // 2. Buat folder baru
  const [newFolder] = await db.insert(folders).values({
    userId,
    name: source.name + " (Copy)",
    parentId: source.parentId
  }).returning();

  // 3. Jika includeContent, copy semua bookmark-nya
  if (includeContent) {
    const sourceMarks = await db.query.bookmarks.findMany({
      where: and(eq(bookmarks.folderId, folderId), eq(bookmarks.userId, userId))
    });

    if (sourceMarks.length > 0) {
      await db.insert(bookmarks).values(
        sourceMarks.map(m => ({
          userId,
          postId: m.postId,
          folderId: newFolder.id
        }))
      );
    }
  }

  revalidatePath("/");
  return newFolder;
}

export async function checkUsernameAvailability(username: string) {
  const { userId } = auth();
  if (!userId) throw new Error("Unauthorized");

  const existing = await db.query.profiles.findFirst({
    where: eq(profiles.username, username),
  });

  // Jika tidak ada yang pakai, atau yang pakai adalah diri sendiri, maka available
  if (!existing || existing.id === userId) return true;
  return false;
}

export async function updateProfile(data: {
  username?: string;
  fullName?: string;
  bio?: string;
  avatarUrl?: string;
  onboarded?: boolean;
}) {
  const userId = await ensureProfile();
  if (!userId) throw new Error("Unauthorized");

  // Jika ganti username, cek lagi keunikan di server
  if (data.username) {
    const isAvailable = await checkUsernameAvailability(data.username);
    if (!isAvailable) throw new Error("Username sudah digunakan orang lain");
  }

  await db.update(profiles)
    .set({ 
      ...data,
      updatedAt: new Date(),
    })
    .where(eq(profiles.id, userId));

  revalidatePath("/");
  revalidatePath("/profile");
}

export async function toggleFollow(followingId: string) {
  const followerId = await ensureProfile();
  if (!followerId) throw new Error("Unauthorized");
  if (followerId === followingId) throw new Error("Tidak bisa mengikuti diri sendiri");

  const existing = await db.query.follows.findFirst({
    where: and(eq(follows.followerId, followerId), eq(follows.followingId, followingId)),
  });

  if (existing) {
    await db.delete(follows).where(
      and(eq(follows.followerId, followerId), eq(follows.followingId, followingId))
    );
  } else {
    await db.insert(follows).values({
      followerId,
      followingId,
    });
  }

  revalidatePath("/");
}

export async function getMe() {
  const { userId } = auth();
  if (!userId) return null;

  return await db.query.profiles.findFirst({
    where: eq(profiles.id, userId),
    with: {
      followers: true,
      following: true,
    }
  });
}

export async function getProfileByUsername(username: string) {
  return await db.query.profiles.findFirst({
    where: eq(profiles.username, username),
    with: {
      posts: true,
      followers: true,
      following: true,
    }
  });
}
