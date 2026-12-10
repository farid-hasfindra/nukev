import { createUploadthing, type FileRouter } from "uploadthing/next";

const f = createUploadthing();

export const ourFileRouter = {
  mediaPost: f({
    image: { maxFileSize: "4MB", maxFileCount: 1 },
    video: { maxFileSize: "16MB", maxFileCount: 1 },
  })
    .middleware(async () => {
      // Auth guard sudah ditangani di frontend
      return { uploadedAt: new Date().toISOString() };
    })
    .onUploadComplete(async ({ file }) => {
      // Di v7, URL bisa ada di file.ufsUrl atau file.url
      const url = (file as any).ufsUrl ?? file.url;
      console.log("[Uploadthing v7] ✅ Upload selesai:", url);
      return { url };
    }),
} satisfies FileRouter;

export type OurFileRouter = typeof ourFileRouter;
