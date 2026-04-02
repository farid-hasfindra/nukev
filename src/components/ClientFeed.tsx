"use client";

import { useState } from "react";
import { MessageCircle, Heart, Share2, Plus, ShieldCheck, Music2 } from "lucide-react";
import { UserButton, SignedIn, SignedOut, SignInButton, SignUpButton, useUser } from "@clerk/nextjs";
import UploadModal from "@/components/UploadModal";
import CommentSidebar from "@/components/CommentSidebar";
import { motion, AnimatePresence } from "framer-motion";

interface ClientFeedProps {
  initialPosts: any[];
}

export default function ClientFeed({ initialPosts }: ClientFeedProps) {
  const { user } = useUser();
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activePost, setActivePost] = useState<any>(null);

  const openSidebar = (post: any) => {
    setActivePost(post);
    setIsSidebarOpen(true);
  };

  if (initialPosts.length === 0) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-black gap-6">
        <div className="relative">
           <div className="w-32 h-32 bg-indigo-500/20 rounded-full blur-3xl absolute -inset-4 animate-pulse" />
           <ShieldCheck size={64} className="text-zinc-800 relative" />
        </div>
        <div className="text-center space-y-2">
          <h2 className="text-2xl font-bold text-white">Belum ada konten</h2>
          <p className="text-zinc-500 max-w-xs px-6">Jadilah pionir dengan mengunggah konten pertama di Nukev!</p>
        </div>
        <button 
          onClick={() => setIsUploadOpen(true)}
          className="px-8 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-2xl transition-all shadow-lg shadow-indigo-500/20"
        >
          Unggah Sekarang
        </button>
        <UploadModal isOpen={isUploadOpen} onClose={() => setIsUploadOpen(false)} />
      </div>
    );
  }

  return (
    <div className="h-screen w-full bg-black overflow-hidden relative">
      {/* Premium Header */}
      <div className="fixed top-0 left-0 right-0 z-[80] p-6 flex justify-between items-center bg-gradient-to-b from-black/60 to-transparent">
        <h1 className="text-2xl font-black italic tracking-tighter text-white">
          NUKEV<span className="text-indigo-500">.</span>
        </h1>
        
        <div className="flex items-center gap-4">
          <SignedOut>
            <div className="flex gap-2">
              <SignInButton mode="modal">
                <button className="px-5 py-2 glass hover:bg-white/20 text-sm font-bold rounded-full transition-all">
                  Masuk
                </button>
              </SignInButton>
              <SignUpButton mode="modal">
                <button className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-sm font-bold rounded-full transition-all text-white shadow-lg shadow-indigo-500/20">
                  Daftar
                </button>
              </SignUpButton>
            </div>
          </SignedOut>
          <SignedIn>
            <UserButton appearance={{ elements: { userButtonAvatarBox: "w-10 h-10 border-2 border-white/10" } }} />
          </SignedIn>
        </div>
      </div>

      {/* Main Feed Container */}
      <main className="h-full w-full snap-y snap-mandatory overflow-y-scroll no-scrollbar scroll-smooth">
        {initialPosts.map((post) => (
          <section key={post.id} className="h-screen w-full snap-start relative flex items-center justify-center overflow-hidden">
            {/* Ambient Lighting Effect */}
            <div className="absolute inset-0 z-0">
               {post.mediaType === "video" ? (
                 <video src={post.mediaUrl} className="w-full h-full object-cover blur-[100px] opacity-30 scale-150" muted loop autoPlay />
               ) : (
                 <img src={post.mediaUrl} className="w-full h-full object-cover blur-[100px] opacity-30 scale-150" />
               )}
            </div>

            {/* Media Content Wrapper */}
            <div className="relative z-10 w-full max-w-[450px] aspect-[9/16] bg-zinc-900 rounded-[40px] overflow-hidden shadow-[0_0_100px_rgba(0,0,0,0.8)] border border-white/5 mx-auto">
               <motion.div 
                 initial={{ opacity: 0, scale: 0.95 }}
                 whileInView={{ opacity: 1, scale: 1 }}
                 className="w-full h-full"
               >
                 {post.mediaType === "video" ? (
                    <video
                      src={post.mediaUrl}
                      className="w-full h-full object-cover"
                      loop
                      autoPlay
                      muted
                      playsInline
                    />
                  ) : (
                    <img
                      src={post.mediaUrl}
                      className="w-full h-full object-cover"
                    />
                  )}
               </motion.div>

               {/* UI Overlays */}
               <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/60" />

               {/* Bottom Info Area */}
               <div className="absolute bottom-8 left-6 right-16">
                 <div className="flex items-center gap-3 mb-4">
                   <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500 border-2 border-white/20 p-0.5 shadow-lg">
                      <div className="w-full h-full rounded-full bg-zinc-900 flex items-center justify-center text-xs font-bold">
                        {post.user?.charAt(0).toUpperCase() || "N"}
                      </div>
                   </div>
                   <div>
                     <p className="text-white font-bold text-sm">@{post.user || "anonymous"}</p>
                     {post.context && (
                        <div className="flex items-center gap-1 text-[10px] text-indigo-400 font-bold bg-indigo-500/10 px-2 py-0.5 rounded-full mt-0.5 backdrop-blur-sm w-fit">
                          <Music2 size={10} /> {post.context}
                        </div>
                     )}
                   </div>
                 </div>
                 <p className="text-zinc-200 text-sm line-clamp-2 leading-relaxed drop-shadow-sm">
                   {post.caption || "No caption provided"}
                 </p>
               </div>

               {/* Right Interaction Sidebar */}
               <div className="absolute right-4 bottom-24 flex flex-col items-center gap-6 z-20">
                  <div className="flex flex-col items-center gap-2 group cursor-pointer">
                    <div className="w-12 h-12 glass rounded-full flex items-center justify-center text-white hover:bg-pink-500 hover:text-white transition-all transform active:scale-90 shadow-lg">
                      <Heart size={24} className="fill-none group-hover:fill-current" />
                    </div>
                    <span className="text-[10px] font-bold text-white uppercase tracking-widest">{post.likes || "0"}</span>
                  </div>

                  <div onClick={() => openSidebar(post)} className="flex flex-col items-center gap-2 group cursor-pointer">
                    <div className="w-12 h-12 glass rounded-full flex items-center justify-center text-white hover:bg-white hover:text-black transition-all transform active:scale-90 shadow-lg">
                      <MessageCircle size={24} />
                    </div>
                    <span className="text-[10px] font-bold text-white uppercase tracking-widest">{post.comments?.length || "0"}</span>
                  </div>

                  <div className="flex flex-col items-center gap-2 group cursor-pointer">
                    <div className="w-12 h-12 glass rounded-full flex items-center justify-center text-white hover:bg-blue-500 hover:text-white transition-all transform active:scale-90 shadow-lg">
                      <Share2 size={24} />
                    </div>
                    <span className="text-[10px] font-bold text-white uppercase tracking-widest">Bagikan</span>
                  </div>
               </div>
            </div>
          </section>
        ))}
      </main>

      {/* Floating Plus Button for Upload */}
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setIsUploadOpen(true)}
        className="fixed bottom-10 left-1/2 -translate-x-1/2 z-50 p-5 bg-gradient-to-tr from-indigo-600 to-purple-600 rounded-[24px] text-white shadow-[0_10px_40px_rgba(79,70,229,0.4)] border border-white/20"
      >
        <Plus size={32} />
      </motion.button>

      {/* Global Modals & Sidebars */}
      <UploadModal isOpen={isUploadOpen} onClose={() => setIsUploadOpen(false)} />
      <CommentSidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} post={activePost} />
    </div>
  );
}
