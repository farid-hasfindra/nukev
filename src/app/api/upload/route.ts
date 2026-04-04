import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import { join } from "path";
import { existsSync } from "fs";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "Tidak ada file yang dikirim." }, { status: 400 });
    }

    // Validasi tipe file
    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm"];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json({ error: "Tipe file tidak didukung." }, { status: 400 });
    }

    // Validasi ukuran file
    const isVideo = file.type.startsWith("video/");
    const maxSize = isVideo ? 16 * 1024 * 1024 : 4 * 1024 * 1024;
    if (file.size > maxSize) {
      return NextResponse.json({ error: `File terlalu besar. Maks ${isVideo ? "16MB" : "4MB"}.` }, { status: 400 });
    }

    // Buat direktori uploads jika belum ada
    const uploadDir = join(process.cwd(), "public", "uploads");
    if (!existsSync(uploadDir)) {
      await mkdir(uploadDir, { recursive: true });
    }

    // Generate nama file unik
    const ext = file.name.split(".").pop() ?? (isVideo ? "mp4" : "jpg");
    const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const filePath = join(uploadDir, uniqueName);

    // Simpan file
    const bytes = await file.arrayBuffer();
    await writeFile(filePath, Buffer.from(bytes));

    // Return URL publik
    const fileUrl = `/uploads/${uniqueName}`;
    return NextResponse.json({ url: fileUrl, type: isVideo ? "video" : "image" });

  } catch (err) {
    console.error("[Upload API]", err);
    return NextResponse.json({ error: "Terjadi kesalahan saat mengupload." }, { status: 500 });
  }
}
