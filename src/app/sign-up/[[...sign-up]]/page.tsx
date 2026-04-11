import { SignUp } from "@clerk/nextjs";

export default function SignUpPage() {
  return (
    <div className="min-h-screen bg-[#121212] flex items-center justify-center relative overflow-hidden">
      {/* Ambient glow */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-[#FACC15]/8 rounded-full blur-[120px]" />
        <div className="absolute bottom-1/4 right-1/3 w-[400px] h-[400px] bg-purple-600/6 rounded-full blur-[100px]" />
      </div>

      {/* Left branding */}
      <div className="hidden lg:flex flex-col justify-center px-16 flex-1 max-w-lg relative z-10">
        <div className="mb-10">
          <h1 className="text-5xl font-black tracking-tight mb-3">
            <span className="text-[#FACC15]">Nuke</span>
            <span className="text-white">V</span>
          </h1>
          <p className="text-white/50 text-lg leading-relaxed">
            Bergabunglah dan mulai bagikan momenmu ke seluruh dunia.
          </p>
        </div>

        <div className="p-6 bg-gradient-to-br from-[#FACC15]/10 to-purple-600/10 border border-[#FACC15]/20 rounded-2xl">
          <p className="text-white font-bold text-lg mb-2">✨ Gratis Selamanya</p>
          <ul className="space-y-2 text-white/50 text-sm">
            <li>✓ Upload video & gambar tanpa batas</li>
            <li>✓ Proteksi spoiler AI otomatis</li>
            <li>✓ Berinteraksi dengan kreator lain</li>
            <li>✓ Feed imersif & modern</li>
          </ul>
        </div>
      </div>

      {/* Clerk Sign-Up */}
      <div className="relative z-10 flex items-center justify-center flex-1 py-10 px-4">
        <SignUp
          routing="hash"
          signInUrl="/sign-in"
          afterSignUpUrl="/"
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
