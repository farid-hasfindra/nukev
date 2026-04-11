"use client";

import { useState } from "react";
import { Plus, Check } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toggleFollow } from "@/app/actions";

interface FollowButtonProps {
  userId: string;
  isFollowing: boolean;
  onToggle?: () => void;
}

export default function FollowButton({ userId, isFollowing: initialIsFollowing, onToggle }: FollowButtonProps) {
  const [isFollowing, setIsFollowing] = useState(initialIsFollowing);
  const [isAnimating, setIsAnimating] = useState(false);

  const handleToggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsFollowing(!isFollowing);
    setIsAnimating(true);
    
    try {
      await toggleFollow(userId);
      if (onToggle) onToggle();
    } catch (err) {
      // Revert if error
      setIsFollowing(isFollowing);
    } finally {
      setTimeout(() => setIsAnimating(false), 500);
    }
  };

  return (
    <button
      onClick={handleToggle}
      className={`absolute -bottom-2 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full flex items-center justify-center shadow-lg transition-all duration-300 z-10
        ${isFollowing 
          ? "bg-white/20 backdrop-blur-md border border-white/20 text-white" 
          : "bg-[#FACC15] text-black hover:bg-[#FDE047] hover:scale-110 active:scale-95 shadow-[0_4px_10px_rgba(250,204,21,0.4)]"
        }`}
    >
      <AnimatePresence mode="wait">
        {isFollowing ? (
          <motion.div
            key="check"
            initial={{ scale: 0, rotate: -45 }}
            animate={{ scale: 1, rotate: 0 }}
            exit={{ scale: 0, rotate: 45 }}
          >
            <Check size={14} className="text-green-400" />
          </motion.div>
        ) : (
          <motion.div
            key="plus"
            initial={{ scale: 0, rotate: 45 }}
            animate={{ scale: 1, rotate: 0 }}
            exit={{ scale: 0, rotate: -45 }}
          >
            <Plus size={14} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Burst effect animation */}
      {isAnimating && (
        <motion.div
          initial={{ scale: 0.5, opacity: 1 }}
          animate={{ scale: 2, opacity: 0 }}
          className={`absolute inset-0 rounded-full border-2 ${isFollowing ? "border-white" : "border-[#FACC15]"}`}
        />
      )}
    </button>
  );
}
