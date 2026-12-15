import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { SearchBox } from "@/components/search-box";
import { SiteNav, SiteNavLinks } from "@/components/site-nav";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin", "latin-ext"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Tech House Learning Hub",
    template: "%s · Tech House Learning Hub",
  },
  description: "A curated, technique-first library of Tech House production tutorials.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <a
          href="#main"
          className="sr-only z-50 rounded-md bg-accent px-3 py-2 text-black focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to content
        </a>

        <header className="sticky top-0 z-40 border-b border-white/8 bg-background/90 backdrop-blur">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
            <Link href="/" className="flex items-baseline gap-2 font-semibold tracking-tight">
              <span aria-hidden="true" className="font-mono text-accent">
                {"//"}
              </span>
              Tech House Hub
            </Link>
            <Suspense fallback={<SiteNavLinks pathname={null} />}>
              <SiteNav />
            </Suspense>
            <div className="w-full sm:ml-auto sm:w-72">
              <SearchBox id="header-search" />
            </div>
          </div>
        </header>

        <main id="main" className="flex flex-1 flex-col">
          {children}
        </main>

        <footer className="border-t border-white/8">
          <div className="mx-auto max-w-7xl px-4 py-6 text-xs leading-relaxed text-muted sm:px-6">
            <p>
              Tutorials are hosted on YouTube and belong to their creators. This library links to
              and embeds the original videos; it does not host or download any video or audio.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
