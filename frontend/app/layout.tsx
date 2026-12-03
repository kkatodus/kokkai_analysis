import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SITE_URL, baseOpenGraph } from "@/app/lib/metadata";
import { VercelAnalytics } from "@/app/components/analytics/VercelAnalytics";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// themeColor belongs in `viewport` (Next warns when it is set in `metadata`)
export const viewport: Viewport = { themeColor: "#020617" };

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "KOKKAI DOC",
  description:
    "日本の政治を調べやすく、わかりやすく、身近に。AIをフル活用した国会発言分析プラットフォーム。",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    apple: "/apple-touch-icon.png",
  },
  manifest: "/site.webmanifest",
  // Link previews for every page (a page's own openGraph replaces this whole block, so pages must spread baseOpenGraph)
  openGraph: {
    ...baseOpenGraph,
    title: "KOKKAI DOC",
    description: "国会の会議録をAIで読み解いて、議員ごとの発言・やり取り・立場を見られるサイトです。",
  },
  twitter: { card: "summary_large_image", site: "@kokkaidoc" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body
        suppressHydrationWarning
        className="antialiased"
      >
        {children}
        <VercelAnalytics />
      </body>
    </html>
  );
}
