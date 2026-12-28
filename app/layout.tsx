import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ChatWidget from "@/components/ChatWidget";
import SceneBackdrop from "@/components/SceneBackdrop";
import { BRAND } from "@/lib/config";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: `${BRAND} | NFT Marketplace`,
  description: "Discover, mint, buy and sell NFTs on a modern marketplace.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const theme =
    (await cookies()).get("theme")?.value === "dark" ? "dark" : "light";

  return (
    <html lang="en" data-theme={theme} className={`${jakarta.variable} h-full`} suppressHydrationWarning>
      <body className="flex min-h-full flex-col bg-navy font-sans text-fg antialiased">
        <SceneBackdrop />
        <AuthProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
          <ChatWidget />
        </AuthProvider>
      </body>
    </html>
  );
}
