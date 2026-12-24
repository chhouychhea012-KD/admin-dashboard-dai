"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useTheme } from "next-themes";
import {
  Bell,
  Maximize2,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sun,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setSidebarOpen, toggleCollapse } from "@/store/slices/sidebar-slice";
import { navigation } from "@/config/navigation";
import { useLocal } from "@/lib/use-local";
import { UserMenu } from "./user-menu";

const pages = navigation.flatMap((group) => group.items.flatMap((item) => item.children ?? [item]));
const action =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-muted";

export function Header() {
  const dispatch = useAppDispatch();
  const { isCollapsed } = useAppSelector((state) => state.sidebar);
  const { resolvedTheme, setTheme } = useTheme();
  const [read] = useLocal("readAll", false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const router = useRouter();
  const results = pages
    .filter((page) =>
      (page.title + " " + page.href).toLowerCase().includes(query.trim().toLowerCase()),
    )
    .slice(0, 8);
  function close() {
    setOpen(false);
    setQuery("");
  }
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
      if (e.key === "Escape") {
        setOpen(false);
        setQuery("");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card px-4 lg:px-5">
      <div className="flex h-[68px] items-center gap-3">
        <button
          className={action + " lg:hidden"}
          aria-label="Open sidebar"
          onClick={() => dispatch(setSidebarOpen(true))}
        >
          <Menu className="h-5 w-5" />
        </button>
        <button
          className={action + " hidden lg:flex"}
          aria-label="Toggle sidebar"
          onClick={() => dispatch(toggleCollapse())}
        >
          {isCollapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </button>
        <div className="relative min-w-0 flex-1">
          {open ? (
            <>
              <div className="flex h-10 items-center gap-2 rounded-lg border border-border px-3">
                <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
                <input
                  autoFocus
                  aria-label="Search pages"
                  placeholder="Search pages..."
                  className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && results[0]) {
                      router.push(results[0].href);
                      close();
                    }
                  }}
                />
                <button aria-label="Close search" onClick={close}>
                  ×
                </button>
              </div>
              <div className="absolute inset-x-0 top-12 rounded-lg border border-border bg-card p-2 shadow-dropdown">
                {results.map((page) => (
                  <Link
                    key={page.href}
                    href={page.href}
                    onClick={close}
                    className="block rounded-md p-2 text-sm hover:bg-muted"
                  >
                    {page.title}
                  </Link>
                ))}
                {!results.length && <p className="p-2 text-sm">No matching pages</p>}
              </div>
            </>
          ) : (
            <button
              onClick={() => setOpen(true)}
              className="flex h-10 w-full max-w-xl items-center gap-2 rounded-xl border border-border bg-background px-3 text-sm text-muted-foreground"
            >
              <Search className="h-4 w-4" />
              <span className="hidden flex-1 text-left sm:inline">
                Search dashboards, apps, components...
              </span>
              <kbd className="ml-auto hidden sm:inline">Ctrl K</kbd>
            </button>
          )}
        </div>
        <button
          className={action + " hidden md:flex"}
          aria-label="Toggle fullscreen"
          onClick={() => {
            if (document.fullscreenElement) void document.exitFullscreen();
            else void document.documentElement.requestFullscreen();
          }}
        >
          <Maximize2 className="h-4 w-4" />
        </button>
        <button
          className={action}
          aria-label="Toggle theme"
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
        >
          <Sun className="hidden h-4 w-4 dark:block" />
          <Moon className="h-4 w-4 dark:hidden" />
        </button>
        <Link
          href="/app/social/notifications"
          aria-label="Notifications"
          className={action + " relative"}
        >
          <Bell className="h-4 w-4" />
          {!read && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-destructive" />}
        </Link>
        <UserMenu />
      </div>
    </header>
  );
}
