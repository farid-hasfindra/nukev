"use client";

import { useState, useRef, useCallback } from "react";
import { X, Film, ImageIcon, CheckCircle2, AlertCircle, Sparkles, Upload, FilePlus2 } from "lucide-react";
import { useUploadThing } from "@/utils/uploadthing";
import { createPost } from "@/app/actions";
import { motion, AnimatePresence } from "framer-motion";

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type Step = "pick" | "details" | "uploading" | "success";

export default function UploadModal({ isOpen, onClose }: UploadModalProps) {
  const [step, setStep] = useState<Step>("pick");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [fileType, setFileType] = useState<"video" | "image">("image");
  const [caption, setCaption] = useState("");
  const [context, setContext] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { startUpload } = useUploadThing("mediaPost", {
    onUploadProgress: (p) => setUploadProgress(p),
    onClientUploadComplete: async (res) => {
      const file = res?.[0];
      if (!file) return;
      // v7 menggunakan ufsUrl, v6 menggunakan url
      const mediaUrl = (file as any).ufsUrl ?? file.url;
      try {
        await createPost({ mediaUrl, mediaType: fileType, caption, context });
        setUploadProgress(100);
        setStep("success");
        setTimeout(() => handleClose(), 2200);
      } catch {
        setError("Upload berhasil tapi gagal simpan ke database.");
        setStep("details");
      }
    },
    onUploadError: (err) => {
      setError(`Upload gagal: ${err.message}`);
      setStep("details");
    },
  });

  const handleClose = () => {
    setStep("pick"); setSelectedFile(null); setPreviewUrl("");
    setCaption(""); setContext(""); setError(null); setUploadProgress(0);
    onClose();
  };

  const processFile = (file: File) => {
    const isVideo = file.type.startsWith("video/");
    const isImage = file.type.startsWith("image/");
    if (!isVideo && !isImage) { setError("Format tidak didukung."); return; }
    const maxSize = isVideo ? 16 * 1024 * 1024 : 4 * 1024 * 1024;
    if (file.size > maxSize) { setError(`Maks ${isVideo ? "16MB" : "4MB"}.`); return; }
    setError(null);
    setSelectedFile(file);
    setFileType(isVideo ? "video" : "image");
    setPreviewUrl(URL.createObjectURL(file));
    setStep("details");
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
    e.target.value = "";
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  }, []);

  const handlePublish = async () => {
    if (!selectedFile) return;
    setError(null);
    setStep("uploading");
    setUploadProgress(0);
    await startUpload([selectedFile]);
  };

  if (!isOpen) return null;

  const stepIndex = step === "pick" ? 0 : step === "details" ? 1 : step === "uploading" ? 2 : 3;
  const stepLabels = ["Pilih File", "Detail", "Upload", "Selesai"];

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={step !== "uploading" ? handleClose : undefined}
            className="absolute inset-0 bg-black/80 backdrop-blur-md" />

          <motion.div
            initial={{ scale: 0.93, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.93, opacity: 0, y: 20 }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
            className="relative w-full max-w-[740px] mx-4 bg-[#1c1c1c] rounded-3xl overflow-hidden border border-white/8 shadow-[0_40px_100px_rgba(0,0,0,0.7)]"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-7 py-5 border-b border-white/6">
              <div>
                <h2 className="text-xl font-bold text-white">
                  {step === "pick" && "Unggah Konten"}
                  {step === "details" && "Detail Konten"}
                  {step === "uploading" && "Mengunggah ke Cloud..."}
                  {step === "success" && "Berhasil! 🎉"}
                </h2>
                <p className="text-white/40 text-xs mt-0.5">
                  {step === "pick" && "Pilih atau seret file ke area di bawah"}
                  {step === "details" && "Isi keterangan lalu publikasikan"}
                  {step === "uploading" && `${uploadProgress}% tersimpan ke Uploadthing Cloud...`}
                  {step === "success" && "Kontenmu sudah tampil di feed Nukev!"}
                </p>
              </div>
              {step !== "uploading" && (
                <button onClick={handleClose} className="p-2 rounded-full hover:bg-white/10 text-white/40 hover:text-white transition-all">
                  <X size={20} />
                </button>
              )}
            </div>

            {/* Step Indicator */}
            <div className="flex items-center gap-1 px-7 py-3 bg-white/2 border-b border-white/5">
              {stepLabels.map((label, i) => (
                <div key={label} className="flex items-center">
                  <div className={`flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full transition-all
                    ${i === stepIndex ? "text-white bg-[#FACC15]/20 border border-[#FACC15]/40" : i < stepIndex ? "text-[#FACC15]" : "text-white/20"}`}>
                    <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0
                      ${i <= stepIndex ? "bg-[#FACC15] text-white" : "bg-white/10 text-white/30"}`}>
                      {i < stepIndex ? "✓" : i + 1}
                    </span>
                    {label}
                  </div>
                  {i < stepLabels.length - 1 && <span className="text-white/15 mx-1 text-xs">›</span>}
                </div>
              ))}
            </div>

            <div className="p-7">
              {/* ── Pilih File ── */}
              {step === "pick" && (
                <div className="space-y-4">
                  {error && (
                    <div className="flex items-start gap-3 p-3.5 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm">
                      <AlertCircle size={17} className="flex-shrink-0 mt-0.5" /><span>{error}</span>
                    </div>
                  )}
                  <div
                    onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={`flex flex-col items-center justify-center gap-5 p-14 rounded-2xl border-2 border-dashed transition-all duration-200 cursor-pointer
                      ${isDragging ? "border-[#FACC15] bg-[#FACC15]/8 scale-[1.01]" : "border-white/12 bg-white/3 hover:border-white/25 hover:bg-white/5"}`}
                  >
                    <div className={`w-16 h-16 rounded-2xl flex items-center justify-center transition-all ${isDragging ? "bg-[#FACC15]/20" : "bg-white/8"}`}>
                      <FilePlus2 size={30} className={isDragging ? "text-[#FACC15]" : "text-white/50"} />
                    </div>
                    <div className="text-center">
                      <p className="text-white font-semibold text-base">{isDragging ? "Lepaskan file di sini!" : "Klik atau seret file ke sini"}</p>
                      <p className="text-white/35 text-sm mt-1">Video atau gambar dari komputer</p>
                    </div>
                    <button type="button" onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}
                      className="px-7 py-2.5 bg-[#FACC15] hover:bg-[#FDE047] text-white font-bold rounded-xl transition-all shadow-[0_4px_20px_rgba(250,204,21,0.35)] text-sm">
                      Pilih File
                    </button>
                  </div>
                  <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                    className="hidden" onChange={handleFileChange} />
                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex items-center gap-3 p-4 bg-white/4 rounded-2xl border border-white/6">
                      <div className="w-9 h-9 rounded-xl bg-purple-500/15 flex items-center justify-center flex-shrink-0"><Film size={18} className="text-purple-400" /></div>
                      <div><p className="text-white text-sm font-semibold">Video</p><p className="text-white/35 text-xs mt-0.5">MP4, WebM · Maks. 16MB</p></div>
                    </div>
                    <div className="flex items-center gap-3 p-4 bg-white/4 rounded-2xl border border-white/6">
                      <div className="w-9 h-9 rounded-xl bg-emerald-500/15 flex items-center justify-center flex-shrink-0"><ImageIcon size={18} className="text-emerald-400" /></div>
                      <div><p className="text-white text-sm font-semibold">Gambar</p><p className="text-white/35 text-xs mt-0.5">JPG, PNG, WebP · Maks. 4MB</p></div>
                    </div>
                  </div>
                </div>
              )}

              {/* ── Detail ── */}
              {step === "details" && selectedFile && (
                <div className="flex gap-6">
                  <div className="flex-shrink-0 w-[155px]">
                    <div className="aspect-[9/16] rounded-2xl overflow-hidden bg-black border border-white/8 shadow-xl">
                      {fileType === "video"
                        ? <video src={previewUrl} className="w-full h-full object-cover" muted autoPlay loop />
                        : <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />}
                    </div>
                    <p className="text-center text-white/25 text-[11px] mt-2 truncate">{selectedFile.name}</p>
                  </div>
                  <div className="flex-1 flex flex-col gap-4 min-w-0">
                    {error && (
                      <div className="flex items-start gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs">
                        <AlertCircle size={14} className="flex-shrink-0 mt-0.5" />{error}
                      </div>
                    )}
                    <div>
                      <label className="block text-white text-sm font-semibold mb-2">Keterangan <span className="text-white/30 font-normal">(opsional)</span></label>
                      <textarea value={caption} onChange={(e) => setCaption(e.target.value)}
                        placeholder="Ceritakan momen ini..." maxLength={300} rows={4}
                        className="w-full bg-white/5 border border-white/10 focus:border-[#FACC15]/50 rounded-xl p-3.5 text-white text-sm placeholder:text-white/20 focus:outline-none transition-all resize-none" />
                      <p className="text-white/20 text-xs text-right mt-1">{caption.length}/300</p>
                    </div>
                    <div>
                      <label className="flex items-center gap-1.5 text-white text-sm font-semibold mb-2">
                        <Sparkles size={13} className="text-[#FACC15]" />
                        Konteks Film / Seri
                        <span className="text-white/30 font-normal text-xs">(AI Spoiler Shield)</span>
                      </label>
                      <input type="text" value={context} onChange={(e) => setContext(e.target.value)}
                        placeholder="Contoh: One Piece, Avengers..."
                        className="w-full bg-white/5 border border-white/10 focus:border-[#FACC15]/50 rounded-xl px-3.5 py-3 text-white text-sm placeholder:text-white/20 focus:outline-none transition-all" />
                    </div>
                    <div className="flex gap-2 mt-auto pt-1">
                      <button onClick={() => { setStep("pick"); setError(null); }}
                        className="px-4 py-2.5 rounded-xl border border-white/10 text-white/50 hover:text-white hover:border-white/20 text-sm transition-all">
                        ← Kembali
                      </button>
                      <button onClick={handlePublish}
                        className="flex-1 py-2.5 bg-[#FACC15] hover:bg-[#FDE047] text-white font-bold rounded-xl text-sm transition-all shadow-[0_4px_20px_rgba(250,204,21,0.3)]">
                        🚀 Publikasikan
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ── Uploading ── */}
              {step === "uploading" && (
                <div className="flex flex-col items-center justify-center py-12 gap-6">
                  <div className="relative w-24 h-24">
                    <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                      <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="8" />
                      <motion.circle cx="50" cy="50" r="44" fill="none" stroke="#FACC15" strokeWidth="8" strokeLinecap="round"
                        strokeDasharray={276.46}
                        animate={{ strokeDashoffset: 276.46 * (1 - uploadProgress / 100) }}
                        transition={{ duration: 0.3 }} />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <Upload size={26} className="text-[#FACC15]" />
                    </div>
                  </div>
                  <div className="text-center">
                    <p className="text-white font-bold text-xl">Mengunggah ke Cloud...</p>
                    <p className="text-white/40 text-sm mt-1">{uploadProgress}% selesai</p>
                  </div>
                  <div className="w-full max-w-xs h-1.5 bg-white/8 rounded-full overflow-hidden">
                    <motion.div className="h-full bg-[#FACC15] rounded-full" animate={{ width: `${uploadProgress}%` }} transition={{ duration: 0.3 }} />
                  </div>
                </div>
              )}

              {/* ── Success ── */}
              {step === "success" && (
                <div className="flex flex-col items-center justify-center py-12 gap-5">
                  <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: "spring", damping: 12, stiffness: 200 }}
                    className="w-24 h-24 bg-emerald-500/15 rounded-full flex items-center justify-center border border-emerald-500/30">
                    <CheckCircle2 size={48} className="text-emerald-400" />
                  </motion.div>
                  <div className="text-center">
                    <p className="text-white font-bold text-2xl">Berhasil diunggah! 🎉</p>
                    <p className="text-white/40 text-sm mt-1">Tersimpan di Uploadthing Cloud & Neon Database.</p>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
