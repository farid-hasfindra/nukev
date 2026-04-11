"use client";

import { useState, useEffect } from "react";
import { X, Send, ShieldCheck, ShieldAlert, MessageSquare, Eye, EyeOff, Heart } from "lucide-react";
import { createComment, validateCommentSpoiler, toggleCommentLike } from "@/app/actions";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";

interface CommentSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  post: any;
  isDemoMode?: boolean;
  onAddDemoComment?: (postId: number, text: string, isSpoiler: boolean, reason: string) => void;
  currentUserId?: string | null;
}

function CommentItem({ comment, currentUserId, isDemoMode }: { comment: any, currentUserId: string | null, isDemoMode: boolean }) {
  const router = useRouter();
  const [isRevealed, setIsRevealed] = useState(false);
  
  const isInitiallyLiked = comment.likes?.some((l: any) => l.userId === currentUserId) ?? false;
  const [isLiked, setIsLiked] = useState(isInitiallyLiked);
  const [likeCount, setLikeCount] = useState(comment.likesCount || 0);

  useEffect(() => {
    setIsLiked(comment.likes?.some((l: any) => l.userId === currentUserId) ?? false);
    setLikeCount(comment.likesCount || 0);
  }, [comment.id, currentUserId, comment.likes, comment.likesCount]);

  const handleLike = async () => {
    if (!currentUserId && !isDemoMode) {
      router.push("/sign-in");
      return;
    }

    const previousLike = isLiked;
    setIsLiked(!previousLike);
    setLikeCount((c: number) => (previousLike ? c - 1 : c + 1));

    if (isDemoMode) {
      const localLikes = JSON.parse(localStorage.getItem("nukev_demo_comment_likes") || "[]");
      if (!previousLike) {
        localStorage.setItem("nukev_demo_comment_likes", JSON.stringify([...localLikes, { commentId: comment.id, userId: "demo-user" }]));
      } else {
        localStorage.setItem("nukev_demo_comment_likes", JSON.stringify(localLikes.filter((l: any) => l.commentId !== comment.id)));
      }
      return;
    }

    try {
      await toggleCommentLike(comment.id);
    } catch {
      setIsLiked(previousLike);
      setLikeCount((c: number) => (previousLike ? c + 1 : c - 1));
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex items-start gap-3 group px-2 py-2.5 rounded-2xl hover:bg-white/5 transition-colors relative"
    >
      {/* Avatar Bulat dengan Inisial */}
      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-600 to-purple-600 flex-shrink-0 flex items-center justify-center border border-white/10 shadow-lg select-none">
        <span className="text-white text-sm font-black tracking-widest">{String(comment.id).slice(-2)}</span>
      </div>
      
      {/* Komentar Teks Fleksibel */}
      <div className="flex-1 space-y-1 relative pr-1">
        {/* Header (Username & Waktu) */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <p className="text-[13px] font-bold text-zinc-200 hover:underline cursor-pointer">User_#{String(comment.id).padStart(4, '0')}</p>
            <span className="text-[11px] font-medium text-zinc-500">1j</span>
          </div>
          {comment.isSpoiler && (
            <div className="flex items-center gap-1 text-[9px] font-extrabold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-md uppercase tracking-wider">
              <ShieldAlert size={10} /> Spoiler
            </div>
          )}
        </div>

        {/* Comment Body */}
        <div className="relative mt-2">
          {/* Teks asli (selalu di bawah) */}
          <p className="text-sm leading-relaxed text-zinc-300">
            {comment.text}
          </p>

          {/* Animasi Pita Polisi Kuning-Hitam menutupi spoiler yang belum dibuka */}
          <AnimatePresence>
            {comment.isSpoiler && !isRevealed && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0, overflow: "hidden" }}
                className="absolute -inset-x-2 -inset-y-1 z-10 flex flex-col items-center justify-center rounded-xl"
                style={{
                  background: "repeating-linear-gradient(45deg, rgba(13,13,13,0.95), rgba(13,13,13,0.95) 15px, rgba(250,204,21,0.9) 15px, rgba(250,204,21,0.9) 30px)",
                  backdropFilter: "blur(4px)"
                }}
              >
                <button
                  onClick={() => setIsRevealed(true)}
                  className="bg-black/90 px-4 py-1.5 rounded-lg border-2 border-yellow-500 text-yellow-500 text-xs font-black uppercase tracking-wider flex items-center gap-2 hover:bg-black hover:scale-105 transition-all shadow-[0_0_15px_rgba(250,204,21,0.3)]"
                >
                  <Eye size={14} /> Lihat Spoiler
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Footer (Info AI & Tutup Kembali) */}
        {comment.isSpoiler && (
          <div className="flex items-center justify-between mt-2 pt-1.5">
            <p className="text-[10px] text-zinc-500 italic">Terdeteksi oleh Nukev AI</p>
            {isRevealed && (
              <button 
                onClick={() => setIsRevealed(false)}
                className="text-[10px] flex items-center gap-1 text-zinc-400 hover:text-amber-500 transition-colors font-semibold"
              >
                <EyeOff size={11} /> Tutup Filter
              </button>
            )}
          </div>
        )}
      </div>

      {/* Kolom Kanan: Tombol Like Mikro */}
      <div className="flex flex-col items-center pt-2 px-1">
        <button 
          onClick={handleLike} 
          className={`transition-colors active:scale-75 ${isLiked ? 'text-red-500' : 'text-zinc-500 hover:text-red-400'}`}
        >
          <Heart size={15} className={isLiked ? "fill-red-500" : ""} />
        </button>
        <span className="text-[10px] text-zinc-500 mt-1 font-medium">{likeCount}</span>
      </div>
    </motion.div>
  );
}

