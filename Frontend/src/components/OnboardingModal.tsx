"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, X, Loader2, User, ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { checkUsernameAvailability, updateProfile } from "@/app/actions";

interface OnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUsername: string;
}

export default function OnboardingModal({ isOpen, onClose, currentUsername }: OnboardingModalProps) {
  const router = useRouter();
  const [username, setUsername] = useState(currentUsername);
  const [isValid, setIsValid] = useState<boolean | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (username === currentUsername) {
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
  }, [username, currentUsername]);

  const handleFinish = async (skip = false) => {
    setIsSubmitting(true);
    try {
      await updateProfile({
        username: skip ? currentUsername : username,
        onboarded: true,
      });
      onClose();
      router.push("/profile");
    } catch (err: any) {
      setError(err.message || "Gagal menyimpan profil");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center px-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/80 backdrop-blur-md"
        onClick={() => {}} // Non-closable by clicking outside
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 30 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 30 }}
        transition={{ type: "spring", damping: 25, stiffness: 300 }}
        className="relative w-full max-w-md bg-[#1A1A1A]/90 backdrop-blur-xl border border-white/10 rounded-[40px] p-10 shadow-[0_50px_100px_-20px_rgba(0,0,0,0.5)] overflow-hidden"
      >
        {/* Background Ambient Glows */}
        <div className="absolute -top-20 -right-20 w-64 h-64 bg-[#FACC15]/10 blur-[90px] rounded-full" />
        <div className="absolute -bottom-20 -left-20 w-64 h-64 bg-purple-500/10 blur-[90px] rounded-full" />

        <div className="relative z-10">
          <motion.div 
            initial={{ scale: 0, rotate: -20 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ delay: 0.2, type: "spring" }}
            className="w-20 h-20 bg-gradient-to-br from-[#FACC15] to-amber-600 rounded-[32px] flex items-center justify-center mb-8 mx-auto shadow-[0_15px_30px_rgba(250,204,21,0.3)]"
          >
            <User size={40} className="text-black" />
          </motion.div>

          <h2 className="text-3xl font-black text-white text-center mb-3 tracking-tight">Pilih Username</h2>
          <p className="text-gray-400 text-center text-sm mb-10 leading-relaxed font-medium">
            Username unik akan menjadi identitasmu di dunia <span className="text-[#FACC15]">Nukev</span>.
          </p>

          <div className="space-y-8">
            <div className="relative">
              <label className="text-[10px] font-black text-[#FACC15]/80 uppercase tracking-[0.2em] ml-5 mb-3 block">
                ID PENGGUNA
              </label>
              <div className="relative group">
                <div className="absolute -inset-0.5 bg-gradient-to-r from-[#FACC15]/20 to-purple-500/20 rounded-3xl blur opacity-0 group-focus-within:opacity-100 transition-opacity" />
                <div className="relative">
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value.toLowerCase())}
                    placeholder="masukkan username..."
                    className={`w-full bg-black/40 border-2 ${
                      isValid === true ? "border-green-500/40" : isValid === false ? "border-red-500/40" : "border-white/5"
                    } rounded-3xl py-5 px-7 text-white placeholder-gray-700 outline-none transition-all focus:bg-black/60 focus:border-[#FACC15]/50 pr-14 text-lg font-bold shadow-inner`}
                  />
                  <div className="absolute right-5 top-1/2 -translate-y-1/2 flex items-center gap-3">
                    {isValidating && <Loader2 size={24} className="text-[#FACC15] animate-spin" />}
                    {!isValidating && isValid === true && <Check size={24} className="text-green-500" />}
                    {!isValidating && isValid === false && <X size={24} className="text-red-500" />}
                  </div>
                </div>
              </div>
              <AnimatePresence>
                {error && (
                  <motion.p
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    className="text-red-400 text-[11px] font-bold mt-3 ml-5 flex items-center gap-2"
                  >
                    <X size={12} /> {error}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>

            <div className="flex flex-col gap-4 pt-2">
              <button
                disabled={isSubmitting || isValidating || (isValid === false && username !== currentUsername)}
                onClick={() => handleFinish(false)}
                className={`w-full py-5 rounded-[22px] font-black text-base flex items-center justify-center gap-3 transition-all relative overflow-hidden group
                  ${isSubmitting || isValidating || (isValid === false && username !== currentUsername)
                    ? "bg-white/5 text-white/20 cursor-not-allowed"
                    : "bg-[#FACC15] text-black hover:bg-[#FDE047] hover:scale-[1.03] active:scale-[0.98] shadow-[0_20px_40px_rgba(250,204,21,0.25)]"
                  }`}
              >
                {isSubmitting ? <Loader2 size={22} className="animate-spin" /> : (
                  <>
                    Lanjutkan
                    <ArrowRight size={22} className="group-hover:translate-x-1 transition-transform" />
                  </>
                )}
              </button>

              <button
                disabled={isSubmitting}
                onClick={() => handleFinish(true)}
                className="w-full py-2 text-white/30 hover:text-[#FACC15] transition-all text-[11px] font-black uppercase tracking-[0.15em]"
              >
                Lewati Untuk Sekarang
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
