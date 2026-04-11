"use client";

import { SignIn } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { Play } from "lucide-react";

export default function SignInPage() {
  const router = useRouter();

  const handleDemoMode = () => {
    localStorage.setItem("nukev_demo_mode", "true");
    router.push("/");
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center relative overflow-hidden font-sans">
      {/* Ambient glow background */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-[10%] left-[20%] w-[600px] h-[600px] bg-[#FACC15]/10 rounded-full blur-[150px] mix-blend-screen" />
        <div className="absolute bottom-[20%] right-[10%] w-[500px] h-[500px] bg-purple-600/10 rounded-full blur-[150px] mix-blend-screen" />
      </div>

      <div className="flex w-full max-w-6xl z-10 p-4 md:p-8">
        {/* Left branding */}
        <div className="hidden lg:flex flex-col justify-center pr-16 flex-1 relative">
          <div className="mb-12">
            <img 
              src="/nukev-logo.png" 
              alt="NukeV 3D Logo" 
              className="w-[320px] h-auto mb-4" 
            />

            <p className="text-gray-400 text-lg leading-relaxed max-w-md font-medium">
              Platform sosial video dengan perlindungan spoiler bertenaga AI
            </p>
          </div>

          <div className="space-y-4 max-w-md">
            {[
              { emoji: "🎬", title: "Konten Tanpa Batas", desc: "Bagikan video dan foto favoritmu ke seluruh dunia dengan mulus." },
              { emoji: "🤖", title: "AI Spoiler Shield", desc: "Komentar otomatis disensor untuk melindungi pengalaman nontonmu." },
              { emoji: "🚀", title: "Feed Imersif", desc: "Nikmati transisi tanpa jeda dalam tampilan full-screen memukau." },
            ].map((f) => (
              <div key={f.title} className="flex items-start gap-5 p-5 bg-white/[0.03] backdrop-blur-xl rounded-2xl border border-white/[0.05] hover:bg-white/[0.06] hover:border-white/10 hover:scale-[1.02] transition-all duration-300 shadow-[0_8px_30px_rgb(0,0,0,0.12)]">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-white/5 to-white/0 border border-white/10 flex items-center justify-center text-2xl flex-shrink-0 shadow-inner">
                  {f.emoji}
                </div>
                <div>
                  <p className="text-gray-100 font-bold text-[15px] mb-1">{f.title}</p>
                  <p className="text-gray-500 text-sm leading-relaxed">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Clerk Sign-In Component + Demo Mode */}
        <div className="relative flex flex-col items-center justify-center flex-1 py-10 w-full max-w-md mx-auto">
          <SignIn
            routing="hash"
            signUpUrl="/sign-up"
            afterSignInUrl="/"
            appearance={{
              variables: {
                colorPrimary: "#FACC15",
                colorBackground: "#1a1a1a",
                colorText: "#ffffff",
                colorTextSecondary: "#a0a0a0",
                colorInputBackground: "#242424",
                colorInputText: "#ffffff",
                borderRadius: "16px",
              },
              elements: {
                card: "shadow-2xl border border-white/8 bg-[#1a1a1a]",
                headerTitle: "text-white font-bold text-2xl",
                headerSubtitle: "text-white/50",
                formButtonPrimary: "bg-[#FACC15] hover:bg-[#FDE047] text-white font-bold transition-all",
                formFieldInput: "bg-[#242424] border-white/10 text-white focus:border-[#FACC15]/50",
                footerActionLink: "text-[#FACC15] hover:text-[#FDE047] font-semibold",
                identityPreviewText: "text-white",
                dividerLine: "bg-white/10",
                dividerText: "text-white/30",
                socialButtonsBlockButton: "bg-white/5 border-white/10 text-white hover:bg-white/10 transition-all",
                socialButtonsBlockButtonText: "text-white font-medium",
              },
            }}
          />
          
          {/* Demo Mode Section */}
          <div className="w-full max-w-[400px] mt-8 bg-[#121212] p-6 rounded-[20px] border border-white/5 shadow-2xl relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-[#FACC15]/5 rounded-full blur-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
            
            <div className="flex items-center gap-4 mb-5">
              <div className="flex-1 h-[1px] bg-gradient-to-r from-transparent via-white/10 to-transparent" />
              <span className="text-xs text-gray-500 font-semibold uppercase tracking-wider">Atau Jelajahi</span>
              <div className="flex-1 h-[1px] bg-gradient-to-r from-transparent via-white/10 to-transparent" />
            </div>

            <button
              onClick={handleDemoMode}
              className="w-full flex items-center justify-center gap-3 px-5 py-3.5 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-[#FACC15]/50 text-white font-bold rounded-xl transition-all duration-300 group/btn"
            >
              <div className="w-8 h-8 rounded-full bg-[#FACC15]/20 flex items-center justify-center text-[#FACC15] group-hover/btn:scale-110 group-hover/btn:bg-[#FACC15] group-hover/btn:text-black transition-all">
                <Play size={14} className="ml-0.5" />
              </div>
              Masuk dengan Akun Demo
            </button>
            <p className="text-center text-[11px] text-gray-500 mt-4 leading-relaxed px-4">
              Akses seluruh fitur secara gratis tanpa menyimpan data ke cloud. Cocok untuk menguji AI Spoiler Shield.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
