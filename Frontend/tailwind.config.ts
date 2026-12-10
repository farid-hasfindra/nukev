import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        "tiktok-red": "#FE2C55",
        "tiktok-dark": "#121212",
        "tiktok-card": "#1a1a1a",
        "tiktok-border": "rgba(255,255,255,0.08)",
      },
      animation: {
        "spin-slow": "spin 8s linear infinite",
        "heart-pop": "heartPop 0.4s ease",
        "float": "float 4s ease-in-out infinite",
      },
      keyframes: {
        heartPop: {
          "0%": { transform: "scale(1)" },
          "25%": { transform: "scale(1.4)" },
          "50%": { transform: "scale(0.9)" },
          "75%": { transform: "scale(1.1)" },
          "100%": { transform: "scale(1)" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-10px)" },
        },
      },
    },
  },
  plugins: [],
};
export default config;
