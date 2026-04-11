"use client";

import { useState, useTransition, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bookmark, Folder, FolderOpen, Home, ChevronRight, ChevronDown,
  Play, Clock, ArrowLeft, ArrowRight, ArrowUp, Film, FolderPlus, X, Check,
  MoreVertical, Trash, Edit2, Copy, Share2
} from "lucide-react";
import { 
  createFolder, deleteFolder, updateFolderName, duplicateFolder 
} from "@/app/actions";

type Post = {
  id: number;
  mediaUrl: string;
  mediaType: string | null;
  caption: string | null;
  likesCount: number;
  createdAt: Date | null;
  profile: { username: string | null; avatarUrl: string | null } | null;
  likes: { userId: string }[];
  comments: { id: number }[];
};

type FolderItem = {
  id: number;
  name: string;
  parentId: number | null;
  userId?: string;
};

type BookmarkItem = {
  id: number;
  postId: number;
  folderId: number | null;
  post: Post | null;
  folder: FolderItem | null;
};

interface Props {
  userId: string;
  folders: FolderItem[];
  bookmarks: BookmarkItem[];
}

// ─── Helper functions ─────────────────────────────────────────────────────────

function getRootFolders(folders: FolderItem[]): FolderItem[] {
  return folders.filter(function(f) { return f.parentId === null; });
}

function getChildren(folders: FolderItem[], parentId: number): FolderItem[] {
  return folders.filter(function(f) { return f.parentId === parentId; });
}

function getPostsForFolder(bookmarks: BookmarkItem[], folderId: number | null): Post[] {
  return bookmarks
    .filter(function(b) { return b.folderId === folderId && b.post !== null; })
    .map(function(b) { return b.post as Post; });
}

function countInFolder(bookmarks: BookmarkItem[], folderId: number): number {
  return bookmarks.filter(function(b) { return b.folderId === folderId; }).length;
}

function getFolderPath(folders: FolderItem[], folderId: number): string {
  const path: string[] = [];
  let current: FolderItem | undefined = folders.find(f => f.id === folderId);
  while (current) {
    path.unshift(current.name);
    const parentId = current.parentId;
    current = folders.find(f => f.id === parentId);
  }
  return "Koleksi / " + path.join(" / ");
}

function getBreadcrumbs(folders: FolderItem[], folderId: number): FolderItem[] {
  const breadcrumbs: FolderItem[] = [];
  let current: FolderItem | undefined = folders.find(f => f.id === folderId);
  while (current) {
    breadcrumbs.unshift(current);
    const parentId = current.parentId;
    current = folders.find(f => f.id === parentId);
  }
  return breadcrumbs;
}

// ─── Recursive Folder Tree Item ───────────────────────────────────────────────

