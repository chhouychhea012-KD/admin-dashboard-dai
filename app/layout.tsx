import { siteConfig } from "@/config/site";
import { Providers } from "@/components/providers";
import { LocaleProvider } from "@/components/cham/locale";
import { cookies } from "next/headers";
import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "@fontsource/noto-sans-khmer/400.css";
import "@fontsource/noto-sans-khmer/600.css";
import "./globals.css";
export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: { default: "ChamNongDai", template: "%s | ChamNongDai" },
  description: "Private bilingual wedding contribution ledger",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f9fafb" },
    { media: "(prefers-color-scheme: dark)", color: "#0f172a" },
  ],
};
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = (await cookies()).get("cnd-locale")?.value === "en" ? "en" : "km";
  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={GeistSans.variable + " " + GeistMono.variable}
    >
      <body className="min-h-screen antialiased">
        <Providers>
          <LocaleProvider initial={locale}>{children}</LocaleProvider>
        </Providers>
      </body>
    </html>
  );
}
