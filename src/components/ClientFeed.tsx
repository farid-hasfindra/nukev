"use client";

import { useState, useRef, useEffect } from "react";
import {
  Home, Compass, Plus, User, Music2, Heart, MessageCircle,
  Share2, Bookmark, MoreHorizontal, Volume2, VolumeX,
  ChevronUp, ChevronDown, Clock, Lock, LogOut
} from "lucide-react";
import { createComment, toggleLike, validateCommentSpoiler } from "@/app/actions";
import {
  UserButton, SignedIn, SignedOut, SignInButton, SignUpButton,
  useUser, useAuth, SignOutButton
} from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import UploadModal from "@/components/UploadModal";
import CommentSidebar from "@/components/CommentSidebar";
import { motion, AnimatePresence } from "framer-motion";

interface Post {
  id: number;
  mediaUrl: string;
  mediaType: string | null;
  caption: string | null;
  context: string | null;
  createdAt: Date | null;
  likes: { userId: string }[];
  likesCount: number;
  profile: {
    username: string | null;
    fullName: string | null;
    avatarUrl: string | null;
    bio: string | null;
  } | null;
  comments: { id: number }[];
}

interface ClientFeedProps {
  initialPosts: Post[];
  currentUserId: string | null;
}

// ── Toast Notification ────────────────────────────────────────────────────────
function Toast({ message, show }: { message: string; show: boolean }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 40 }}
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[200] px-5 py-3 bg-white/15 backdrop-blur-xl border border-white/20 rounded-2xl text-white text-sm font-medium shadow-xl"
        >
          {message}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ── Left Sidebar Nav Item ────────────────────────────────────────────────────
function NavItem({
  icon, label, active = false, onClick, comingSoon = false
}: {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  onClick?: () => void;
  comingSoon?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      title={comingSoon ? "Segera hadir" : undefined}
      className={`relative flex items-center gap-4 w-full px-3 py-3 rounded-xl text-left transition-all group
        ${active
          ? "font-bold text-white bg-white/8"
          : comingSoon
            ? "text-white/30 cursor-not-allowed"
            : "text-[#a0a0a0] hover:text-white hover:bg-white/5 font-medium"
        }`}
    >
      <span className={`transition-transform ${!comingSoon ? "group-hover:scale-110" : ""}`}>
        {icon}
      </span>
      <span className="text-[15px]">{label}</span>
      {comingSoon && (
        <span className="ml-auto flex items-center gap-1 text-[10px] text-white/30 font-medium">
          <Clock size={10} /> Segera
        </span>
      )}
    </button>
  );
}

// ── Action Button with label ──────────────────────────────────────────────────
function ActionBtn({
  icon, label, active, onClick, activeColor = "text-white"
}: {
  icon: React.ReactNode;
  label: string | number;
  active?: boolean;
  onClick?: () => void;
  activeColor?: string;
}) {
  return (
    <motion.button
      whileTap={{ scale: 0.82 }}
      onClick={onClick}
      className="flex flex-col items-center gap-1.5"
    >
      <div className={`w-12 h-12 rounded-full flex items-center justify-center transition-all
        ${active ? "bg-[#FE2C55]/20" : "bg-white/10 hover:bg-white/20"}`}
      >
        <span className={`transition-all ${active ? activeColor : "text-white"}`}>
          {icon}
        </span>
      </div>
      <span className="text-white text-[11px] font-semibold">{label}</span>
    </motion.button>
  );
}

