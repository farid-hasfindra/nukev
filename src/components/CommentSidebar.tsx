"use client";

import { useState, useEffect } from "react";
import { X, Send, ShieldCheck, ShieldAlert, MessageSquare, Eye, EyeOff, Heart, ChevronDown, MoreHorizontal, Trash2, Sparkles, Loader2, RotateCw } from "lucide-react";
import { createComment, validateCommentSpoiler, toggleCommentLike, deleteComment, getSpoilerHint } from "@/app/actions";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";

interface CommentSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  post: any;
  isDemoMode?: boolean;
  onAddDemoComment?: (postId: number, text: string, isSpoiler: boolean, reason: string, parentId?: number) => void;
  currentUserId?: string | null;
}

function formatRelativeTime(dateInput: string | Date | null) {
  if (!dateInput) return "Baru saja";
  const date = new Date(dateInput);
  const diffInSeconds = Math.floor((new Date().getTime() - date.getTime()) / 1000);
  
  if (diffInSeconds < 60) return "Baru saja";
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) return `${diffInMinutes}m`;
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) return `${diffInHours}j`;
  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 7) return `${diffInDays}h`;
  const diffInWeeks = Math.floor(diffInDays / 7);
  return `${diffInWeeks}mgg`;
}

function CommentItem({ 
  comment, currentUserId, isDemoMode, isChild = false, onReply 
}: { 
  comment: any, currentUserId: string | null, isDemoMode: boolean, isChild?: boolean, onReply: (c: any) => void 
}) {
  const router = useRouter();
  const [isRevealed, setIsRevealed] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [spoilerHint, setSpoilerHint] = useState<string | null>(null);
  const [isLoadingHint, setIsLoadingHint] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  
  const isInitiallyLiked = comment.likes?.some((l: any) => l.userId === currentUserId) ?? false;
  const [isLiked, setIsLiked] = useState(isInitiallyLiked);
  const [likeCount, setLikeCount] = useState(comment.likesCount || 0);

  // Cek apakah komentar ini milik user yang sedang login
  const isOwnComment = currentUserId && comment.userId === currentUserId;

  useEffect(() => {
    setIsLiked(comment.likes?.some((l: any) => l.userId === currentUserId) ?? false);
    setLikeCount(comment.likesCount || 0);
  }, [comment.id, currentUserId, comment.likes, comment.likesCount]);

  // Tutup menu jika klik di luar
  useEffect(() => {
    if (!isMenuOpen) return;
    const handler = () => setIsMenuOpen(false);
    document.addEventListener("click", handler);
    return () => document.removeEventListener("click", handler);
  }, [isMenuOpen]);

  const handleDelete = async () => {
    if (!currentUserId || isDemoMode) return;
    setIsDeleting(true);
    try {
      await deleteComment(comment.id);
    } catch (e) {
      console.error("Gagal menghapus:", e);
    } finally {
      setIsDeleting(false);
    }
  };

  const CACHE_KEY = `nukev_hint_${comment.id}`;

  const generateHint = async () => {
    setIsLoadingHint(true);
    setIsMenuOpen(false);
    try {
      const hint = await getSpoilerHint(comment.text, comment.reason || "");
      setSpoilerHint(hint);
      localStorage.setItem(CACHE_KEY, hint);
    } catch {
      setSpoilerHint("Tidak dapat memuat petunjuk saat ini.");
    } finally {
      setIsLoadingHint(false);
    }
  };

  const handleSpoilerHint = async () => {
    if (spoilerHint) { setSpoilerHint(null); return; }
    const cached = localStorage.getItem(CACHE_KEY);
    if (cached) { setSpoilerHint(cached); return; }
    await generateHint();
  };

  const handleRegenerate = async (e: React.MouseEvent) => {
    e.stopPropagation();
    await generateHint();
  };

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

  const authorUsername = comment.profile?.username || `User_${comment.userId?.slice(-4) || 'DMO'}`;
  const authorInitials = authorUsername.slice(0, 2).toUpperCase();

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex items-start gap-3 group py-2.5 transition-colors relative ${isChild ? 'mt-1' : ''}`}
    >
      {/* Avatar Bulat dengan Inisial Aktual */}
      <div className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-600 to-purple-600 flex-shrink-0 flex items-center justify-center border border-white/10 shadow-lg select-none">
        <span className="text-white text-sm font-black tracking-widest">{authorInitials}</span>
      </div>
      
      {/* Komentar Teks Fleksibel */}
      <div className="flex-1 space-y-1 relative">
        {/* Header (Username, Spoiler Flag, dan Tombol Titik 3) */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <p className="text-[13px] font-bold text-zinc-400 hover:underline cursor-pointer tracking-wide">{authorUsername}</p>
            {comment.isSpoiler && (
              <div className="flex items-center gap-1 text-[9px] font-extrabold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-md uppercase tracking-wider">
                <ShieldAlert size={10} /> Spoiler
              </div>
            )}
          </div>
          
          {/* Titik Tiga Menu */}
          <div className="relative">
            <button
              onClick={(e) => { e.stopPropagation(); setIsMenuOpen(o => !o); }}
              className="p-1.5 rounded-full text-zinc-600 hover:text-zinc-300 opacity-0 group-hover:opacity-100 transition-all hover:bg-white/10"
            >
              {isDeleting ? <Loader2 size={14} className="animate-spin text-red-400" /> : <MoreHorizontal size={15} />}
            </button>
            
            <AnimatePresence>
              {isMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: -4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -4 }}
                  transition={{ duration: 0.12, ease: "easeOut" }}
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 top-8 z-50 w-56 bg-[#232323] border border-white/[0.08] rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.5)] overflow-hidden py-1"
                >
                  {/* Tombol Lihat Komentar Samaran — hanya untuk spoiler (di atas) */}
                  {comment.isSpoiler && (
                    <button
                      onClick={() => { setIsMenuOpen(false); handleSpoilerHint(); }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-[13px] font-medium text-amber-400 hover:bg-amber-500/10 transition-colors"
                    >
                      <Sparkles size={14} className="flex-shrink-0" />
                      <span>{spoilerHint ? "Sembunyikan Petunjuk" : "Lihat Komentar Samaran"}</span>
                    </button>
                  )}

                  {/* Komentar biasa tanpa aksi */}
                  {!comment.isSpoiler && !isOwnComment && (
                    <div className="px-4 py-2.5 text-[12px] text-zinc-600 italic">
                      Tidak ada aksi tersedia
                    </div>
                  )}

                  {/* Divider sebelum Hapus */}
                  {isOwnComment && !isDemoMode && comment.isSpoiler && (
                    <div className="mx-3 my-1 border-t border-white/[0.06]" />
                  )}

                  {/* Tombol Hapus — di paling bawah, hanya milik sendiri */}
                  {isOwnComment && !isDemoMode && (
                    <button
                      onClick={() => { setIsMenuOpen(false); handleDelete(); }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-[13px] font-medium text-red-400/80 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                    >
                      <Trash2 size={14} className="flex-shrink-0" />
                      <span>Hapus Komentar</span>
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Comment Body */}
        <div className="relative mt-1">
          {/* Teks asli */}
          <p className="text-[14px] leading-relaxed text-zinc-100 font-medium">
            {comment.text}
          </p>

          {/* Animasi Pita Polisi Kuning-Hitam membalut teks spoiler */}
          <AnimatePresence>
            {comment.isSpoiler && !isRevealed && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0, overflow: "hidden" }}
                className="absolute inset-0 z-10 flex flex-col items-center justify-center rounded-md"
                style={{
                  background: "repeating-linear-gradient(45deg, rgba(13,13,13,0.95), rgba(13,13,13,0.95) 15px, rgba(250,204,21,0.9) 15px, rgba(250,204,21,0.9) 30px)",
                  backdropFilter: "blur(4px)"
                }}
              >
                <button
                  onClick={() => setIsRevealed(true)}
                  className="bg-black/90 px-3 py-1 rounded-md border-2 border-yellow-500 text-yellow-500 text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 hover:bg-black hover:scale-105 transition-all shadow-[0_0_15px_rgba(250,204,21,0.3)]"
                >
                  <Eye size={12} /> Lihat Spoiler
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Kotak Petunjuk Samar */}
        <AnimatePresence>
          {isLoadingHint && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden mt-3"
            >
              <div className="flex items-center gap-2.5 px-4 py-3 bg-amber-500/5 border border-amber-500/15 rounded-xl">
                <Loader2 size={13} className="animate-spin text-amber-500 flex-shrink-0" />
                <span className="text-[12px] text-zinc-500 italic">AI sedang merangkai petunjuk samaran...</span>
              </div>
            </motion.div>
          )}
          {spoilerHint && !isLoadingHint && (
            <motion.div
              initial={{ opacity: 0, y: -6, height: 0 }}
              animate={{ opacity: 1, y: 0, height: "auto" }}
              exit={{ opacity: 0, y: -6, height: 0 }}
              className="overflow-hidden mt-3"
            >
              <div className="px-4 py-4 bg-gradient-to-br from-amber-500/[0.08] to-transparent border border-amber-500/20 rounded-2xl space-y-2.5">
                {/* Header: label + tombol regenerate */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles size={11} className="text-amber-400 flex-shrink-0" />
                    <span className="text-[10px] font-bold text-amber-400 uppercase tracking-widest">Komentar Samaran</span>
                  </div>
                  <button
                    onClick={handleRegenerate}
                    disabled={isLoadingHint}
                    title="Generate ulang petunjuk"
                    className="w-6 h-6 rounded-full flex items-center justify-center bg-white/5 hover:bg-amber-500/15 border border-white/[0.08] hover:border-amber-500/30 text-zinc-500 hover:text-amber-400 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <RotateCw size={11} className={isLoadingHint ? "animate-spin" : ""} />
                  </button>
                </div>
                <p className="text-[13px] text-zinc-300 leading-relaxed">&ldquo;{spoilerHint}&rdquo;</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Info AI Footer Jika Dibuka */}
        {comment.isSpoiler && isRevealed && (
          <div className="flex items-center justify-between mt-1 pt-1">
            <p className="text-[10px] text-zinc-500 italic">Terdeteksi oleh Nukev AI</p>
            <button 
              onClick={() => setIsRevealed(false)}
              className="text-[10px] flex items-center gap-1 text-zinc-400 hover:text-amber-500 transition-colors font-semibold"
            >
              <EyeOff size={11} /> Tutup Filter
            </button>
          </div>
        )}

        {/* Footer (Waktu, Balas, Like) Sejajar Bawah */}
        <div className="flex items-center justify-between mt-1.5">
          <div className="flex items-center gap-4">
            <span className="text-[12px] text-zinc-500 font-medium">{formatRelativeTime(comment.createdAt)}</span>
            {!isChild && (
              <button 
                onClick={() => onReply(comment)} 
                className="text-[12px] font-bold text-zinc-400 hover:text-white transition-colors"
              >
                Jawab
              </button>
            )}
          </div>
          
          {/* Heart Button ditarik ke kanan barisan bawah */}
          <div className="flex items-center gap-1.5 mr-2">
            <button 
              onClick={handleLike} 
              className={`transition-colors active:scale-75 flex items-center justify-center`}
            >
              <Heart size={14} className={isLiked ? "fill-red-500 text-red-500" : "text-zinc-500 hover:text-red-400"} />
            </button>
            <span className="text-[11px] text-zinc-500 font-medium">{likeCount > 0 ? likeCount : ''}</span>
          </div>
        </div>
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
  const [replyingTo, setReplyingTo] = useState<any | null>(null);
  const [expandedComments, setExpandedComments] = useState<Record<number, boolean>>({});

  const toggleReplies = (id: number) => {
    setExpandedComments(prev => ({ ...prev, [id]: !prev[id] }));
  };

  // Rekayasa memilah komentar & mengurutkan
  const allComments = [...(post?.comments || [])].sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  const topLevelComments = allComments.filter(c => !c.parentId);
  const getReplies = (parentId: number) => allComments.filter(c => c.parentId === parentId).reverse(); // Balasan terlama di atas secara kronologis

  useEffect(() => {
    if (!isOpen) {
      setReplyingTo(null);
      setCommentText("");
    }
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || !post) return;

    setIsValidating(true);
    try {
      // 1. Validasi via AI Backend
      const aiContext = post.isMovie 
        ? `Judul: ${post.movieTitle}\nSinopsis: ${post.movieSynopsis}` 
        : (post.context || "");
        
      const validation = await validateCommentSpoiler(aiContext, commentText);
      
      // 2. Simpan (ke database atau local demo)
      setIsSubmitting(true);
      if (isDemoMode && onAddDemoComment) {
        onAddDemoComment(
          post.id,
          commentText,
          validation.is_spoiler,
          validation.reason,
          replyingTo?.id
        );
      } else {
        await createComment({
          postId: post.id,
          text: commentText,
          isSpoiler: validation.is_spoiler,
          reason: validation.reason,
          parentId: replyingTo?.id
        });
      }

      setCommentText("");
      setReplyingTo(null);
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
                topLevelComments.map((comment: any) => {
                  const replies = getReplies(comment.id);
                  return (
                    <div key={comment.id} className="mb-3">
                      <CommentItem 
                        comment={comment} 
                        isDemoMode={isDemoMode} 
                        currentUserId={currentUserId} 
                        onReply={setReplyingTo}
                      />
                      
                      {/* Render Replies dengan UI Toggle TikTok */}
                      {replies.length > 0 && (
                        <div className="pl-[48px] mt-1">
                          <button 
                            onClick={() => toggleReplies(comment.id)} 
                            className="flex items-center gap-2 text-[12px] font-bold text-zinc-500 hover:text-zinc-300 transition-colors mb-2"
                          >
                            <div className="w-8 h-px bg-zinc-700"></div>
                            Lihat {replies.length} balasan 
                            <ChevronDown size={14} className={`transition-transform duration-300 ${expandedComments[comment.id] ? "rotate-180" : ""}`} />
                          </button>
                          
                          <AnimatePresence>
                            {expandedComments[comment.id] && (
                              <motion.div 
                                initial={{ height: 0, opacity: 0 }} 
                                animate={{ height: "auto", opacity: 1 }} 
                                exit={{ height: 0, opacity: 0 }} 
                                className="overflow-hidden space-y-2"
                              >
                                {replies.map((reply: any) => (
                                  <CommentItem 
                                    key={reply.id} 
                                    comment={reply} 
                                    isDemoMode={isDemoMode} 
                                    currentUserId={currentUserId} 
                                    isChild 
                                    onReply={setReplyingTo}
                                  />
                                ))}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Input Area */}
            <div className="p-4 bg-white/5 flex flex-col">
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
                <form onSubmit={handleSubmit} className="flex flex-col gap-2">
                  <AnimatePresence>
                    {replyingTo && (
                      <motion.div 
                        initial={{ opacity: 0, y: 10, height: 0 }} 
                        animate={{ opacity: 1, y: 0, height: 'auto' }} 
                        exit={{ opacity: 0, y: 10, height: 0 }}
                        className="flex items-center justify-between bg-white/5 px-4 py-2 rounded-xl"
                      >
                        <p className="text-xs text-zinc-400">
                          Membalas <span className="text-white font-bold">{replyingTo.profile?.username || `User_#${String(replyingTo.id).padStart(4, '0')}`}</span>
                        </p>
                        <button type="button" onClick={() => setReplyingTo(null)} className="p-1 hover:bg-white/10 rounded-full text-zinc-400 transition-colors">
                          <X size={14} />
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                  
                  <div className="relative">
                    <input
                      type="text"
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder={replyingTo ? "Tulis balasanmu..." : "Tulis pendapatmu..."}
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
                  </div>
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
