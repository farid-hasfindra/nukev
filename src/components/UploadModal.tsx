"use client";

import { useState } from "react";
import { X, Upload, Film, Image as ImageIcon, CheckCircle2, AlertCircle } from "lucide-react";
import { UploadDropzone } from "@/utils/uploadthing";
import { createPost } from "@/app/actions";
import { motion, AnimatePresence } from "framer-motion";

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function UploadModal({ isOpen, onClose }: UploadModalProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
          {/* Backdrop with Blur */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            className="relative w-full max-w-2xl glass-dark rounded-3xl overflow-hidden shadow-2xl border border-white/10"
          >
            {/* Header */}
            <div className="px-8 py-6 border-b border-white/5 flex items-center justify-between bg-white/5">
              <div>
                <h2 className="text-2xl font-bold bg-gradient-to-r from-white to-zinc-400 bg-clip-text text-transparent">
                  Unggah Konten
                </h2>
                <p className="text-zinc-500 text-sm mt-1">Bagikan momen terbaikmu dengan dunia</p>
              </div>
              <button
                onClick={onClose}
                className="p-2 hover:bg-white/10 rounded-full transition-colors text-zinc-400 hover:text-white"
              >
                <X size={24} />
              </button>
            </div>

            {/* Content Body */}
            <div className="p-8">
              {error && (
                <motion.div 
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-center gap-3 text-red-400"
                >
                  <AlertCircle size={20} />
                  <p className="text-sm font-medium">{error}</p>
                </motion.div>
              )}

              <div className="space-y-6">
                <UploadDropzone
                  endpoint="mediaPost"
                  onUploadBegin={() => {
                    setIsUploading(true);
                    setError(null);
                  }}
                  onClientUploadComplete={async (res) => {
                    const data = res[0];
                    try {
                      await createPost({
                        mediaUrl: data.url,
                        mediaType: data.url.match(/\.(mp4|webm|ogg)$/i) ? "video" : "image",
                        caption: "", // Bisa ditambah input caption nanti
                        context: ""
                      });
                      setIsUploading(false);
                      onClose();
                    } catch (err) {
                      setError("Gagal menyimpan data ke database.");
                      setIsUploading(false);
                    }
                  }}
                  onUploadError={(error: Error) => {
                    setError(`Error: ${error.message}`);
                    setIsUploading(false);
                  }}
                  onUploadProgress={(p) => setUploadProgress(p)}
                  config={{ mode: "manual" }}
                  appearance={{
                    container: "border-2 border-dashed border-zinc-800 hover:border-indigo-500/50 bg-zinc-900/50 rounded-3xl p-12 transition-all duration-300",
                    label: "text-zinc-400 font-medium text-lg",
                    allowedContent: "text-zinc-500 text-sm mt-2"
                  }}
                />

                {/* Info Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-8">
                  <div className="p-4 bg-white/5 rounded-2xl border border-white/5 flex items-start gap-4">
                    <div className="p-2 bg-indigo-500/10 rounded-xl text-indigo-400">
                      <Film size={20} />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-zinc-200">Aturan Video</p>
                      <p className="text-xs text-zinc-500 mt-1">Maksimal durasi 8 detik. Format MP4/WebM.</p>
                    </div>
                  </div>
                  <div className="p-4 bg-white/5 rounded-2xl border border-white/5 flex items-start gap-4">
                    <div className="p-2 bg-emerald-500/10 rounded-xl text-emerald-400">
                      <ImageIcon size={20} />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-zinc-200">Aturan Gambar</p>
                      <p className="text-xs text-zinc-500 mt-1">High resolution. Format JPG/PNG/WebP.</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Loading Overlay */}
            {isUploading && (
              <div className="absolute inset-0 bg-black/60 backdrop-blur-md flex flex-col items-center justify-center z-50">
                <div className="w-20 h-20 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin mb-6" />
                <p className="text-xl font-bold text-white">Sedang Mengunggah...</p>
                <p className="text-zinc-400 mt-2">{uploadProgress}% Selesai</p>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
