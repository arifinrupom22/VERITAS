import { ClerkProvider } from "@clerk/nextjs";
import { shadcn } from "@clerk/ui/themes";
import type { Metadata, Viewport } from "next";
import { Fraunces, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import type { ReactNode } from "react";

import { HashScroll } from "@/components/layout/hash-scroll";
import { SiteBackdrop } from "@/components/layout/site-backdrop";
import { siteConfig } from "@/lib/site-config";

import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  variable: "--font-plex-sans",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  variable: "--font-plex-mono",
  display: "swap",
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: {
    default: siteConfig.name + " — " + siteConfig.tagline,
    template: "%s · " + siteConfig.name,
  },
  description: siteConfig.description,
  applicationName: siteConfig.name,
};

export const viewport: Viewport = {
  themeColor: "#f2ecdf",
  colorScheme: "light",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${plexSans.variable} ${plexMono.variable}`}
    >
      <body className="min-h-dvh font-sans text-foreground antialiased">
        <ClerkProvider appearance={{ theme: shadcn }}>
          <SiteBackdrop />
          <noscript>
            <style>{`.reveal{opacity:1!important;transform:none!important}`}</style>
          </noscript>
          <HashScroll />
          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}
