"use client";

import { useState } from "react";
import { X, Send, ShieldCheck, ShieldAlert, MessageSquare } from "lucide-react";
import { createComment, validateCommentSpoiler } from "@/app/actions";
import { motion, AnimatePresence } from "framer-motion";

interface CommentSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  post: any;
}

export default function CommentSidebar({ isOpen, onClose, post }: CommentSidebarProps) {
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
      
      // 2. Simpan ke database
      setIsSubmitting(true);
      await createComment({
        postId: post.id,
        text: commentText,
        isSpoiler: validation.is_spoiler,
        reason: validation.reason
      });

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
            className="fixed top-0 right-0 z-[120] h-full w-[420px] bg-[#1a1a1a] border-l border-white/8 shadow-2xl flex flex-col"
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
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    key={comment.id} 
                    className="flex gap-4 group"
                  >
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex-shrink-0" />
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-bold text-zinc-200">User_#{String(comment.id).padStart(4, '0')}</p>
                        {comment.isSpoiler ? (
                          <div className="flex items-center gap-1 text-[10px] font-bold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-full uppercase tracking-wider">
                            <ShieldAlert size={10} /> Spoiler
                          </div>
                        ) : (
                          <div className="flex items-center gap-1 text-[10px] font-bold text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-full uppercase tracking-wider">
                            <ShieldCheck size={10} /> Aman
                          </div>
                        )}
                      </div>
                      <p className={`text-sm leading-relaxed ${comment.isSpoiler ? 'filter blur-[4.5px] hover:blur-none transition-all cursor-pointer select-none' : 'text-zinc-400'}`}>
                        {comment.text}
                      </p>
                      {comment.isSpoiler && (
                        <p className="text-[10px] text-zinc-500 italic mt-1">Disensor oleh Nukev AI: Contains spoilers</p>
                      )}
                    </div>
                  </motion.div>
                ))
              )}
            </div>

            {/* Input Area */}
            <div className="p-6 bg-white/5 border-t border-white/5">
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
              <div className="mt-4 flex items-center gap-2 text-[10px] text-zinc-500 bg-white/5 px-3 py-2 rounded-lg">
                <ShieldCheck size={12} className="text-emerald-500" />
                <span>Nukev Auto-Shield AI aktif melindungi Anda dari spoiler film.</span>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
