"use client";

import { useState, useRef, useCallback } from "react";
import { X, Film, ImageIcon, CheckCircle2, AlertCircle, Sparkles, Upload, FilePlus2, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useUploadThing } from "@/utils/uploadthing";

import { createPost } from "@/app/actions";
import { motion, AnimatePresence } from "framer-motion";

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type Step = "pick" | "details" | "uploading" | "success";

export default function UploadModal({ isOpen, onClose }: UploadModalProps) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("pick");

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [fileType, setFileType] = useState<"video" | "image">("image");
  const [caption, setCaption] = useState("");
  const [context, setContext] = useState("");
  const [isMovie, setIsMovie] = useState(false);
  const [movieTitle, setMovieTitle] = useState("");
  const [movieSynopsis, setMovieSynopsis] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiDetectedLabel, setAiDetectedLabel] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const { startUpload } = useUploadThing("mediaPost", {
    onUploadProgress: (p) => setUploadProgress(p),
    onClientUploadComplete: async (res) => {
      const file = res?.[0];
      if (!file) return;
      // v7 menggunakan ufsUrl, v6 menggunakan url
      const mediaUrl = (file as any).ufsUrl ?? file.url;
      try {
        await createPost({ 
          mediaUrl, 
          mediaType: fileType, 
          caption, 
          context,
          isMovie,
          movieTitle: isMovie ? context : undefined,
          movieSynopsis: isMovie ? movieSynopsis : undefined
        });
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
    setCaption(""); setContext(""); setIsMovie(false);
    setMovieTitle(""); setMovieSynopsis(""); setAiDetectedLabel(null);
    setError(null); setUploadProgress(0); setIsAnalyzing(false);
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

  const triggerAIScan = async (file: File) => {
    if (!isMovie) return;
    setIsAnalyzing(true);
    setAiDetectedLabel(null);
    try {
      let base64 = "";
      if (file.type.startsWith("image/")) {
        const reader = new FileReader();
        base64 = await new Promise((resolve) => {
          reader.onload = () => resolve((reader.result as string).split(",")[1]);
          reader.readAsDataURL(file);
        });
      } else if (file.type.startsWith("video/")) {
        // Ambil frame pertama via canvas
        const video = document.createElement("video");
        video.src = URL.createObjectURL(file);
        video.crossOrigin = "anonymous";
        await new Promise((resolve) => {
          video.onloadeddata = () => {
             video.currentTime = 0.5; // grab frame at 0.5s
          };
          video.onseeked = resolve;
        });
        const canvas = document.createElement("canvas");
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
        base64 = canvas.toDataURL("image/jpeg").split(",")[1];
      }

      if (base64) {
        const { analyzeMediaContent } = await import("@/app/actions");
        const result = await analyzeMediaContent(base64);
        if (result.success) {
          setContext(result.title);
          setMovieSynopsis(result.synopsis || "");
          setAiDetectedLabel(result.title);
        }
      }
    } catch (err) {
      console.error("AI Scan failed:", err);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handlePublish = async () => {
    if (!selectedFile) return;
    setError(null);
    setStep("uploading");
    setUploadProgress(0);

    const isDemoMode = typeof window !== "undefined" && localStorage.getItem("nukev_demo_mode") === "true";
    
    if (isDemoMode) {
      let progress = 0;
      const interval = setInterval(() => {
        progress += 20;
        if (progress > 100) progress = 100;
        setUploadProgress(progress);
        
        if (progress === 100) {
          clearInterval(interval);
          
          const newPost = {
            id: Date.now(),
            mediaUrl: previewUrl,
            mediaType: fileType,
            caption: caption,
            context: context || null,
            isMovie: isMovie,
            movieTitle: isMovie ? (context || movieTitle) : null,
            movieSynopsis: isMovie ? movieSynopsis : null,
            createdAt: new Date().toISOString(),
            likes: [],
            likesCount: 0,
            profile: {
              id: "demo-user",
              username: "demo-user",
              fullName: "Demo User",
              avatarUrl: null,
              bio: null,
              followers: []
            },
            comments: [],
            bookmarks: []
          };

          
          const localPosts = JSON.parse(localStorage.getItem("nukev_demo_posts") || "[]");
          localStorage.setItem("nukev_demo_posts", JSON.stringify([newPost, ...localPosts]));
          
          setStep("success");
          setTimeout(() => {
            handleClose();
            const event = new CustomEvent("demoNewPost", { detail: newPost });
            window.dispatchEvent(event);
            router.push("/");
          }, 2200);

        }
      }, 300);
      return;
    }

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
                <div className="flex gap-7">
                  <div className="flex-shrink-0 w-[160px]">
                    <div className="aspect-[9/16] rounded-2xl overflow-hidden bg-black border border-white/8 shadow-2xl relative group">
                      {fileType === "video"
                        ? <video src={previewUrl} className="w-full h-full object-cover" muted autoPlay loop />
                        : <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                    <p className="text-center text-white/20 text-[10px] mt-3 font-medium truncate px-2">{selectedFile.name}</p>
                  </div>

                  <div className="flex-1 flex flex-col gap-5 min-w-0">
                    {/* Label Selector */}
                    <div className="space-y-2">
                       <label className="block text-white text-[10px] font-black uppercase tracking-[0.2em] ml-1 opacity-30">Pilih Tipe Konten</label>
                       <div className="flex p-1 bg-white/5 rounded-2xl border border-white/5 shadow-inner">
                      <button 
                        onClick={() => { setIsMovie(true); triggerAIScan(selectedFile); }}
                        className={`flex-1 py-2.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2
                          ${isMovie ? "bg-[#FACC15] text-black shadow-lg" : "text-white/40 hover:text-white"}`}
                      >
                        <Film size={14} /> Konten Film
                      </button>
                      <button 
                        onClick={() => { setIsMovie(false); setAiDetectedLabel(null); }}
                        className={`flex-1 py-2.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2
                          ${!isMovie ? "bg-white/10 text-white" : "text-white/40 hover:text-white"}`}
                      >
                        <Sparkles size={14} /> Lainnya
                      </button>
                    </div>
                  </div>

                  {error && (
                      <div className="flex items-start gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs">
                        <AlertCircle size={14} className="flex-shrink-0 mt-0.5" />{error}
                      </div>
                    )}

                    <div className="space-y-4 overflow-y-auto max-h-[320px] pr-2 custom-scrollbar">
                      {/* Judul Konten (Context) */}
                      <div className="space-y-2">
                        <label className="flex items-center gap-1.5 text-white text-sm font-bold ml-1">
                          <Film size={13} className="text-[#FACC15]" />
                          Judul Konten
                          {isMovie && <span className="text-[#FACC15] text-[10px] font-black uppercase tracking-wider ml-auto bg-[#FACC15]/10 px-2 py-0.5 rounded-md">AI Shield Active</span>}
                        </label>
                        <div className="relative group">
                          <input type="text" value={context} onChange={(e) => setContext(e.target.value)}
                            placeholder={isMovie ? "Memindai judul..." : "Isi judul konten..."}
                            className={`w-full bg-white/5 border ${isAnalyzing ? "border-[#FACC15]/50 animate-pulse" : "border-white/10"} focus:border-[#FACC15]/50 rounded-xl px-4 py-3.5 text-white text-base font-bold placeholder:text-white/15 focus:outline-none transition-all shadow-inner`} />
                          {isAnalyzing && (
                            <div className="absolute right-4 top-1/2 -translate-y-1/2">
                              <Loader2 size={18} className="text-[#FACC15] animate-spin" />
                            </div>
                          )}
                        </div>
                        <AnimatePresence>
                          {aiDetectedLabel && (
                            <motion.p initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
                              className="text-[#FACC15] text-[11px] font-black italic ml-1 flex items-center gap-1.5">
                              <Sparkles size={12} fill="currentColor" /> ✨ AI mendeteksi film: {aiDetectedLabel}
                            </motion.p>
                          )}
                        </AnimatePresence>
                      </div>

                      {/* Deskripsi (Caption) */}
                      <div className="space-y-2">
                        <label className="block text-white text-sm font-bold ml-1">Deskripsi <span className="text-white/20 font-normal text-xs">(opsional)</span></label>
                        <textarea value={caption} onChange={(e) => setCaption(e.target.value)}
                          placeholder="Berikan sedikit deskripsi atau pendapatmu..." maxLength={300} rows={3}
                          className="w-full bg-white/5 border border-white/10 focus:border-[#FACC15]/50 rounded-xl p-4 text-white text-sm placeholder:text-white/15 focus:outline-none transition-all resize-none shadow-inner leading-relaxed" />
                        <p className="text-white/10 text-[9px] font-bold text-right tracking-widest">{caption.length}/300</p>
                      </div>
                    </div>

                    <div className="flex gap-3 mt-auto pt-2">
                      <button onClick={() => { setStep("pick"); setError(null); }}
                        className="px-5 py-3 rounded-xl border border-white/10 text-white/50 hover:text-white hover:bg-white/5 font-black text-xs uppercase tracking-widest transition-all">
                        ← Kembali
                      </button>
                      <button onClick={handlePublish}
                        disabled={isAnalyzing}
                        className={`flex-1 py-3 bg-[#FACC15] hover:bg-[#FDE047] text-black font-black rounded-xl text-sm transition-all shadow-[0_10px_30px_rgba(250,204,21,0.3)] flex items-center justify-center gap-2 ${isAnalyzing ? "opacity-50 cursor-wait" : "active:scale-95"}`}>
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
