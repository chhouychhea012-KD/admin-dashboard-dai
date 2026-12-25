import { siteConfig } from "@/config/site";
import { Providers } from "@/components/providers";
import { LocaleProvider } from "@/components/cham/locale";
import { cookies } from "next/headers";
import { SIDEBAR_COLLAPSED_COOKIE } from "@/store/sidebar-preference";
import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "@fontsource/battambang/khmer-400.css";
import "@fontsource/battambang/khmer-700.css";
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
  const cookieStore = await cookies();
  const locale = cookieStore.get("cnd-locale")?.value === "en" ? "en" : "km";
  const sidebarCollapsed = cookieStore.get(SIDEBAR_COLLAPSED_COOKIE)?.value === "true";
  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={GeistSans.variable + " " + GeistMono.variable}
    >
      <body className="min-h-screen antialiased">
        <Providers initialSidebarCollapsed={sidebarCollapsed}>
          <LocaleProvider initial={locale}>{children}</LocaleProvider>
        </Providers>
      </body>
    </html>
  );
}
