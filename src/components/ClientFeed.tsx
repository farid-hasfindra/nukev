"use client";

import { useState, useRef, useEffect } from "react";
import {
  Home, Compass, Plus, User, Music2, Heart, MessageCircle,
  Share2, Bookmark, MoreHorizontal, Volume2, VolumeX,
  ChevronUp, ChevronDown, ChevronRight, Clock, Lock, LogOut, Play, ArrowRight
} from "lucide-react";
import { createComment, toggleLike, validateCommentSpoiler, toggleBookmark, setFoldersForBookmark, getFolders } from "@/app/actions";
import { BookmarkFolderModal, BookmarkFolder } from "./BookmarkFolderModal";
import {
  UserButton, SignedIn, SignedOut, SignInButton, SignUpButton,
  useUser, useAuth, SignOutButton
} from "@clerk/nextjs";
import { useRouter, useSearchParams } from "next/navigation";
import UploadModal from "@/components/UploadModal";
import CommentSidebar from "@/components/CommentSidebar";
import OnboardingModal from "@/components/OnboardingModal";
import FollowButton from "@/components/FollowButton";
import { getMe } from "@/app/actions";
import { motion, AnimatePresence } from "framer-motion";

interface Post {
  id: number;
  mediaUrl: string;
  mediaType: string | null;
  caption: string | null;
  context: string | null;
  isMovie: boolean;
  movieTitle: string | null;
  movieSynopsis: string | null;
  createdAt: Date | null;
  likes: { userId: string }[];
  likesCount: number;
  profile: {
    id: string;
    username: string | null;
    fullName: string | null;
    avatarUrl: string | null;
    bio: string | null;
    followers: { followerId: string }[];
  } | null;
  comments: { id: number }[];
  bookmarks: { folderId: number | null, userId: string }[];
}

