import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ClerkProvider } from "@clerk/nextjs";
import { dark } from "@clerk/themes";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Nukev | Social Platform",
  description: "Experience the next level of social interaction with AI-powered spoiler protection.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className={inter.className}>
        <ClerkProvider
          appearance={{
            baseTheme: dark,
            variables: {
              colorPrimary: "#FACC15",
              colorBackground: "#1A1A1A",
              colorInputBackground: "#222",
              borderRadius: "1rem",
            },
            elements: {
              footer: "hidden",
            }
          }}
        >
          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}
