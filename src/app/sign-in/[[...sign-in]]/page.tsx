import { SignIn } from "@clerk/nextjs";

export default function SignInPage() {
  return (
    <div className="min-h-screen bg-[#121212] flex items-center justify-center relative overflow-hidden">
      {/* Ambient glow background */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-[#FE2C55]/8 rounded-full blur-[120px]" />
        <div className="absolute bottom-1/4 left-1/3 w-[400px] h-[400px] bg-purple-600/6 rounded-full blur-[100px]" />
      </div>

      {/* Left branding */}
      <div className="hidden lg:flex flex-col justify-center px-16 flex-1 max-w-lg relative z-10">
        <div className="mb-10">
          <h1 className="text-5xl font-black tracking-tight mb-3">
            <span className="text-[#FE2C55]">Nuke</span>
            <span className="text-white">V</span>
          </h1>
          <p className="text-white/50 text-lg leading-relaxed">
            Platform sosial video dengan perlindungan spoiler bertenaga AI.
          </p>
        </div>

        <div className="space-y-5">
          {[
            { emoji: "🎬", title: "Konten Tanpa Batas", desc: "Bagikan video dan foto favoritmu ke seluruh dunia." },
            { emoji: "🤖", title: "AI Spoiler Shield", desc: "Komentar dianalisis otomatis untuk melindungi pengalaman nonton." },
            { emoji: "🚀", title: "Feed Imersif", desc: "Nikmati konten dalam tampilan full-screen yang memukau." },
          ].map((f) => (
            <div key={f.title} className="flex items-start gap-4 p-4 bg-white/4 rounded-2xl border border-white/6">
              <span className="text-2xl">{f.emoji}</span>
              <div>
                <p className="text-white font-semibold text-sm">{f.title}</p>
                <p className="text-white/40 text-xs mt-0.5 leading-relaxed">{f.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Clerk Sign-In Component */}
      <div className="relative z-10 flex items-center justify-center flex-1 py-10 px-4">
        <SignIn
          routing="hash"
          signUpUrl="/sign-up"
          afterSignInUrl="/"
          appearance={{
            variables: {
              colorPrimary: "#FE2C55",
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
              formButtonPrimary: "bg-[#FE2C55] hover:bg-[#ff4d6d] text-white font-bold transition-all",
              formFieldInput: "bg-[#242424] border-white/10 text-white focus:border-[#FE2C55]/50",
              footerActionLink: "text-[#FE2C55] hover:text-[#ff4d6d] font-semibold",
              identityPreviewText: "text-white",
              dividerLine: "bg-white/10",
              dividerText: "text-white/30",
              socialButtonsBlockButton: "bg-white/5 border-white/10 text-white hover:bg-white/10 transition-all",
              socialButtonsBlockButtonText: "text-white font-medium",
            },
          }}
        />
      </div>
    </div>
  );
}
