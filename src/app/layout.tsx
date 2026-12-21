import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans_KR } from "next/font/google";
import "./globals.css";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

// 한글 글꼴은 크기가 커서 미리 불러오지 않는다 (preload: false)
const plex = IBM_Plex_Sans_KR({ weight: ["400", "500", "600", "700"], variable: "--font-plex", display: "swap", preload: false });
const plexMono = IBM_Plex_Mono({ weight: ["500"], subsets: ["latin"], variable: "--font-plex-mono", display: "swap" });

export const metadata: Metadata = {
  title: "게임 찾아줘",
  description: "친구들과 함께 할 게임을 인원수·가격·평가로 찾고, 최저가까지 알려주는 서비스",
};

export const viewport: Viewport = { themeColor: "#0e0f11", colorScheme: "dark" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`dark h-full antialiased ${plex.variable} ${plexMono.variable}`}>
      <body className="flex min-h-full flex-col font-sans">
        <SiteHeader />
        {children}
        <SiteFooter />
      </body>
    </html>
  );
}
