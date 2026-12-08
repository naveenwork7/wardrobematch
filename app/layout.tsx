import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, DM_Sans } from "next/font/google";
import Shell from "@/components/Shell";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display" });
const body = DM_Sans({ subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = { title: "WardrobeMatch", description: "Outfits matched to your skin tone, previewed on you." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#F2F3F7" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body><Shell>{children}</Shell></body>
    </html>
  );
}