// ── Video Post Card ──────────────────────────────────────────────────────────
function PostCard({
  post, isActive, onOpenComment, onToast, currentUserId
}: {
  post: Post;
  isActive: boolean;
  onOpenComment: (post: Post) => void;
  onToast: (msg: string) => void;
  currentUserId: string | null;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  
  // Real Liked status: check if current user id is in the likes array
  const isInitiallyLiked = post.likes?.some(l => l.userId === currentUserId) ?? false;
  
  const [liked, setLiked] = useState(isInitiallyLiked);
  const [saved, setSaved] = useState(false);
  const [likeCount, setLikeCount] = useState(post.likesCount);
  const [muted, setMuted] = useState(true);
  const [showHeart, setShowHeart] = useState(false);

  useEffect(() => {
    if (isActive && videoRef.current) {
      videoRef.current.play().catch(() => {});
    } else if (videoRef.current) {
      videoRef.current.pause();
    }
  }, [isActive]);

  const handleLike = async () => {
    if (!currentUserId) {
      window.location.href = "/sign-in";
      return;
    }
    
    // Optimistic UI
    if (!liked) setShowHeart(true);
    setLiked(!liked);
    setLikeCount((c) => (liked ? c - 1 : c + 1));
    
    try {
      await toggleLike(post.id);
    } catch (err) {
      // Revert on error
      setLiked(liked);
      setLikeCount(likeCount);
      onToast("Gagal menyimpan like. Coba lagi.");
    }
    
    setTimeout(() => setShowHeart(false), 900);
  };

  const handleSave = () => {
    setSaved(!saved);
    onToast(saved ? "Dihapus dari simpanan" : "✓ Disimpan ke koleksimu");
  };

  const handleShare = async () => {
    const url = `${window.location.origin}/?post=${post.id}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `@${post.profile?.username ?? "nukev"} di Nukev`,
          text: post.caption ?? "Lihat postingan ini di Nukev!",
          url,
        });
      } catch {
        // User cancelled share
      }
    } else {
      await navigator.clipboard.writeText(url);
      onToast("✓ Link disalin ke clipboard!");
    }
  };

  const handleMore = () => {
    onToast("⋯ Menu lebih banyak — Segera hadir");
  };

  const formatCount = (n: number) => {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
    return String(n);
  };

  const username = post.profile?.username ?? "anonymous";
  const displayName = post.profile?.fullName ?? username;
  const avatar = post.profile?.avatarUrl;
  const commentCount = post.comments?.length ?? 0;

  return (
    <div className="relative w-full h-screen snap-start flex items-center justify-center overflow-hidden bg-[#0a0a0a]">
      {/* Ambient Background */}
      <div className="absolute inset-0 z-0 overflow-hidden">
        {post.mediaType === "video" ? (
          <video src={post.mediaUrl} className="w-full h-full object-cover blur-[80px] opacity-35 scale-110" muted loop />
        ) : (
          <img src={post.mediaUrl} alt="" className="w-full h-full object-cover blur-[80px] opacity-35 scale-110" />
        )}
        <div className="absolute inset-0 bg-black/50" />
      </div>

      {/* Main Layout: Media + Actions */}
      <div className="relative z-10 w-full h-full flex items-center justify-center gap-5 px-4">

        {/* Media Card */}
        <div className="relative h-[87vh] aspect-[9/16] max-w-[370px] w-full flex-shrink-0 rounded-2xl overflow-hidden bg-[#1a1a1a] shadow-2xl">

          {/* Double-tap heart burst */}
          <AnimatePresence>
            {showHeart && (
              <motion.div
                key="heart"
                initial={{ scale: 0.4, opacity: 1 }}
                animate={{ scale: 2, opacity: 0 }}
                exit={{}}
                transition={{ duration: 0.7 }}
                className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none"
              >
                <Heart size={80} className="text-white fill-white drop-shadow-2xl" />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Media */}
          {post.mediaType === "video" ? (
            <video
              ref={videoRef}
              src={post.mediaUrl}
              className="w-full h-full object-cover"
              loop
              muted={muted}
              playsInline
              onDoubleClick={handleLike}
            />
          ) : (
            <img
              src={post.mediaUrl}
              alt={post.caption ?? ""}
              className="w-full h-full object-cover"
              onDoubleClick={handleLike}
            />
          )}

          {/* Gradient */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/10 pointer-events-none" />

          {/* Mute toggle */}
          {post.mediaType === "video" && (
            <button
              onClick={() => setMuted(!muted)}
              className="absolute top-4 right-4 z-20 p-2 rounded-full bg-black/50 backdrop-blur-sm hover:bg-black/70 transition-all"
            >
              {muted
                ? <VolumeX size={16} className="text-white" />
                : <Volume2 size={16} className="text-white" />
              }
            </button>
          )}

          {/* Bottom Info */}
          <div className="absolute bottom-0 left-0 right-0 p-5 z-20">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-9 h-9 rounded-full overflow-hidden border-2 border-white/30 flex-shrink-0 bg-gradient-to-br from-[#FE2C55] to-purple-600">
                {avatar
                  ? <img src={avatar} alt={username} className="w-full h-full object-cover" />
                  : <div className="w-full h-full flex items-center justify-center text-white font-bold text-sm">
                      {username.charAt(0).toUpperCase()}
                    </div>
                }
              </div>
              <div>
                <p className="font-bold text-white text-[13px]">@{username}</p>
                <p className="text-white/55 text-[11px]">{displayName}</p>
              </div>
            </div>
            <p className="text-white text-[13px] leading-relaxed line-clamp-3 mb-3">{post.caption}</p>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full bg-white/15 flex items-center justify-center" style={{ animation: "spin 8s linear infinite" }}>
                <Music2 size={8} className="text-white" />
              </div>
              <p className="text-white/65 text-[11px] truncate">{post.context ?? "Original Sound"}</p>
            </div>
          </div>
        </div>

        {/* Right Action Buttons */}
        <div className="flex flex-col items-center gap-4 flex-shrink-0">
          {/* Creator avatar with follow */}
          <div className="relative mb-2">
            <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-white/20 bg-gradient-to-br from-[#FE2C55] to-purple-600">
              {avatar
                ? <img src={avatar} alt={username} className="w-full h-full object-cover" />
                : <div className="w-full h-full flex items-center justify-center text-white font-bold">
                    {username.charAt(0).toUpperCase()}
                  </div>
              }
            </div>
            <button
              onClick={() => onToast("✓ Mengikuti @" + username)}
              className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-5 h-5 bg-[#FE2C55] rounded-full flex items-center justify-center shadow-lg hover:bg-[#ff4d6d] transition-colors"
            >
              <Plus size={12} className="text-white" />
            </button>
          </div>

          {/* Like */}
          <ActionBtn
            icon={<Heart size={26} className={liked ? "fill-[#FE2C55] text-[#FE2C55]" : ""} />}
            label={formatCount(likeCount)}
            active={liked}
            activeColor="text-[#FE2C55]"
            onClick={handleLike}
          />

          {/* Comment */}
          <ActionBtn
            icon={<MessageCircle size={26} />}
            label={commentCount}
            onClick={() => onOpenComment(post)}
          />

          {/* Save / Bookmark */}
          <ActionBtn
            icon={<Bookmark size={26} className={saved ? "fill-yellow-400 text-yellow-400" : ""} />}
            label={saved ? "Tersimpan" : "Simpan"}
            active={saved}
            activeColor="text-yellow-400"
            onClick={handleSave}
          />

          {/* Share */}
          <ActionBtn
            icon={<Share2 size={26} />}
            label="Bagikan"
            onClick={handleShare}
          />

          {/* More */}
          <button
            onClick={handleMore}
            className="w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-all"
          >
            <MoreHorizontal size={22} className="text-white" />
          </button>

          {/* Music disc */}
          <div
            className="w-10 h-10 rounded-full border-2 border-white/30 overflow-hidden bg-gradient-to-br from-[#FE2C55] to-purple-600 flex items-center justify-center shadow-lg mt-1"
            style={{ animation: "spin 8s linear infinite" }}
          >
            <Music2 size={16} className="text-white" />
          </div>
        </div>
      </div>
    </div>
  );
}

// ── MAIN ClientFeed ──────────────────────────────────────────────────────────
export default function ClientFeed({ initialPosts, currentUserId }: ClientFeedProps) {
  const { user, isLoaded } = useUser();
  const router = useRouter();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activePost, setActivePost] = useState<Post | null>(null);
  const [toast, setToast] = useState("");
  const [showToast, setShowToast] = useState(false);
  const feedRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Guard: jika belum login → redirect ke /sign-in
  const handleUploadClick = () => {
    if (!user) {
      router.push("/sign-in");
      return;
    }
    setIsUploadOpen(true);
  };

  const showToastMsg = (msg: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(msg);
    setShowToast(true);
    toastTimerRef.current = setTimeout(() => setShowToast(false), 2500);
  };

  const handleScroll = () => {
    if (!feedRef.current) return;
    const index = Math.round(feedRef.current.scrollTop / window.innerHeight);
    setActiveIndex(index);
  };

  const scrollTo = (dir: "up" | "down") => {
    if (!feedRef.current) return;
    const next = dir === "down" ? activeIndex + 1 : activeIndex - 1;
    if (next < 0 || next >= initialPosts.length) return;
    feedRef.current.scrollTo({ top: next * window.innerHeight, behavior: "smooth" });
  };

  const openComment = (post: Post) => {
    setActivePost(post);
    setIsSidebarOpen(true);
  };


  // Konten untuk area feed (bisa kosong atau ada postingan)
  const feedContent = initialPosts.length === 0 ? (
    <div className="h-full flex flex-col items-center justify-center gap-8 px-6">
      {/* Animated empty illustration */}
      <div className="relative">
        <div className="w-28 h-28 rounded-full bg-white/4 border border-white/8 flex items-center justify-center text-5xl animate-[float_4s_ease-in-out_infinite]">
          📭
        </div>
        <div className="absolute -top-1 -right-1 w-8 h-8 bg-[#FE2C55] rounded-full flex items-center justify-center shadow-lg shadow-[#FE2C55]/30">
          <span className="text-white text-xs font-bold">0</span>
        </div>
      </div>

      <div className="text-center max-w-sm">
        <h2 className="text-2xl font-bold text-white mb-3">Feed masih kosong</h2>
        <p className="text-[#a0a0a0] text-sm leading-relaxed">
          Belum ada konten yang diunggah. Jadilah kreator pertama di <span className="text-[#FE2C55] font-semibold">NukeV</span>!
        </p>
      </div>

      <button
        onClick={handleUploadClick}
        className="flex items-center gap-2 px-8 py-3.5 bg-[#FE2C55] hover:bg-[#ff4d6d] text-white font-bold rounded-2xl transition-all shadow-[0_8px_30px_rgba(254,44,85,0.35)] hover:shadow-[0_8px_40px_rgba(254,44,85,0.5)] hover:-translate-y-0.5"
      >
        <Plus size={20} />
        Unggah Konten Pertama
      </button>

      {/* Tips */}
      <div className="grid grid-cols-3 gap-3 w-full max-w-md mt-2">
        {[
          { icon: "📸", label: "Upload Foto" },
          { icon: "🎬", label: "Upload Video" },
          { icon: "💬", label: "Komentari" },
        ].map((item) => (
          <div key={item.label} className="flex flex-col items-center gap-2 p-4 bg-white/4 rounded-2xl border border-white/6 text-center">
            <span className="text-2xl">{item.icon}</span>
            <span className="text-white/50 text-xs font-medium">{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  ) : null;

  return (
    <div className="h-screen w-full flex bg-[#121212] overflow-hidden">

      {/* ══ LEFT SIDEBAR ═══════════════════════════════════════════════════ */}
      <aside className="w-[240px] flex-shrink-0 h-full flex flex-col py-6 px-4 border-r border-white/5 bg-[#121212]">
        {/* Logo */}
        <div className="px-3 mb-8">
          <h1 className="text-2xl font-black tracking-tight">
            <span className="text-[#FE2C55]">Nuke</span>
            <span className="text-white">V</span>
          </h1>
        </div>

        {/* Nav */}
        <nav className="flex flex-col gap-1">
          <NavItem icon={<Home size={22} />} label="Beranda" active />
          <NavItem
            icon={<Compass size={22} />}
            label="Explore"
            comingSoon
          />
          <NavItem
            icon={<Plus size={22} />}
            label="Upload"
            onClick={handleUploadClick}
          />
          <NavItem
            icon={<User size={22} />}
            label="Profil"
            comingSoon
          />
        </nav>

        <div className="my-6 border-t border-white/5" />

        {/* Auth */}
        <div className="flex flex-col gap-3 px-1">
          <SignedOut>
            <p className="text-[#a0a0a0] text-sm leading-relaxed px-2">
              Masuk untuk menyukai, mengomentari, dan mengikuti kreator favorit.
            </p>
            <SignInButton mode="modal">
              <button className="w-full py-2.5 border border-[#FE2C55] text-[#FE2C55] font-bold rounded-xl hover:bg-[#FE2C55]/10 transition-all text-sm">
                Masuk
              </button>
            </SignInButton>
            <SignUpButton mode="modal">
              <button className="w-full py-2.5 bg-[#FE2C55] hover:bg-[#ff4d6d] text-white font-bold rounded-xl transition-all text-sm">
                Daftar
              </button>
            </SignUpButton>
          </SignedOut>
          <SignedIn>
            {/* Info Akun */}
            <div className="flex items-center gap-3 px-2 py-1">
              <UserButton appearance={{ elements: { userButtonAvatarBox: "w-9 h-9 flex-shrink-0" } }} />
              <div className="min-w-0 flex-1">
                <p className="text-white font-semibold text-sm truncate">
                  {user?.username ?? user?.firstName ?? "Pengguna"}
                </p>
                <p className="text-[#a0a0a0] text-xs truncate">
                  {user?.emailAddresses[0]?.emailAddress}
                </p>
              </div>
            </div>

            {/* Tombol Keluar */}
            <SignOutButton redirectUrl="/">
              <button className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-left transition-all text-red-400 hover:text-red-300 hover:bg-red-500/10 font-medium text-sm group mt-1">
                <LogOut size={18} className="flex-shrink-0 group-hover:translate-x-0.5 transition-transform" />
                <span>Keluar</span>
              </button>
            </SignOutButton>
          </SignedIn>
        </div>

        {/* Scroll nav counter */}
        <div className="mt-auto">
          <div className="border-t border-white/5 pt-4 flex items-center justify-center gap-3">
            <button
              onClick={() => scrollTo("up")}
              disabled={activeIndex === 0}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-25 disabled:cursor-not-allowed transition-all"
            >
              <ChevronUp size={18} className="text-white" />
            </button>
            <span className="text-white/40 text-xs tabular-nums">
              {activeIndex + 1} / {initialPosts.length}
            </span>
            <button
              onClick={() => scrollTo("down")}
              disabled={activeIndex === initialPosts.length - 1}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-25 disabled:cursor-not-allowed transition-all"
            >
              <ChevronDown size={18} className="text-white" />
            </button>
          </div>
        </div>
      </aside>

      {/* ══ CENTER FEED ════════════════════════════════════════════════════ */}
      <main
        ref={feedRef}
        onScroll={handleScroll}
        className="flex-1 h-full overflow-y-scroll snap-y snap-mandatory no-scrollbar"
      >
        {feedContent}
        {initialPosts.map((post, i) => (
          <PostCard
            key={post.id}
            post={post}
            isActive={i === activeIndex}
            onOpenComment={openComment}
            onToast={showToastMsg}
            currentUserId={currentUserId}
          />
        ))}
      </main>

      {/* Upload FAB */}
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={handleUploadClick}
        className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-5 py-3 bg-[#FE2C55] hover:bg-[#ff4d6d] text-white font-bold rounded-2xl shadow-[0_8px_30px_rgba(254,44,85,0.4)] transition-all"
      >
        {user ? <Plus size={20} /> : <Lock size={18} />}
        <span className="text-sm">{user ? "Upload" : "Login dulu"}</span>
      </motion.button>

      {/* Toast Notification */}
      <Toast message={toast} show={showToast} />

      {/* Modals */}
      <UploadModal isOpen={isUploadOpen} onClose={() => setIsUploadOpen(false)} />
      <CommentSidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} post={activePost} />
    </div>
  );
}