function FolderTreeItem({
  folder, folders, bookmarks, activeFolderId, setActiveFolderId, depth,
  isDemoMode, setFolders, setBookmarks
}: {
  folder: FolderItem;
  folders: FolderItem[];
  bookmarks: BookmarkItem[];
  activeFolderId: number | "watch-later";
  setActiveFolderId: (id: number | "watch-later") => void;
  depth: number;
  isDemoMode: boolean;
  setFolders: (folders: FolderItem[]) => void;
  setBookmarks: (bookmarks: BookmarkItem[]) => void;
}) {
  const router = useRouter();
  const children = getChildren(folders, folder.id);
  const hasChildren = children.length > 0;
  const [expanded, setExpanded] = useState(false);
  
  // Auto-expand if active folder is a descendant
  useEffect(() => {
    if (activeFolderId !== "watch-later") {
      const path = getBreadcrumbs(folders, activeFolderId);
      const isAncestor = path.some(f => f.id === folder.id);
      if (isAncestor) setExpanded(true);
    }
  }, [activeFolderId, folder.id, folders]);

  const isActive = activeFolderId === folder.id;
  const count = countInFolder(bookmarks, folder.id);
  const fullPath = getFolderPath(folders, folder.id);

  // States untuk Menu & Editing
  const [showMenu, setShowMenu] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0 });
  const [isEditing, setIsEditing] = useState(false);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  
  const [editName, setEditName] = useState(folder.name);
  const [isPending, startTransition] = useTransition();
  const [duplicateMode, setDuplicateMode] = useState<null | "choice">(null);
  const [isCreatingSub, setIsCreatingSub] = useState(false);
  const [newSubName, setNewSubName] = useState("");

  function handleCreateSub() {
    if (!newSubName.trim()) return;

    if (isDemoMode) {
      const newFolder: FolderItem = {
        id: Date.now(),
        name: newSubName.trim(),
        parentId: folder.id,
        userId: "demo-user"
      };
      const updatedFolders = [...folders, newFolder];
      localStorage.setItem("nukev_demo_folders", JSON.stringify(updatedFolders));
      setFolders(updatedFolders);
      setNewSubName("");
      setIsCreatingSub(false);
      return;
    }

    startTransition(async function() {
      await createFolder(newSubName.trim(), folder.id);
      setNewSubName("");
      setIsCreatingSub(false);
      router.refresh();
    });
  }

  function handleFolderOpenMenu(e: React.MouseEvent) {
    e.stopPropagation();
    if (menuBtnRef.current) {
      const rect = menuBtnRef.current.getBoundingClientRect();
      setMenuPos({ top: rect.top, left: rect.right + 8 });
    }
    setShowMenu(!showMenu);
  }

  function handleFolderClick() {
    if (isEditing) return;
    setActiveFolderId(folder.id);
    if (!expanded) setExpanded(true);
    else if (isActive) setExpanded(false); 
  }

  function handleRename() {
    if (!editName.trim() || editName === folder.name) {
      setIsEditing(false);
      return;
    }

    if (isDemoMode) {
      const updatedFolders = folders.map(function(f) {
        if (f.id === folder.id) return { ...f, name: editName.trim() };
        return f;
      });
      localStorage.setItem("nukev_demo_folders", JSON.stringify(updatedFolders));
      setFolders(updatedFolders);
      setIsEditing(false);
      return;
    }

    startTransition(async function() {
      await updateFolderName(folder.id, editName.trim());
      setIsEditing(false);
      router.refresh();
    });
  }

  function handleDelete() {
    if (confirm("Hapus folder '" + folder.name + "' beserta isinya secara permanen?")) {
      if (isDemoMode) {
        // Recursive delete for demo mode
        const getRecursiveIds = (all: FolderItem[], parentId: number): number[] => {
          const children = all.filter(f => f.parentId === parentId);
          const ids = children.map(c => c.id);
          children.forEach(c => ids.push(...getRecursiveIds(all, c.id)));
          return ids;
        };

        const idsToDelete = [folder.id, ...getRecursiveIds(folders, folder.id)];
        const updatedFolders = folders.filter(f => !idsToDelete.includes(f.id));
        const updatedBookmarks = bookmarks.filter(b => !idsToDelete.includes(b.folderId as number));

        localStorage.setItem("nukev_demo_folders", JSON.stringify(updatedFolders));
        localStorage.setItem("nukev_demo_bookmarks", JSON.stringify(updatedBookmarks));
        
        setFolders(updatedFolders);
        setBookmarks(updatedBookmarks);
        setActiveFolderId("watch-later");
        return;
      }

      startTransition(async function() {
        await deleteFolder(folder.id);
        setActiveFolderId("watch-later");
        router.refresh();
      });
    }
  }

  function handleDuplicate(withContent: boolean) {
    startTransition(async function() {
      await duplicateFolder(folder.id, withContent);
      setDuplicateMode(null);
      router.refresh();
    });
  }

  function handleShare() {
    const url = window.location.origin + "/saved?folder=" + folder.id;
    navigator.clipboard.writeText(url);
    alert("Link folder berhasil disalin!");
    setShowMenu(false);
  }

  return (
    <div className="relative">
      <div
        title={isEditing ? "" : fullPath}
        className={`flex items-center gap-2 px-3 py-2 rounded-xl cursor-pointer transition-all group ${
          isActive
            ? "bg-[#FACC15]/15 border border-[#FACC15]/30"
            : "hover:bg-white/5 border border-transparent"
        }`}
        onClick={handleFolderClick}
      >
        {hasChildren ? (
          <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
            <ChevronDown
              size={12}
              className={"text-gray-500 transition-transform duration-300 " + (expanded ? "" : "-rotate-90")}
            />
          </div>
        ) : (
          <span className="w-4 flex-shrink-0" />
        )}
        
        {isEditing ? (
          <div className="flex-1 flex items-center h-7 mr-2">
            <input
              autoFocus
              className="w-full bg-white/10 outline-none text-xs font-bold text-[#FACC15] px-2 py-1 rounded-lg border border-[#FACC15]/40"
              value={editName}
              onChange={e => setEditName(e.target.value)}
              onBlur={handleRename}
              onKeyDown={e => {
                if (e.key === "Enter") handleRename();
                if (e.key === "Escape") { setIsEditing(false); setEditName(folder.name); }
              }}
            />
          </div>
        ) : (
          <>
            {isActive ? (
              <FolderOpen size={16} className="text-[#FACC15] flex-shrink-0" />
            ) : (
              <Folder size={16} className="text-gray-400 flex-shrink-0" />
            )}
            <span className={"text-sm font-medium truncate flex-1 " + (isActive ? "text-[#FACC15]" : "text-gray-300")}>
              {folder.name}
            </span>
            
            {/* Fixed-width container to prevent layout shifting on hover */}
            <div className="w-8 flex-shrink-0 flex items-center justify-end relative">
              <span className="text-[10px] text-gray-600 tabular-nums group-hover:hidden">{count}</span>
              
              {/* Titik 3 Menu */}
              <button
                ref={menuBtnRef}
                onClick={handleFolderOpenMenu}
                className="hidden group-hover:flex w-6 h-6 items-center justify-center rounded-lg hover:bg-white/10 text-gray-500 hover:text-white transition-all absolute right-0"
              >
                <MoreVertical size={14} />
              </button>
            </div>
          </>
        )}
      </div>

      {/* Dropdown Menu via Portal for Absolute Foremost Layering */}
      {showMenu && typeof document !== "undefined" && createPortal(
        <>
          <div className="fixed inset-0 z-[999]" onClick={() => setShowMenu(false)} />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, x: -10 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.95, x: -10 }}
            style={{ 
              position: 'fixed', 
              top: menuPos.top, 
              left: menuPos.left,
            }}
            className="z-[1000] w-52 bg-[#1a1a1a]/98 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.8)] overflow-hidden p-1.5 origin-left ring-1 ring-[#FACC15]/20"
          >
            {duplicateMode === "choice" ? (
              <div className="p-2 space-y-1">
                <p className="text-[10px] text-gray-500 uppercase tracking-tighter font-bold px-2 mb-1">Pilih Mode Salin</p>
                <button
                  onClick={() => handleDuplicate(false)}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-white/5 text-xs text-left"
                >
                  <Folder size={14} /> Struktur Saja
                </button>
                <button
                  onClick={() => handleDuplicate(true)}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-white/5 text-xs text-left"
                >
                  <Film size={14} /> Struktur + Konten
                </button>
                <button
                  onClick={() => setDuplicateMode(null)}
                  className="w-full text-center py-1 mt-1 text-[10px] text-gray-400 hover:text-white"
                >
                  Batal
                </button>
              </div>
            ) : (
              <>
                <button
                  onClick={() => { setIsCreatingSub(true); setExpanded(true); setShowMenu(false); }}
                  className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl hover:bg-white/10 text-sm text-left transition-colors group/item"
                >
                  <FolderPlus size={16} className="text-gray-400 group-hover/item:text-[#FACC15]" />
                  <span className="font-semibold text-gray-200 group-hover/item:text-white">Buat Sub-folder</span>
                </button>
                <button
                  onClick={() => { setActiveFolderId(folder.id); setIsEditing(true); setShowMenu(false); }}
                  className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl hover:bg-white/10 text-sm text-left transition-colors group/item"
                >
                  <Edit2 size={16} className="text-gray-400 group-hover/item:text-[#FACC15]" />
                  <span className="font-semibold text-gray-200 group-hover/item:text-white">Edit Nama</span>
                </button>
                <button
                  onClick={() => setDuplicateMode("choice")}
                  className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl hover:bg-white/10 text-sm text-left transition-colors group/item"
                >
                  <Copy size={16} className="text-gray-400 group-hover/item:text-[#FACC15]" />
                  <span className="font-semibold text-gray-200 group-hover/item:text-white">Salin Folder</span>
                </button>
                <button
                  onClick={handleShare}
                  className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl hover:bg-white/10 text-sm text-left transition-colors group/item"
                >
                  <Share2 size={16} className="text-gray-400 group-hover/item:text-[#FACC15]" />
                  <span className="font-semibold text-gray-200 group-hover/item:text-white">Share Link</span>
                </button>
                <div className="h-[1px] bg-white/5 my-1.5 mx-2" />
                <button
                  onClick={handleDelete}
                  className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl hover:bg-red-500/10 text-sm text-left transition-colors group/item"
                >
                  <Trash size={16} className="text-red-500/70 group-hover/item:text-red-500" />
                  <span className="font-semibold text-red-500/70 group-hover/item:text-red-500">Hapus Folder</span>
                </button>
              </>
            )}
          </motion.div>
        </>,
        document.body
      )}
      
      <AnimatePresence>
        {(hasChildren || isCreatingSub) && expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
            className="overflow-hidden ml-[19px] border-l border-white/10 mb-1"
          >
            {isCreatingSub && (
              <div className="flex items-center gap-2 pl-3 pr-2 py-1.5 mb-1 mt-1 group rounded-xl bg-white/5 border border-[#FACC15]/30 ml-2">
                <FolderPlus size={14} className="text-[#FACC15] flex-shrink-0" />
                <input
                  autoFocus
                  className="flex-1 bg-transparent text-[11px] text-white placeholder-gray-600 outline-none w-full min-w-0"
                  placeholder="Nama folder..."
                  value={newSubName}
                  onChange={(e) => setNewSubName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleCreateSub();
                    if (e.key === "Escape") setIsCreatingSub(false);
                  }}
                />
                <button 
                  onClick={handleCreateSub} 
                  disabled={isPending || !newSubName.trim()}
                  className="text-[#FACC15] disabled:opacity-40"
                >
                  <Check size={12}/>
                </button>
                <button 
                  onClick={() => setIsCreatingSub(false)} 
                  className="text-gray-400 hover:text-white"
                >
                  <X size={12}/>
                </button>
              </div>
            )}
            {children.map(function(child) {

              return (
                <FolderTreeItem
                  key={child.id}
                  folder={child}
                  folders={folders}
                  bookmarks={bookmarks}
                  activeFolderId={activeFolderId}
                  setActiveFolderId={setActiveFolderId}
                  depth={depth + 1}
                  isDemoMode={isDemoMode}
                  setFolders={setFolders}
                  setBookmarks={setBookmarks}
                />
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Post Thumbnail Card ───────────────────────────────────────────────────────

function PostCard({ post, index }: { post: Post; index: number }) {
  const router = useRouter();
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: index * 0.05, duration: 0.3 }}
      onClick={function() { router.push("/?post=" + post.id); }}
      className="relative group block rounded-2xl overflow-hidden bg-[#1a1a1a] border border-white/8 hover:border-[#FACC15]/40 transition-all cursor-pointer"
      style={{ aspectRatio: "9/16" }}
    >
      {/* Media */}
      {post.mediaType === "video" ? (
        <video
          src={post.mediaUrl}
          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
          muted
          preload="metadata"
        />
      ) : (
        <img
          src={post.mediaUrl}
          alt={post.caption ?? ""}
          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
        />
      )}

      {/* Gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent opacity-70 group-hover:opacity-90 transition-opacity" />

      {/* Video badge */}
      {post.mediaType === "video" && (
        <div className="absolute top-2.5 right-2.5 bg-black/60 backdrop-blur-sm rounded-lg px-1.5 py-0.5 flex items-center gap-1">
          <Play size={9} className="text-white fill-white" />
        </div>
      )}

      {/* Bottom info */}
      <div className="absolute bottom-0 left-0 right-0 p-3">
        <p className="text-white text-xs font-semibold line-clamp-2 leading-snug">
          {post.caption ?? "Tanpa keterangan"}
        </p>
        <p className="text-gray-400 text-[10px] mt-1">@{post.profile?.username ?? "user"}</p>
      </div>

      {/* Hover shine */}
      <div className="absolute inset-0 border-2 border-[#FACC15]/0 group-hover:border-[#FACC15]/20 rounded-2xl transition-all pointer-events-none" />
    </motion.div>
  );
}

// ─── Main Component ────────────────────────────────────────────────────────────

export default function SavedCollectionClient({ folders: initialFolders, bookmarks: initialBookmarks, userId }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // ── States ────────────────────────────────────────────────────────────────
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [folders, setFolders] = useState<FolderItem[]>(initialFolders);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(initialBookmarks);
  const [activeFolderId, setActiveFolderIdState] = useState<number | "watch-later">("watch-later");

  // Sync dengan Demo Mode
  useEffect(() => {
    const demo = localStorage.getItem("nukev_demo_mode") === "true";
    if (demo) {
      setIsDemoMode(true);
      const localFolders = JSON.parse(localStorage.getItem("nukev_demo_folders") || "[]");
      const localBookmarks = JSON.parse(localStorage.getItem("nukev_demo_bookmarks") || "[]");
      
      if (localFolders.length > 0) setFolders(localFolders);
      if (localBookmarks.length > 0) setBookmarks(localBookmarks);
    }
  }, []);

  // Sync state with props when server data changes (for logged-in users)
  // This ensures that after router.refresh() in handleCreateFolder, the UI updates.
  useEffect(() => {
    if (!isDemoMode) {
      setFolders(initialFolders);
      setBookmarks(initialBookmarks);
    }
  }, [initialFolders, initialBookmarks, isDemoMode]);

  const clearDemoMode = () => {
    localStorage.removeItem("nukev_demo_mode");
    localStorage.removeItem("nukev_demo_likes");
    localStorage.removeItem("nukev_demo_folders");
    localStorage.removeItem("nukev_demo_bookmarks");
    window.location.href = "/";
  };

  // Ambil folder aktif dari URL agar posisi tetap setelah refresh
  const initialFolderId = (): number | "watch-later" => {
    const param = searchParams.get("folder");
    if (!param || param === "watch-later") return "watch-later";
    const parsed = parseInt(param, 10);
    return isNaN(parsed) ? "watch-later" : parsed;
  };

  // Update URL setiap kali folder aktif berubah (Mendukung browser history)
  function setActiveFolderId(id: number | "watch-later") {
    setActiveFolderIdState(id);
    const param = id === "watch-later" ? "watch-later" : String(id);
    router.push("/saved?folder=" + param, { scroll: false });
  }

  // Sinkronisasi state saat URL berubah (misal user klik tombol Back/Forward browser)
  useEffect(function() {
    const param = searchParams.get("folder");
    if (!param || param === "watch-later") {
      setActiveFolderIdState("watch-later");
    } else {
      const parsed = parseInt(param, 10);
      if (!isNaN(parsed)) setActiveFolderIdState(parsed);
    }
  }, [searchParams]);

  const watchLaterPosts = getPostsForFolder(bookmarks, null);
  const rootFolders = getRootFolders(folders);

  const currentPosts: Post[] = activeFolderId === "watch-later"
    ? watchLaterPosts
    : getPostsForFolder(bookmarks, activeFolderId as number);

  const currentSubFolders: FolderItem[] = activeFolderId === "watch-later"
    ? []
    : getChildren(folders, activeFolderId as number);

  const currentFolderName: string = activeFolderId === "watch-later"
    ? "Tonton Nanti"
    : (folders.find(function(f) { return f.id === activeFolderId; })?.name ?? "Folder");

  const breadcrumbs = activeFolderId !== "watch-later" ? getBreadcrumbs(folders, activeFolderId as number) : [];
  const parentId = activeFolderId !== "watch-later" ? (folders.find(f => f.id === activeFolderId)?.parentId ?? "watch-later") : null;

  const hasContent = currentPosts.length > 0 || currentSubFolders.length > 0;
  const totalSaved = bookmarks.length;

  const [creatingType, setCreatingType] = useState<"none" | "root" | "sub">("none");
  const [newFolderName, setNewFolderName] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleCreateFolder() {
    if (!newFolderName.trim()) return;
    const parentId = creatingType === "root" ? null : (activeFolderId === "watch-later" ? null : activeFolderId as number);

    if (isDemoMode) {
      const newFolder: FolderItem = {
        id: Date.now(),
        name: newFolderName.trim(),
        parentId: parentId,
        userId: "demo-user"
      };
      const updatedFolders = [...folders, newFolder];
      localStorage.setItem("nukev_demo_folders", JSON.stringify(updatedFolders));
      setFolders(updatedFolders);
      setNewFolderName("");
      setCreatingType("none");
      return;
    }

    startTransition(async function() {
      await createFolder(newFolderName.trim(), parentId);
      setNewFolderName("");
      setCreatingType("none");
      // Refresh data server tanpa mengubah URL/state
      router.refresh();
    });
  }

  return (
    <div className="h-screen w-full flex bg-[#0d0d0d] text-white overflow-hidden relative">
      {/* Demo Status Badge (Bottom Right) */}
      {isDemoMode && (
        <div className="fixed bottom-6 right-8 z-[101]">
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
        </div>
      )}

      {/* ─── LEFT SIDEBAR ─────────────────────────────────────────────────── */}
      <aside className={`w-[260px] flex-shrink-0 h-full flex flex-col border-r border-white/5 bg-[#111111] transition-all`}>
        {/* Logo / Back */}
        <div className="px-4 pt-6 pb-4 flex items-center gap-3 border-b border-white/5">
          <button
            onClick={function() { router.push("/"); }}
            className="p-2 rounded-xl hover:bg-white/10 transition-colors"
          >
            <ArrowLeft size={18} className="text-gray-400" />
          </button>
          <div>
            <h1 className="text-sm font-black text-white">Koleksi Saya</h1>
            <p className="text-[10px] text-gray-500">{totalSaved} item tersimpan</p>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto p-3 flex flex-col gap-1">
          {/* Watch Later */}
          <div
            onClick={function() { setActiveFolderId("watch-later"); }}
            className={"flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-all " + (
              activeFolderId === "watch-later"
                ? "bg-[#FACC15]/15 border border-[#FACC15]/30"
                : "hover:bg-white/5 border border-transparent"
            )}
          >
            <div className={"w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 " + (
              activeFolderId === "watch-later" ? "bg-[#FACC15]/20" : "bg-white/5"
            )}>
              <Clock size={14} className={activeFolderId === "watch-later" ? "text-[#FACC15]" : "text-gray-400"} />
            </div>
            <span className={"text-sm font-semibold " + (activeFolderId === "watch-later" ? "text-[#FACC15]" : "text-gray-300")}>
              Tonton Nanti
            </span>
            <span className="ml-auto text-[10px] text-gray-600 tabular-nums">{watchLaterPosts.length}</span>
          </div>

          {/* Divider + Folders Header (Always visible) */}
          <div className="px-3 pt-3 pb-1 flex items-center justify-between group/title">
            <p className="text-[10px] text-gray-600 uppercase tracking-widest font-semibold italic">Folder Saya</p>
            <button 
              onClick={() => { setCreatingType("root"); setNewFolderName(""); }}
              className="w-5 h-5 flex items-center justify-center rounded-md bg-[#FACC15]/10 hover:bg-[#FACC15]/20 text-[#FACC15] transition-all"
              title="Buat Folder Baru"
            >
              <FolderPlus size={12} />
            </button>
          </div>

          {/* Sidebar Inline Create Folder */}
          <AnimatePresence>
            {creatingType === "root" && (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                className="mx-3 mt-1 mb-2 p-2 bg-white/5 border border-[#FACC15]/30 rounded-xl"
              >
                <input
                  autoFocus
                  className="w-full bg-transparent text-xs text-white placeholder-gray-600 outline-none mb-2 px-1"
                  placeholder="Nama folder..."
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleCreateFolder();
                    if (e.key === "Escape") setCreatingType("none");
                  }}
                />
                <div className="flex gap-1">
                  <button 
                    onClick={handleCreateFolder}
                    className="flex-1 bg-[#FACC15] text-black text-[10px] font-bold py-1 rounded-md"
                  >
                    Simpan
                  </button>
                  <button 
                    onClick={() => setCreatingType("none")}
                    className="px-2 bg-white/5 text-gray-400 text-[10px] py-1 rounded-md"
                  >
                    <X size={10} />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Folder List */}
          {rootFolders.length > 0 && (
            <>

              {rootFolders.map(function(folder) {
                return (
                  <FolderTreeItem
                    key={folder.id}
                    folder={folder}
                    folders={folders}
                    bookmarks={bookmarks}
                    activeFolderId={activeFolderId}
                    setActiveFolderId={setActiveFolderId}
                    depth={0}
                    isDemoMode={isDemoMode}
                    setFolders={setFolders}
                    setBookmarks={setBookmarks}
                  />
                );
              })}
            </>
          )}
        </nav>
    </aside>

      {/* ─── CONTENT AREA ─────────────────────────────────────────────────── */}
      <main className="flex-1 h-full overflow-y-auto">
        {/* Content Header */}
        <div className="sticky top-0 z-10 bg-[#0d0d0d]/80 backdrop-blur-xl border-b border-white/5 pl-12 pr-8 py-5 flex items-center justify-between">
          <div className="flex items-center gap-6">
            {/* Navigation Controls */}
            <div className="flex items-center gap-1 bg-white/5 border border-white/10 rounded-xl p-1 shadow-inner">
              <button
                onClick={function() { window.history.back(); }}
                className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center transition-all group"
                title="Kembali (History)"
              >
                <ArrowLeft size={14} className="text-gray-500 group-hover:text-white" />
              </button>
              <button
                onClick={function() { window.history.forward(); }}
                className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center transition-all group"
                title="Maju (History)"
              >
                <ArrowRight size={14} className="text-gray-500 group-hover:text-white" />
              </button>
              <div className="w-[1px] h-4 bg-white/10 mx-1" />
              <button
                onClick={function() { if (parentId) setActiveFolderId(parentId as any); }}
                disabled={activeFolderId === "watch-later"}
                className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center transition-all group disabled:opacity-20"
                title="Naik ke folder induk (Up)"
              >
                <ArrowUp size={14} className="text-gray-500 group-hover:text-white" />
              </button>
            </div>

            <div className="flex items-center gap-3">
              {activeFolderId === "watch-later" ? (
                <div className="w-9 h-9 rounded-xl bg-[#FACC15]/15 flex items-center justify-center">
                  <Clock size={18} className="text-[#FACC15]" />
                </div>
              ) : (
                <div className="w-9 h-9 rounded-xl bg-[#FACC15]/15 flex items-center justify-center">
                  <FolderOpen size={18} className="text-[#FACC15]" />
                </div>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-black text-white">{currentFolderName}</h2>
                </div>
                {/* Path / Breadcrumbs */}
                <div className="flex items-center gap-1 mt-0.5">
                  <button 
                    onClick={() => setActiveFolderId("watch-later")}
                    className="text-[10px] text-gray-500 hover:text-[#FACC15] transition-colors"
                  >
                    Koleksi
                  </button>
                  {breadcrumbs.map((crumb, idx) => (
                    <div key={crumb.id} className="flex items-center gap-1">
                      <ChevronRight size={10} className="text-gray-700" />
                      <button 
                        onClick={() => setActiveFolderId(crumb.id)}
                        className={`text-[10px] transition-colors ${idx === breadcrumbs.length - 1 ? "text-[#FACC15] font-semibold" : "text-gray-500 hover:text-[#FACC15]"}`}
                      >
                        {crumb.name}
                      </button>
                    </div>
                  ))}
                  <span className="mx-2 text-[10px] text-gray-700">|</span>
                  <p className="text-[10px] text-gray-500">
                    {currentSubFolders.length > 0 && currentSubFolders.length + " folder · "}
                    {currentPosts.length} konten
                  </p>
                </div>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {activeFolderId !== "watch-later" && (
              <button
                onClick={function() { setCreatingType("sub"); setNewFolderName(""); }}
                className="flex items-center gap-2 px-4 py-2 bg-[#FACC15]/10 hover:bg-[#FACC15]/20 border border-[#FACC15]/30 hover:border-[#FACC15]/60 text-[#FACC15] text-sm font-bold rounded-xl transition-all"
              >
                <FolderPlus size={16} />
                Buat Folder
              </button>
            )}
            <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl px-3 py-1.5">
              <Bookmark size={14} className="text-[#FACC15] fill-[#FACC15]" />
              <span className="text-xs text-gray-300 font-medium">{totalSaved} tersimpan</span>
            </div>
          </div>
        </div>

        {/* Inline Create Folder Form for Subfolders */}
        <AnimatePresence>
          {creatingType === "sub" && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="mx-8 mt-6 p-4 bg-[#1a1a1a] border border-[#FACC15]/30 rounded-2xl flex items-center gap-3 shadow-[0_0_30px_rgba(250,204,21,0.08)]"
            >
              <div className="w-9 h-9 rounded-xl bg-[#FACC15]/15 flex items-center justify-center flex-shrink-0">
                <FolderPlus size={18} className="text-[#FACC15]" />
              </div>
              <div className="flex-1">
                <p className="text-xs text-gray-500 mb-1">
                  Buat sub-folder di dalam {currentFolderName}
                </p>
                <input
                  autoFocus
                  type="text"
                  placeholder="Nama folder..."
                  value={newFolderName}
                  onChange={function(e) { setNewFolderName(e.target.value); }}
                  onKeyDown={function(e) {
                    if (e.key === "Enter") handleCreateFolder();
                    if (e.key === "Escape") setCreatingType("none");
                  }}
                  className="w-full bg-transparent text-white text-sm font-semibold placeholder-gray-600 outline-none border-none"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCreateFolder}
                  disabled={isPending || !newFolderName.trim()}
                  className="w-8 h-8 bg-[#FACC15] hover:bg-yellow-400 disabled:opacity-40 text-black rounded-lg flex items-center justify-center transition-all"
                >
                  <Check size={16} />
                </button>
                <button
                  onClick={function() { setCreatingType("none"); }}
                  className="w-8 h-8 bg-white/5 hover:bg-white/10 text-gray-400 rounded-lg flex items-center justify-center transition-all"
                >
                  <X size={16} />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Grid or Empty */}
        <div className="p-8">
          {hasContent ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {/* Sub-folder cards */}
              {currentSubFolders.map(function(f) {
                const childCount = bookmarks.filter(function(b) { return b.folderId === f.id; }).length;
                const grandchildren = getChildren(folders, f.id);
                return (
                  <motion.div
                    key={"folder-" + f.id}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    onClick={function() { setActiveFolderId(f.id); }}
                    className="relative group flex flex-col items-center justify-center gap-3 p-5 rounded-2xl bg-[#1a1a1a] border border-white/8 hover:border-[#FACC15]/40 hover:bg-[#FACC15]/5 transition-all cursor-pointer aspect-square"
                  >
                    <div className="w-14 h-14 rounded-2xl bg-[#FACC15]/10 group-hover:bg-[#FACC15]/20 flex items-center justify-center transition-colors">
                      <Folder size={28} className="text-[#FACC15]" />
                    </div>
                    <div className="text-center">
                      <p className="text-sm font-bold text-white truncate max-w-[120px]">{f.name}</p>
                      <p className="text-[10px] text-gray-500 mt-0.5">
                        {childCount} konten{grandchildren.length > 0 ? " · " + grandchildren.length + " folder" : ""}
                      </p>
                    </div>
                    <div className="absolute inset-0 border-2 border-[#FACC15]/0 group-hover:border-[#FACC15]/20 rounded-2xl transition-all pointer-events-none" />
                  </motion.div>
                );
              })}
              {/* Post cards */}
              {currentPosts.map(function(post, i) {
                return <PostCard key={post.id} post={post} index={i} />;
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
              {/* Glowing empty card */}
              <div className="relative mb-8">
                <div className="w-28 h-28 rounded-3xl bg-gradient-to-br from-[#FACC15]/10 to-transparent border border-[#FACC15]/20 flex items-center justify-center">
                  <Film size={40} className="text-[#FACC15]/50" />
                </div>
                <div className="absolute inset-0 rounded-3xl bg-[#FACC15]/5 blur-2xl scale-150" />
              </div>
              <h3 className="text-2xl font-black text-white mb-2">
                {activeFolderId === "watch-later" ? "Belum Ada Simpanan" : "Folder Masih Kosong"}
              </h3>
              <p className="text-gray-400 text-sm max-w-sm leading-relaxed mb-6">
                {activeFolderId === "watch-later"
                  ? "Klik ikon Simpan pada video di feed, konten akan otomatis masuk ke Tonton Nanti."
                  : "Saat menyimpan konten, pilih folder ini di menu Simpan Dimana."}
              </p>
              <button
                onClick={function() { router.push("/"); }}
                className="px-6 py-2.5 bg-[#FACC15] text-black text-sm font-black rounded-xl hover:bg-yellow-400 transition-all shadow-[0_0_20px_rgba(250,204,21,0.3)]"
              >
                Jelajahi Feed
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