export default function CommentSidebar({ 
  isOpen, onClose, post, isDemoMode = false, onAddDemoComment, currentUserId = null
}: CommentSidebarProps) {
  const router = useRouter();
  const [commentText, setCommentText] = useState("");
  const [isValidating, setIsValidating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || !post) return;

    setIsValidating(true);
    try {
      // 1. Validasi via AI Backend
      const validation = await validateCommentSpoiler(post.context || "", commentText);
      
      // 2. Simpan (ke database atau local demo)
      setIsSubmitting(true);
      if (isDemoMode && onAddDemoComment) {
        onAddDemoComment(
          post.id,
          commentText,
          validation.is_spoiler,
          validation.reason
        );
      } else {
        await createComment({
          postId: post.id,
          text: commentText,
          isSpoiler: validation.is_spoiler,
          reason: validation.reason
        });
      }

      setCommentText("");
      setIsValidating(false);
      setIsSubmitting(false);
    } catch (error) {
      console.error("Gagal mengirim komentar:", error);
      setIsValidating(false);
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop Blur */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-[110] bg-black/40 backdrop-blur-sm"
          />

          {/* Sidebar Drawer */}
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed top-0 right-0 z-[120] h-full w-[420px] bg-[#1a1a1a] border-l border-yellow-500/50 shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="p-6 border-b border-white/5 flex items-center justify-between bg-white/5">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-500/10 rounded-xl text-indigo-400">
                  <MessageSquare size={20} />
                </div>
                <h3 className="text-xl font-bold text-white">Komentar</h3>
              </div>
              <button
                onClick={onClose}
                className="p-2 hover:bg-white/10 rounded-full transition-colors text-zinc-400 hover:text-white"
              >
                <X size={24} />
              </button>
            </div>

            {/* Comments List (Scroll Area) */}
            <div className="flex-1 overflow-y-auto no-scrollbar p-6 space-y-6">
              {post?.comments?.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-zinc-500 space-y-4">
                  <MessageSquare size={48} className="opacity-20" />
                  <p>Belum ada komentar. Jadilah yang pertama!</p>
                </div>
              ) : (
                post?.comments?.map((comment: any) => (
                  <CommentItem key={comment.id} comment={comment} isDemoMode={isDemoMode} currentUserId={currentUserId} />
                ))
              )}
            </div>

            {/* Input Area */}
            <div className="p-6 bg-white/5">
              {(!currentUserId && !isDemoMode) ? (
                <div className="w-full flex items-center justify-center p-4 bg-[#111111] border border-white/10 rounded-2xl">
                  <button 
                    onClick={() => router.push("/sign-in")}
                    className="w-full py-3 bg-[#FACC15] hover:bg-[#FDE047] text-black font-bold text-sm rounded-xl transition-colors shadow-lg"
                  >
                    Masuk untuk Berkomentar
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="relative">
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Tulis pendapatmu..."
                    className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-6 pr-14 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500/50 transition-all"
                    disabled={isSubmitting || isValidating}
                  />
                  <button
                    type="submit"
                    disabled={isSubmitting || isValidating || !commentText.trim()}
                    className="absolute right-2 top-2 p-3 bg-indigo-600 hover:bg-indigo-500 rounded-xl text-white transition-all disabled:opacity-50 disabled:bg-zinc-800"
                  >
                    {isValidating ? (
                      <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                    ) : (
                      <Send size={18} />
                    )}
                  </button>
                </form>
              )}
              <div className="mt-4 flex items-center gap-2 text-[10px] text-zinc-500 bg-white/5 px-3 py-2 rounded-lg">
                <ShieldCheck size={12} className={isDemoMode ? "text-amber-500" : "text-emerald-500"} />
                <span>
                  {isDemoMode 
                    ? "Mode Demo: Komentar disimpan sementara di browser Anda." 
                    : "Nukev Auto-Shield AI aktif melindungi Anda dari spoiler film."}
                </span>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
