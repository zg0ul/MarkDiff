import type { Metadata, Viewport } from "next";
import { Spline_Sans, Spline_Sans_Mono } from "next/font/google";
import Script from "next/script";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

const sans = Spline_Sans({ subsets: ["latin"], variable: "--font-sans" });
const mono = Spline_Sans_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "MarkDiff: compare two versions of a Markdown file",
  description: "Put two versions of a Markdown file side by side, edit either one and see what changed as you type. Free, and your text never leaves your browser.",
  icons: { icon: "/icon.png" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef1f6" },
    { media: "(prefers-color-scheme: dark)", color: "#10141b" },
  ],
};

// Runs before the first paint, so the introduction never flashes for someone who has saved work.
const RETURNING = `try{if(Object.keys(localStorage).some(k=>k.startsWith("markdiff:comparison:")))document.documentElement.dataset.returning=""}catch{}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${sans.variable} ${mono.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: RETURNING }} />
      </head>
      <body>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          {children}
        </ThemeProvider>
        {/* Counts visits without cookies (github.com/zg0ul/insights). The server sends /_i/* there. */}
        {process.env.NODE_ENV === "production" && <Script src="/_i/s.js" data-site="markdiff.zg0ul.com" />}
      </body>
    </html>
  );
}
