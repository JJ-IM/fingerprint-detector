import type { Metadata, Viewport } from "next";
import { JetBrains_Mono } from "next/font/google";
import { THEME_SCRIPT } from "@/lib/theme-script";
import "./globals.css";

const valuesFont = JetBrains_Mono({
  variable: "--font-values",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ebefe9" },
    { media: "(prefers-color-scheme: dark)", color: "#111513" },
  ],
};

export const metadata: Metadata = {
  title: {
    default: "Fingerprint Detector",
    template: "%s | Fingerprint Detector",
  },
  description:
    "브라우저 지문과 IP로 무엇이 드러나는지, 위변조나 자동화 흔적이 있는지 확인합니다.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko" className={valuesFont.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