interface ClientFeedProps {
  initialPosts: Post[];
  currentUserId: string | null;
  initialFolders: BookmarkFolder[];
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
        ${active ? "bg-[#FACC15]/20" : "bg-white/10 hover:bg-white/20"}`}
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
  post, isActive, onOpenComment, onToast, currentUserId,
  onOpenFolderModal, onToggleBookmark, isDemoMode = false
}: {
  post: Post;
  isActive: boolean;
  onOpenComment: (post: Post) => void;
  onToast: (msg: string) => void;
  currentUserId: string | null;
  onOpenFolderModal: (postId: number) => void;
  onToggleBookmark: (postId: number, nowSaved: boolean) => void;
  isDemoMode?: boolean;
}) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  
  const isInitiallyLiked = post.likes?.some(l => l.userId === currentUserId) ?? false;
  const isInitiallySaved = post.bookmarks?.some(b => b.userId === currentUserId) ?? false;
  
  const [liked, setLiked] = useState(isInitiallyLiked);
  const [saved, setSaved] = useState(isInitiallySaved);
  const [showSaveTooltip, setShowSaveTooltip] = useState(false);
  const hideTooltipTimer = useRef<NodeJS.Timeout | null>(null);

  const [likeCount, setLikeCount] = useState(post.likesCount);

  // Sync state with props (crucial for login/logout and prop updates)
  useEffect(() => {
    setLiked(post.likes?.some(l => l.userId === currentUserId) ?? false);
    setSaved(post.bookmarks?.some(b => b.userId === currentUserId) ?? false);
    setLikeCount(post.likesCount);
  }, [post.id, currentUserId, post.likes, post.bookmarks, post.likesCount]);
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
    if (!currentUserId && !isDemoMode) {
      router.push("/sign-in");
      return;
    }
    
    // Optimistic UI
    if (!liked) setShowHeart(true);
    setLiked(!liked);
    setLikeCount((c) => (liked ? c - 1 : c + 1));
    
    if (isDemoMode) {
      // Mock like in localStorage
      const localLikes = JSON.parse(localStorage.getItem("nukev_demo_likes") || "[]");
      if (!liked) {
        localStorage.setItem("nukev_demo_likes", JSON.stringify([...localLikes, { postId: post.id }]));
      } else {
        localStorage.setItem("nukev_demo_likes", JSON.stringify(localLikes.filter((l: any) => l.postId !== post.id)));
      }
      setTimeout(() => setShowHeart(false), 900);
      return;
    }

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
    if (!currentUserId && !isDemoMode) {
      router.push("/sign-in");
      return;
    }

    const unSave = saved;
    setSaved(!unSave);
    
    if (!unSave) { // Just saved
      setShowSaveTooltip(true);
      if (hideTooltipTimer.current) clearTimeout(hideTooltipTimer.current);
      hideTooltipTimer.current = setTimeout(() => {
        setShowSaveTooltip(false);
      }, 4000);
    } else {
      setShowSaveTooltip(false);
      onToast("Dihapus dari simpanan");
    }

    onToggleBookmark(post.id, !unSave);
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
              <div className="w-9 h-9 rounded-full overflow-hidden border-2 border-white/30 flex-shrink-0 bg-gradient-to-br from-[#FACC15] to-purple-600">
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
            <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-white/20 bg-gradient-to-br from-[#FACC15] to-purple-600">
              {avatar
                ? <img src={avatar} alt={username} className="w-full h-full object-cover" />
                : <div className="w-full h-full flex items-center justify-center text-white font-bold">
                    {username.charAt(0).toUpperCase()}
                  </div>
              }
            </div>
            {post.profile && currentUserId !== post.profile.id && (
              <FollowButton 
                userId={post.profile.id} 
                isFollowing={post.profile.followers.some(f => f.followerId === currentUserId)} 
              />
            )}
          </div>

          {/* Like */}
          <ActionBtn
            icon={<Heart size={26} className={liked ? "fill-[#FACC15] text-[#FACC15]" : ""} />}
            label={formatCount(likeCount)}
            active={liked}
            activeColor="text-[#FACC15]"
            onClick={handleLike}
          />

          {/* Comment */}
          <ActionBtn
            icon={<MessageCircle size={26} />}
            label={commentCount}
            onClick={() => onOpenComment(post)}
          />

          {/* Save / Bookmark */}
          <div className="relative">
            <ActionBtn
              icon={<Bookmark size={26} className={saved ? "fill-yellow-400 text-yellow-400" : ""} />}
              label={saved ? "Tersimpan" : "Simpan"}
              active={saved}
              activeColor="text-yellow-400"
              onClick={handleSave}
            />
            {/* Tooltip Simpan Dimana */}
            <AnimatePresence>
              {showSaveTooltip && (
                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="absolute right-full top-1/2 -translate-y-1/2 mr-3 whitespace-nowrap bg-[#121212] border border-white/20 text-white px-3 py-2 rounded-xl shadow-[0_0_20px_rgba(0,0,0,0.8)] cursor-pointer hover:bg-[#2a2a2a] hover:scale-105 transition-all z-50 flex flex-col gap-1"
                  onClick={() => {
                    setShowSaveTooltip(false);
                    onOpenFolderModal(post.id);
                  }}
                >
                  <span className="text-[11px] text-gray-400 font-medium">Disimpan ke Tonton Nanti</span>
                  <span className="text-sm font-black flex items-center gap-1 text-[#FACC15]">Simpan dimana? <ChevronRight size={14} className="mt-0.5" /></span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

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
            className="w-10 h-10 rounded-full border-2 border-white/30 overflow-hidden bg-gradient-to-br from-[#FACC15] to-purple-600 flex items-center justify-center shadow-lg mt-1"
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
export default function ClientFeed({ initialPosts, currentUserId, initialFolders }: ClientFeedProps) {
  const { user, isLoaded } = useUser();
  const router = useRouter();
  
  // ── Demo State ───────────────────────────────────────────────────────────
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [posts, setPosts] = useState<Post[]>(initialPosts);
  const [folders, setFolders] = useState<BookmarkFolder[]>(initialFolders);
  const [activeIndex, setActiveIndex] = useState(0);

  // Auto-clear demo mode if a real user session is detected
  useEffect(() => {
    if (isLoaded && user && isDemoMode) {
      localStorage.removeItem("nukev_demo_mode");
      localStorage.removeItem("nukev_demo_likes");
      localStorage.removeItem("nukev_demo_folders");
      localStorage.removeItem("nukev_demo_bookmarks");
      localStorage.removeItem("nukev_demo_posts");
      setIsDemoMode(false);
    }
  }, [isLoaded, user, isDemoMode]);

  // Sync isDemoMode with localStorage

  useEffect(() => {
    const demo = localStorage.getItem("nukev_demo_mode") === "true";
    if (demo) {
      setIsDemoMode(true);
      // Load local changes if any
      const localLikes = JSON.parse(localStorage.getItem("nukev_demo_likes") || "[]");
      const localFolders = JSON.parse(localStorage.getItem("nukev_demo_folders") || "[]");
      const localBookmarks = JSON.parse(localStorage.getItem("nukev_demo_bookmarks") || "[]");
      const localPosts = JSON.parse(localStorage.getItem("nukev_demo_posts") || "[]");
      
      setFolders(localFolders.length > 0 ? localFolders : initialFolders);
      
      // Setup initial posts with demo local posts
      let newPosts = [...localPosts, ...initialPosts];

      // Merge likes into posts for demo
      if (localLikes.length > 0) {
        newPosts = newPosts.map(p => ({
          ...p,
          likes: [...(p.likes || []), ...localLikes.filter((l: any) => l.postId === p.id).map((l: any) => ({ userId: "demo-user" }))],
          likesCount: (p.likesCount || 0) + localLikes.filter((l: any) => l.postId === p.id).length
        }));
      }
      setPosts(newPosts);
    }
  }, []);

  // Listen for new demo posts from UploadModal without reloading (so Blob URLs are preserved)
  useEffect(() => {
    const handleLocalDemoPost = (e: Event) => {
      const customEvent = e as CustomEvent;
      setPosts(prev => [customEvent.detail, ...prev]);
      setActiveIndex(0);
      setActivePostId(customEvent.detail.id);
      if (feedRef.current) {
        feedRef.current.scrollTo({ top: 0, behavior: "smooth" });
      }
    };
    window.addEventListener("demoNewPost", handleLocalDemoPost);
    return () => window.removeEventListener("demoNewPost", handleLocalDemoPost);
  }, []);


  // Sync state with props when data changes (e.g., login/logout)
  // This cleans up data residues (likes, bookmarks) after sign out.
  useEffect(() => {
    if (!isDemoMode) {
      setPosts(initialPosts);
      setFolders(initialFolders);
    }
  }, [initialPosts, initialFolders, currentUserId, isDemoMode]);

  const handleEnterDemoMode = () => {
    localStorage.setItem("nukev_demo_mode", "true");
    setIsDemoMode(true);
    showToastNotif("Mode Demo Aktif! Selamat mencoba.");
  };

  const clearDemoMode = () => {
    localStorage.removeItem("nukev_demo_mode");
    localStorage.removeItem("nukev_demo_likes");
    localStorage.removeItem("nukev_demo_folders");
    localStorage.removeItem("nukev_demo_bookmarks");
    localStorage.removeItem("nukev_demo_posts");
    window.location.reload();
  };

  
  // Modal states
  const [activeFolderModalPostId, setActiveFolderModalPostId] = useState<number | null>(null);
  
  const refreshFolders = async () => {
    const newFolders = await getFolders();
    setFolders(newFolders);
  };

  const [activePostId, setActivePostId] = useState<number | null>(initialPosts[0]?.id || null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeCommentPostId, setActiveCommentPostId] = useState<number | null>(null);
  const [toast, setToast] = useState("");
  const [showToast, setShowToast] = useState(false);
  const feedRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchParams = useSearchParams();

  // ── Profil & Onboarding ──────────────────────────────────────────────────
  const [me, setMe] = useState<any>(null);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);

  useEffect(() => {
    if (user && !isDemoMode) {
      getMe().then(data => {
        setMe(data);
        if (data && !data.onboarded) {
          setIsOnboardingOpen(true);
        }
      });
    }
  }, [user, isDemoMode]);

  // Auto-scroll ke post tertentu jika ada query ?post=ID (navigasi dari halaman Koleksi)
  useEffect(() => {
    const postIdParam = searchParams.get("post");
    if (!postIdParam || !feedRef.current) return;
    const targetPostId = parseInt(postIdParam, 10);
    const targetIndex = posts.findIndex(p => p.id === targetPostId);
    if (targetIndex >= 0) {
      // Tunggu sebentar agar feed selesai render
      setTimeout(() => {
        feedRef.current?.scrollTo({ top: targetIndex * window.innerHeight, behavior: "smooth" });
        setActiveIndex(targetIndex);
        setActivePostId(posts[targetIndex]?.id ?? null);
      }, 300);
    }
  }, [searchParams]);

  // Guard: jika belum login → redirect ke /sign-in (Bypass jika Demo)
  const handleUploadClick = () => {
    if (!user && !isDemoMode) {
      router.push("/sign-in");
      return;
    }
    setIsUploadOpen(true);
  };

  const showToastNotif = (msg: string) => {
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
    setActiveCommentPostId(post.id);
    setIsSidebarOpen(true);
  };

  const handleAddDemoComment = (postId: number, text: string, isSpoiler: boolean, reason: string, parentId?: number) => {
    setPosts(prev => prev.map(p => {
      if (p.id === postId) {
        const newComment = {
          id: Math.random(),
          text,
          isSpoiler,
          reason,
          parentId,
          createdAt: new Date(),
        };
        return { ...p, comments: [newComment, ...p.comments] };
      }
      return p;
    }));
  };

  const handleAddDemoFolder = (name: string, parentId: number | null) => {
    const newFolder = {
      id: Math.floor(Math.random() * 1000000),
      name,
      parentId,
      createdAt: new Date().toISOString()
    };
    const updatedFolders = [...folders, newFolder];
    setFolders(updatedFolders);
    localStorage.setItem("nukev_demo_folders", JSON.stringify(updatedFolders));
    showToastNotif(`Folder "${name}" berhasil dibuat!`);
  };

  const handleSaveDemoSelections = async (postId: number, folderIds: (number | null)[]) => {
    // bookmarks in Demo: [{ postId, folderId, userId: 'demo' }]
    const localBookmarks = JSON.parse(localStorage.getItem("nukev_demo_bookmarks") || "[]");
    
    // Filter out old bookmarks for this post
    const otherBookmarks = localBookmarks.filter((b: any) => b.postId !== postId);
    
    // Add new ones
    const newBookmarks = folderIds.map(fId => ({
      postId,
      folderId: fId,
      userId: "demo-user"
    }));
    
    const updatedAllBookmarks = [...otherBookmarks, ...newBookmarks];
    localStorage.setItem("nukev_demo_bookmarks", JSON.stringify(updatedAllBookmarks));
    
    // Update local state for immediate feedback
    setPosts(prev => prev.map(p => {
      if (p.id === postId) {
        return { ...p, bookmarks: newBookmarks };
      }
      return p;
    }));
    
    showToastNotif("Berhasil disimpan!");
  };
  
  const derivedActivePost = posts.find(p => p.id === activeCommentPostId) || null;


  // Konten untuk area feed (bisa kosong atau ada postingan)
  const feedContent = posts.length === 0 ? (
    <div className="h-full flex flex-col items-center justify-center gap-8 px-6">
      {/* Animated empty illustration */}
      <div className="relative">
        <div className="w-28 h-28 rounded-full bg-white/4 border border-white/8 flex items-center justify-center text-5xl animate-[float_4s_ease-in-out_infinite]">
          📭
        </div>
        <div className="absolute -top-1 -right-1 w-8 h-8 bg-[#FACC15] rounded-full flex items-center justify-center shadow-lg shadow-[#FACC15]/30">
          <span className="text-white text-xs font-bold">0</span>
        </div>
      </div>

      <div className="text-center max-w-sm">
        <h2 className="text-2xl font-bold text-white mb-3">Feed masih kosong</h2>
        <p className="text-[#a0a0a0] text-sm leading-relaxed">
        </p>
      </div>
    </div>
  ) : null;

  return (
    <div className="h-screen w-full flex bg-[#121212] overflow-hidden">

      {/* ══ LEFT SIDEBAR ═══════════════════════════════════════════════════ */}
      <aside className="w-[240px] flex-shrink-0 h-full flex flex-col py-6 px-4 border-r border-white/5 bg-[#121212]">
        {/* Logo */}
        <div className="px-3 mb-8 mt-4 flex items-center justify-center select-none">
          <img 
            src="/nukev-logo.png" 
            alt="NukeV Logo" 
            className="w-[200px] h-auto object-contain cursor-pointer hover:scale-[1.05] transition-transform" 
          />
        </div>


        {/* Nav */}
        <nav className="flex flex-col gap-1">
          <NavItem icon={<Home size={22} />} label="Beranda" active onClick={() => router.push("/")} />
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
            icon={<Bookmark size={22} />}
            label="Koleksi"
            onClick={() => {
              if (!user && !isDemoMode) {
                router.push("/sign-in");
                return;
              }
              router.push("/saved");
            }}
          />
          <NavItem
            icon={<User size={22} />}
            label="Profil"
            onClick={() => {
              if (!user && !isDemoMode) {
                router.push("/sign-in");
                return;
              }
              if (isDemoMode) {
                showToastNotif("Fitur Profil dinonaktifkan di Mode Demo.");
                return;
              }
              router.push("/profile");
            }}
          />
        </nav>

        <div className="my-6 border-t border-white/5" />

        {/* Auth */}
        <div className="flex flex-col gap-3 px-1">
          <SignedOut>
            <div className="bg-white/5 border border-white/10 rounded-[32px] p-5 mb-2 backdrop-blur-md">
              <p className="text-white/40 text-[11px] font-black leading-relaxed uppercase tracking-widest mb-4">
                Bergabung dengan Nukev
              </p>
              <div className="space-y-3">
                <SignInButton mode="modal">
                  <button className="w-full py-3.5 bg-[#FACC15] text-black font-black rounded-2xl hover:bg-[#FDE047] hover:scale-[1.02] active:scale-95 transition-all text-xs uppercase tracking-wider shadow-[0_10px_20px_rgba(250,204,21,0.2)]">
                    Masuk Sekarang
                  </button>
                </SignInButton>
                <button 
                  onClick={handleEnterDemoMode}
                  className="w-full py-3 text-white/30 hover:text-white transition-all text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2"
                >
                  <Play size={10} className="fill-current" /> Coba Mode Demo
                </button>
              </div>
            </div>
          </SignedOut>
          <SignedIn>
            <div className="group relative">
              <div className="absolute -inset-0.5 bg-gradient-to-r from-[#FACC15]/30 to-transparent rounded-[26px] blur opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative flex items-center justify-between p-3.5 bg-white/5 border border-white/10 rounded-[28px] hover:bg-white/10 transition-all backdrop-blur-md">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="relative flex-shrink-0">
                    <UserButton 
                      afterSignOutUrl="/"
                      appearance={{
                        elements: {
                          avatarBox: "w-11 h-11 rounded-2xl border-2 border-[#1A1A1A] hover:scale-105 transition-transform",
                          userButtonTrigger: "focus:shadow-none",
                          userButtonPopoverCard: "bg-[#1A1A1A] border border-white/10 shadow-2xl rounded-3xl",
                        }
                      }}
                    />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-white font-black text-[11px] truncate tracking-tight">
                      {user?.fullName || user?.username || "Akun Saya"}
                    </span>
                    <span className="text-white/30 text-[10px] font-bold">
                      @{user?.username || "user"}
                    </span>
                  </div>
                </div>
                <div className="p-2 text-white/20 hover:text-[#FACC15] transition-colors cursor-pointer mr-1 active:scale-90 flex-shrink-0">
                  <SignOutButton>
                    <ArrowRight size={20} />
                  </SignOutButton>
                </div>
              </div>
            </div>
            {isDemoMode && (
              <button 
                onClick={clearDemoMode}
                className="w-full mt-3 py-2 text-xs text-red-400 hover:text-red-300 font-medium transition-colors"
              >
                Keluar Mode Demo
              </button>
            )}
          </SignedIn>
          {isDemoMode && !user && (
            <button 
              onClick={clearDemoMode}
              className="w-full mt-1 py-2 text-[11px] text-red-400 hover:text-red-300 font-medium transition-colors flex items-center justify-center gap-1"
            >
              <LogOut size={12} /> Keluar Mode Demo
            </button>
          )}
        </div>

        {/* Footer spacer */}
        <div className="mt-auto" />
      </aside>

      {/* ══ MAIN FEED AREA ══════════════════════════════════════════════════ */}
      <main className="flex-1 h-full relative border-r border-white/5">
        
        {/* Feed Content */}

        <div
          ref={feedRef}
          onScroll={handleScroll}
          className="h-full overflow-y-scroll snap-y snap-mandatory hide-scrollbar"
        >
          {feedContent}
          {posts.map((post, i) => (
            <PostCard
              key={post.id}
              post={post}
              isActive={i === activeIndex}
              onOpenComment={openComment}
              onToast={showToastNotif}
              currentUserId={currentUserId}
              onOpenFolderModal={setActiveFolderModalPostId}
              onToggleBookmark={function(postId, nowSaved) {
                setPosts(function(prev) {
                  return prev.map(function(p) {
                    if (p.id === postId) {
                      const newBookmarks = nowSaved 
                        ? [...p.bookmarks, { folderId: null, userId: currentUserId || "demo-user" }]
                        : p.bookmarks.filter(b => b.userId !== (currentUserId || "demo-user"));
                      return { ...p, bookmarks: newBookmarks };
                    }
                    return p;
                  });
                });
              }}
              isDemoMode={isDemoMode}
            />
          ))}
        </div>
      </main>

      {/* Demo Status Control (Bottom Right) */}
      <div className="fixed bottom-6 right-6 z-50">
        {isDemoMode && (
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="bg-[#FACC15] px-4 py-2.5 rounded-2xl flex items-center gap-3 shadow-[0_8px_32px_rgba(250,204,21,0.4)] border border-white/20"
          >
            <div className="flex items-center gap-2 text-black font-black text-[11px] tracking-widest uppercase">
              <div className="w-2 h-2 bg-black rounded-full animate-pulse" />
              Demo Mode
            </div>
            <div className="w-[1px] h-4 bg-black/20" />
            <button 
              onClick={clearDemoMode}
              className="text-black text-[11px] font-bold hover:underline transition-all uppercase"
            >
              Exit
            </button>
          </motion.div>
        )}
      </div>

      {/* Toast Notification */}
      <Toast message={toast} show={showToast} />

      {/* Modals */}
      <UploadModal isOpen={isUploadOpen} onClose={() => setIsUploadOpen(false)} />
      
      <CommentSidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        post={derivedActivePost}
        isDemoMode={isDemoMode}
        onAddDemoComment={handleAddDemoComment}
        currentUserId={currentUserId}
      />

      <BookmarkFolderModal
        isOpen={activeFolderModalPostId !== null}
        onClose={() => setActiveFolderModalPostId(null)}
        folders={folders}
        selectedFolderIds={activeFolderModalPostId ? (posts.find(p => p.id === activeFolderModalPostId)?.bookmarks.filter(b => b.userId === (currentUserId || "demo-user")).map(b => b.folderId) || []) : []}
        onSaveSelections={async (selectionIds) => {
          if (isDemoMode) {
            await handleSaveDemoSelections(activeFolderModalPostId!, selectionIds);
          } else {
            await setFoldersForBookmark(activeFolderModalPostId!, selectionIds);
          }
          await refreshFolders();
        }}
        refreshFolders={refreshFolders}
        isDemoMode={isDemoMode}
        onAddDemoFolder={handleAddDemoFolder}
      />

      {user && me && (
        <OnboardingModal 
          isOpen={isOnboardingOpen} 
          onClose={() => setIsOnboardingOpen(false)} 
          currentUsername={me.username || ""} 
        />
      )}
    </div>
  );
}
