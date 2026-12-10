"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Camera, Check, X, Loader2, AtSign, User, FileText, 
  ChevronLeft, LayoutGrid, Heart, UserPlus, Users 
} from "lucide-react";
import { checkUsernameAvailability, updateProfile } from "@/app/actions";
import { useRouter } from "next/navigation";
import { useUploadThing } from "@/utils/uploadthing";

interface ProfileEditorProps {
  profile: any;
}

export default function ProfileEditor({ profile }: ProfileEditorProps) {
  const router = useRouter();
  const [username, setUsername] = useState(profile.username || "");
  const [fullName, setFullName] = useState(profile.fullName || "");
  const [bio, setBio] = useState(profile.bio || "");
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl || "");
  
  const [isValidating, setIsValidating] = useState(false);
  const [isValid, setIsValid] = useState<boolean | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);
  
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { startUpload, isUploading } = useUploadThing("mediaPost", {
    onClientUploadComplete: (res) => {
      const file = res?.[0];
      if (file) {
        setAvatarUrl((file as any).ufsUrl ?? file.url);
      }
    },
    onUploadError: (err) => {
      setError(`Upload foto gagal: ${err.message}`);
    },
  });

  useEffect(() => {
    if (username === profile.username) {
      setIsValid(null);
      return;
    }

    if (username.length < 3) {
      setIsValid(false);
      setError("Username minimal 3 karakter");
      return;
    }

    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      setIsValid(false);
      setError("Hanya boleh huruf, angka, dan underscore");
      return;
    }

    setError("");
    setIsValidating(true);

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(async () => {
      try {
        const available = await checkUsernameAvailability(username);
        setIsValid(available);
        if (!available) setError("Username sudah digunakan");
      } catch (err) {
        setIsValid(false);
      } finally {
        setIsValidating(false);
      }
    }, 500);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [username, profile.username]);

  const handleSave = async () => {
    setIsSaving(true);
    setError("");
    try {
      await updateProfile({
        username,
        fullName,
        bio,
        avatarUrl,
      });
      setIsSuccess(true);
      setTimeout(() => setIsSuccess(false), 3000);
    } catch (err: any) {
      setError(err.message || "Gagal memperbarui profil");
    } finally {
      setIsSaving(false);
    }
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      startUpload([file]);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", damping: 25, stiffness: 200 }}
      className="w-full max-w-xl bg-[#121212]/80 backdrop-blur-3xl border border-white/10 rounded-[40px] shadow-[0_60px_120px_-20px_rgba(0,0,0,0.8)] overflow-hidden relative"
    >
      {/* Glossy Overlay */}
      <div className="absolute inset-0 bg-gradient-to-tr from-white/5 to-transparent pointer-events-none" />

      {/* Header Banner */}
      <div className="relative h-44 bg-gradient-to-br from-[#FACC15] via-[#EAB308] to-[#9333ea]">
        <button 
          onClick={() => router.push("/")}
          className="absolute top-6 left-6 w-10 h-10 bg-black/30 backdrop-blur-xl rounded-xl flex items-center justify-center text-white hover:bg-black/50 transition-all z-20 border border-white/10 group active:scale-90"
        >
          <ChevronLeft size={20} className="group-hover:-translate-x-1 transition-transform" />
        </button>
        
        {/* Animated Background Orbs */}
        <div className="absolute inset-0 overflow-hidden">
          <motion.div 
            animate={{ 
              scale: [1, 1.2, 1],
              opacity: [0.3, 0.5, 0.3],
            }}
            transition={{ duration: 8, repeat: Infinity }}
            className="absolute -top-20 -left-20 w-64 h-64 bg-white/20 rounded-full blur-[80px]" 
          />
          <motion.div 
            animate={{ 
              scale: [1, 1.3, 1],
              opacity: [0.2, 0.4, 0.2],
            }}
            transition={{ duration: 10, repeat: Infinity, delay: 1 }}
            className="absolute -bottom-20 -right-20 w-80 h-80 bg-black/40 rounded-full blur-[100px]" 
          />
        </div>
      </div>

      <div className="px-8 pb-10">
        {/* Avatar Section */}
        <div className="relative -mt-16 mb-6 flex flex-col items-center">
          <div className="relative group">
            <div className="absolute -inset-1 bg-gradient-to-br from-[#FACC15] to-purple-500 rounded-[34px] blur-md opacity-40 group-hover:opacity-70 transition-opacity" />
            <div className="relative w-32 h-32 rounded-[32px] overflow-hidden border-[6px] border-[#121212] bg-[#222] shadow-2xl">
              <img 
                src={avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${username}`} 
                alt="Avatar" 
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
              />
              <AnimatePresence>
                {isUploading && (
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center"
                  >
                    <Loader2 size={32} className="text-[#FACC15] animate-spin" />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <label className="absolute -bottom-1 -right-1 w-10 h-10 bg-[#FACC15] text-black rounded-xl flex items-center justify-center cursor-pointer shadow-lg hover:bg-[#FDE047] hover:scale-110 active:scale-95 transition-all z-10 border-4 border-[#121212]">
              <Camera size={18} />
              <input type="file" className="hidden" accept="image/*" onChange={handleAvatarChange} disabled={isUploading} />
            </label>
          </div>
          
          <div className="mt-4 text-center">
            <h1 className="text-2xl font-black text-white tracking-tight">{fullName || username}</h1>
            <p className="text-[#FACC15]/80 font-black text-[11px] uppercase tracking-widest mt-0.5">@{username}</p>
          </div>

          <div className="flex gap-8 mt-6 py-4 px-8 bg-white/5 rounded-[26px] border border-white/5 backdrop-blur-md">
            {[
              { label: "Postingan", value: profile.posts?.length || 0 },
              { label: "Pengikut", value: profile.followers?.length || 0 },
              { label: "Mengikuti", value: profile.following?.length || 0 }
            ].map((stat, i) => (
              <div key={stat.label} className="flex flex-col items-center">
                <span className="text-white font-black text-lg tracking-tighter">{stat.value}</span>
                <span className="text-white/30 text-[8px] font-black uppercase tracking-[0.2em] mt-0.5">{stat.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Form Fields */}
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Full Name */}
            <div className="space-y-2">
              <label className="text-[9px] font-black text-white/30 uppercase tracking-[0.25em] ml-5 flex items-center gap-2">
                <User size={10} className="text-[#FACC15]" /> Nama Lengkap
              </label>
              <div className="relative group">
                <input 
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-2xl py-3.5 px-6 text-white focus:bg-white/10 focus:border-[#FACC15]/40 outline-none transition-all font-bold text-base shadow-inner"
                  placeholder="Siapa namamu?"
                />
              </div>
            </div>

            {/* Username */}
            <div className="space-y-2">
              <label className="text-[9px] font-black text-white/30 uppercase tracking-[0.25em] ml-5 flex items-center gap-2">
                <AtSign size={10} className="text-[#FACC15]" /> Username
              </label>
              <div className="relative group">
                <input 
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase())}
                  className={`w-full bg-white/5 border ${
                    isValid === true ? "border-green-500/30" : isValid === false ? "border-red-500/30" : "border-white/10"
                  } rounded-2xl py-3.5 px-6 text-white focus:bg-white/10 focus:border-[#FACC15]/40 outline-none transition-all pr-12 font-bold text-base shadow-inner`}
                  placeholder="username_baru"
                />
                <div className="absolute right-4 top-1/2 -translate-y-1/2">
                  {isValidating && <Loader2 size={18} className="text-[#FACC15] animate-spin" />}
                  {!isValidating && isValid === true && <Check size={18} className="text-green-500" />}
                  {!isValidating && isValid === false && <X size={18} className="text-red-500" />}
                </div>
              </div>
            </div>
          </div>

          {/* Bio */}
          <div className="space-y-2">
            <label className="text-[9px] font-black text-white/30 uppercase tracking-[0.25em] ml-5 flex items-center gap-2">
              <FileText size={10} className="text-[#FACC15]" /> Ceritakan Dirimu
            </label>
            <textarea 
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={3}
              className="w-full bg-white/5 border border-white/10 rounded-[26px] py-4 px-6 text-white focus:bg-white/10 focus:border-[#FACC15]/40 outline-none transition-all resize-none font-medium leading-relaxed shadow-inner text-sm"
              placeholder="Bio singkat..."
            />
          </div>

          <AnimatePresence>
            {error && (
              <motion.div 
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="p-5 bg-red-500/10 border border-red-500/20 rounded-[24px] text-red-400 text-sm flex items-center gap-4 shadow-lg backdrop-blur-md"
              >
                <div className="w-8 h-8 rounded-full bg-red-500/20 flex items-center justify-center flex-shrink-0">
                  <X size={16} />
                </div>
                {error}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Action Buttons */}
          <div className="flex items-center gap-4 pt-4">
            <button 
              onClick={handleSave}
              disabled={isSaving || isValidating || (isValid === false && username !== profile.username)}
              className={`flex-1 py-4 rounded-[22px] font-black text-sm transition-all flex items-center justify-center gap-3 shadow-2xl relative overflow-hidden group
                ${isSaving || isValidating || (isValid === false && username !== profile.username)
                  ? "bg-white/5 text-white/20 cursor-not-allowed"
                  : isSuccess 
                    ? "bg-green-500 text-white" 
                    : "bg-[#FACC15] text-black hover:bg-[#FDE047] hover:scale-[1.03] active:scale-[0.97]"
                }`}
            >
              {isSaving ? <Loader2 size={22} className="animate-spin" /> : isSuccess ? <Check size={22} /> : (
                <>
                  Simpan Perubahan
                  <Check size={18} className="group-hover:scale-125 transition-transform" />
                </>
              )}
            </button>
            
            <button 
              onClick={() => router.push("/")}
              className="px-8 py-4 bg-white/5 border border-white/10 text-white/60 font-black rounded-[22px] hover:bg-white/10 hover:text-white transition-all text-xs uppercase tracking-widest active:scale-95"
            >
              Batal
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
