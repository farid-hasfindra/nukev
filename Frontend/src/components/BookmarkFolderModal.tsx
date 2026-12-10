"use client";

import { useState, useTransition } from "react";
import { Folder, FolderPlus, Plus, ChevronRight, ChevronDown, CheckSquare, Square, X, Bookmark } from "lucide-react";
import { createFolder } from "@/app/actions";

export type BookmarkFolder = {
  id: number;
  name: string;
  parentId: number | null;
};

interface BookmarkFolderModalProps {
  isOpen: boolean;
  onClose: () => void;
  folders: BookmarkFolder[];
  selectedFolderIds: (number | null)[]; // null means "Tonton Nanti"
  onSaveSelections: (ids: (number | null)[]) => Promise<void>;
  refreshFolders: () => Promise<void>;
  isDemoMode?: boolean;
  onAddDemoFolder?: (name: string, parentId: number | null) => void;
}

export function BookmarkFolderModal({
  isOpen,
  onClose,
  folders,
  selectedFolderIds,
  onSaveSelections,
  refreshFolders,
  isDemoMode = false,
  onAddDemoFolder
}: BookmarkFolderModalProps) {
  const [selections, setSelections] = useState<(number | null)[]>(selectedFolderIds);
  const [isPending, startTransition] = useTransition();

  // Dialog pembuatan folder state
  const [isCreating, setIsCreating] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [newFolderParent, setNewFolderParent] = useState<number | null>(null);

  // State tree expand
  const [expandedFolders, setExpandedFolders] = useState<Record<number, boolean>>({});

  if (!isOpen) return null;

  const toggleSelection = (id: number | null) => {
    setSelections(prev =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSave = () => {
    startTransition(async () => {
      await onSaveSelections(selections);
      onClose();
    });
  };

  const submitCreateFolder = async () => {
    if (!newFolderName.trim()) return;
    startTransition(async () => {
      if (isDemoMode && onAddDemoFolder) {
        onAddDemoFolder(newFolderName.trim(), newFolderParent);
      } else {
        await createFolder(newFolderName.trim(), newFolderParent);
        await refreshFolders();
      }
      // Buka otomatis folder yang baru saja dibuat parent-nya agar terlihat
      if (newFolderParent) {
        setExpandedFolders(prev => ({ ...prev, [newFolderParent]: true }));
      }
      setNewFolderName("");
      setIsCreating(false);
      setNewFolderParent(null);
    });
  };

  const renderFolderTree = (parentId: number | null, depth = 0) => {
    const children = folders.filter((f) => f.parentId === parentId);
    if (children.length === 0) return null;

    return (
      <div className="flex flex-col gap-1 w-full" style={{ paddingLeft: depth === 0 ? "0px" : "16px" }}>
        {children.map((f) => {
          const hasChildren = folders.some((cf) => cf.parentId === f.id);
          const isExpanded = expandedFolders[f.id];
          const isSelected = selections.includes(f.id);

          return (
            <div key={f.id} className="flex flex-col w-full">
              <div className="flex items-center gap-2 p-1.5 hover:bg-white/5 rounded-md group">
                <button
                  type="button"
                  className={`p-1 ${hasChildren ? "opacity-100" : "opacity-0"}`}
                  disabled={!hasChildren}
                  onClick={() => setExpandedFolders(prev => ({ ...prev, [f.id]: !prev[f.id] }))}
                >
                  {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                </button>

                <button
                  type="button"
                  onClick={() => toggleSelection(f.id)}
                  className="flex items-center gap-2 flex-grow"
                >
                  {isSelected ? (
                    <CheckSquare size={16} className="text-[#FACC15]" />
                  ) : (
                    <Square size={16} className="text-gray-400" />
                  )}
                  <Folder size={16} className="text-gray-300 fill-gray-800" />
                  <span className="text-sm font-medium text-gray-200">{f.name}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setNewFolderParent(f.id);
                    setIsCreating(true);
                  }}
                  className="opacity-0 group-hover:opacity-100 p-1 hover:bg-white/10 rounded-md transition-opacity"
                  title="Buat sub-folder di sini"
                >
                  <Plus size={14} className="text-[#25F4EE]" />
                </button>
              </div>
              {isExpanded && renderFolderTree(f.id, depth + 1)}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div 
        className="bg-[#1C1C1C] border border-white/10 rounded-xl w-full max-w-sm flex flex-col overflow-hidden shadow-[0_10px_40px_rgba(0,0,0,0.5)] transform transition-all"
      >
        <div className="flex items-center justify-between p-4 border-b border-white/10 bg-black/20">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Bookmark size={20} className="text-[#FACC15] fill-[#FACC15]"/> Simpan Postingan
          </h2>
          <button onClick={onClose} className="p-1.5 hover:bg-white/10 rounded-full text-gray-400 transition-colors"><X size={18}/></button>
        </div>

        <div className="flex flex-col p-4 max-h-[55vh] overflow-y-auto custom-scrollbar">
          {/* Default Folder */}
          <div className="flex items-center gap-2 p-2 hover:bg-white/5 rounded-md mb-2">
            <button className="p-1 opacity-0 pointer-events-none"><ChevronRight size={14} /></button>
            <button
              onClick={() => toggleSelection(null)}
              className="flex items-center gap-2 flex-grow"
            >
              {selections.includes(null) ? (
                <CheckSquare size={16} className="text-[#FACC15]" />
              ) : (
                <Square size={16} className="text-gray-400" />
              )}
              <Folder size={16} className="text-gray-300 fill-gray-800" />
              <span className="text-sm font-medium text-gray-200">Tonton Nanti</span>
            </button>
          </div>

          {/* Root Folders Recursion */}
          {renderFolderTree(null)}

          {isCreating && (
            <div className={`flex flex-col gap-2 p-3 mt-3 bg-black/40 rounded-lg border border-[#FACC15]/20 shadow-inner ${newFolderParent ? 'ml-6' : ''}`}>
              <div className="text-xs text-[#FACC15] font-medium flex items-center gap-1.5">
                <FolderPlus size={14}/> Buat direktori {newFolderParent ? "turunan" : "baru"}
              </div>
              <input
                autoFocus
                type="text"
                placeholder="Contoh: Tutorial React"
                value={newFolderName}
                onChange={e => setNewFolderName(e.target.value)}
                className="bg-[#121212] text-sm text-white px-3 py-2 rounded-md outline-none border border-white/10 focus:border-[#FACC15] transition-colors"
                onKeyDown={e => {
                  if (e.key === "Enter") submitCreateFolder();
                  if (e.key === "Escape") setIsCreating(false);
                }}
              />
              <div className="flex justify-end gap-1 mt-1">
                <button onClick={() => setIsCreating(false)} className="px-3 py-1.5 text-xs text-gray-400 hover:text-white rounded-md transition-colors">Batal</button>
                <button onClick={submitCreateFolder} disabled={isPending || !newFolderName.trim()} className="px-4 py-1.5 text-xs bg-[#FACC15] text-black font-bold rounded-md hover:bg-yellow-400 disabled:opacity-50 transition-colors shadow-[0_0_10px_rgba(250,204,21,0.2)]">Buat</button>
              </div>
            </div>
          )}

          {!isCreating && (
             <button
               onClick={() => {
                 setNewFolderParent(null);
                 setIsCreating(true);
               }}
               className="flex items-center justify-center gap-2 mt-4 p-2.5 w-full border border-dashed border-white/20 hover:border-[#25F4EE]/50 bg-white/5 rounded-lg text-sm text-gray-300 hover:text-white transition-all group"
             >
               <FolderPlus size={16} className="text-gray-400 group-hover:text-[#25F4EE] transition-colors" /> Tambah Folder Baru
             </button>
          )}
        </div>

        <div className="p-4 border-t border-white/10 bg-black/20 flex justify-end gap-2">
          <button onClick={onClose} className="px-5 py-2 rounded-lg text-sm font-medium text-gray-300 hover:text-white hover:bg-white/10 transition-colors">Batal</button>
          <button 
            onClick={handleSave} 
            disabled={isPending}
            className="px-6 py-2 rounded-lg text-sm font-black bg-gradient-to-r from-[#FACC15] to-[#EAB308] text-black hover:from-yellow-400 hover:to-yellow-500 transition-all shadow-[0_0_15px_rgba(250,204,21,0.3)] hover:shadow-[0_0_25px_rgba(250,204,21,0.5)] disabled:opacity-50"
          >
            {isPending ? "Menyimpan..." : "Selesai"}
          </button>
        </div>
      </div>
    </div>
  );
}
