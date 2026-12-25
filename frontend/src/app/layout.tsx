import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic, Noto_Kufi_Arabic, Plus_Jakarta_Sans, Sora } from "next/font/google";
import { Providers } from "@/lib/providers";
import { DemoGate } from "@/components/demo";
import { Toasts } from "@/components/toasts";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
const arabic = IBM_Plex_Sans_Arabic({ subsets: ["arabic"], weight: ["400", "500", "600", "700"], variable: "--font-arabic", display: "swap" });
const display = Sora({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-display-latin", display: "swap" });
const displayAr = Noto_Kufi_Arabic({ subsets: ["arabic"], weight: ["600", "700", "800"], variable: "--font-display-arabic", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Tijara — Jordan's smart multi-vendor marketplace", template: "%s · Tijara" },
  description: "Shop many independent stores in one checkout. AI search in Arabic and English, review summaries, recommendations, fraud screening and demand forecasting for sellers.",
  icons: { icon: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/favicon.svg` },
};

export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f7f6fb" }, { media: "(prefers-color-scheme: dark)", color: "#0b0817" }],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${jakarta.variable} ${arabic.variable} ${display.variable} ${displayAr.variable} font-sans`}>
        <Providers>
          {children}
          <Toasts />
          <DemoGate />
        </Providers>
      </body>
    </html>
  );
}
