"use client";
import { Menu, Moon, Sun, PanelLeftClose, PanelLeftOpen, Search } from "lucide-react";
import { useTheme } from "next-themes";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setSidebarOpen, setCollapsed } from "@/store/slices/sidebar-slice";
import { SIDEBAR_COLLAPSED_COOKIE } from "@/store/sidebar-preference";
import { navigation, canSee } from "@/config/navigation";
import { useLocale, LanguageSwitch } from "@/components/cham/locale";
import { UserMenu } from "./user-menu";
import { LogoMark } from "@/components/ui/logo";
const action =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-muted";
export function Header() {
  const dispatch = useAppDispatch();
  const { isCollapsed } = useAppSelector((s) => s.sidebar);
  const { resolvedTheme, setTheme } = useTheme();
  const { t, session } = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const pages = navigation
    .flatMap((g) => g.items)
    .filter(
      (p) =>
        canSee(p.href, session?.permissions ?? []) &&
        t(p.title).toLowerCase().includes(q.toLowerCase()),
    )
    .slice(0, 8);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card px-4 lg:px-5">
      <div className="flex h-[68px] items-center gap-2 sm:gap-3">
        <button
          className={action + " lg:hidden"}
          aria-label={t("Open sidebar")}
          onClick={() => dispatch(setSidebarOpen(true))}
        >
          <Menu className="size-5" />
        </button>
        <Link href="/dashboard" aria-label="ChamNongDai dashboard" className="shrink-0 lg:hidden">
          <LogoMark showWordmark={false} />
        </Link>
        <button
          className={action + " hidden lg:flex"}
          aria-label={t("Toggle sidebar")}
          aria-expanded={!isCollapsed}
          onClick={() => {
            const collapsed = !isCollapsed;
            const secure = window.location.protocol === "https:" ? "; Secure" : "";
            document.cookie = `${SIDEBAR_COLLAPSED_COOKIE}=${collapsed}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
            dispatch(setCollapsed(collapsed));
          }}
        >
          {isCollapsed ? (
            <PanelLeftOpen className="size-4" />
          ) : (
            <PanelLeftClose className="size-4" />
          )}
        </button>
        <div className="relative min-w-0 flex-1">
          {open ? (
            <>
              <div className="flex items-center gap-2 rounded-lg border border-border p-2">
                <Search className="size-4 shrink-0" />
                <input
                  autoFocus
                  aria-label={t("Search")}
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && pages[0]) {
                      router.push(pages[0].href);
                      setOpen(false);
                      setQ("");
                    }
                  }}
                />
                <button aria-label={t("Close search")} onClick={() => setOpen(false)}>
                  ×
                </button>
              </div>
              <div className="absolute inset-x-0 top-12 rounded-lg border border-border bg-card p-2 shadow-dropdown">
                {pages.map((p) => (
                  <Link
                    key={p.href}
                    href={p.href}
                    onClick={() => {
                      setOpen(false);
                      setQ("");
                    }}
                    className="block p-2 text-sm hover:bg-muted"
                  >
                    {t(p.title)}
                  </Link>
                ))}
              </div>
            </>
          ) : (
            <button
              className="flex h-10 w-full max-w-xl items-center gap-2 rounded-xl border border-border px-3 text-sm text-muted-foreground"
              aria-label={t("Search")}
              onClick={() => setOpen(true)}
            >
              <Search className="size-4" />
              <span className="hidden sm:inline">{t("Search")}</span>
            </button>
          )}
        </div>
        <LanguageSwitch />
        <button
          className={action}
          aria-label={t("Toggle theme")}
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
        >
          {resolvedTheme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </button>
        <UserMenu />
      </div>
    </header>
  );
}
