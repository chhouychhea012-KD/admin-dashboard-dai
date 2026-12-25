"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, LogOut, UserRoundPen } from "lucide-react";
import { useLocale } from "@/components/cham/locale";
import { Avatar } from "@/components/ui/avatar";
import { send } from "@/lib/cham/api";
import { profileAvatarUrl } from "@/lib/cham/avatar";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export function UserMenu() {
  const { session, t } = useLocale();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  if (!session) return null;
  const avatar = profileAvatarUrl(session.avatarRevision);

  async function logout() {
    setBusy(true);
    try {
      await send("/auth/logout", {});
      window.location.replace("/auth/card/login");
    } catch {
      toast.error(t("Request failed"));
      setBusy(false);
    }
  }

  return (
    <div className="relative shrink-0" ref={container}>
      <button
        ref={trigger}
        type="button"
        className="flex h-11 items-center gap-2 rounded-full border border-border bg-card p-1 pr-2 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
        aria-expanded={open}
        aria-controls="account-panel"
        aria-label={t("Profile") + ": " + session.name}
        onClick={() => setOpen(!open)}
      >
        <span aria-hidden="true">
          <Avatar src={avatar} name={session.name} size="sm" className="size-9 ring-1 ring-border" />
        </span>
        <span className="hidden max-w-36 truncate text-sm font-medium sm:block">{session.name}</span>
        <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div id="account-panel" className="absolute right-0 top-14 z-50 w-72 overflow-hidden rounded-xl border border-border bg-card shadow-dropdown">
          <div className="flex items-center gap-3 border-b border-border p-4">
            <Avatar src={avatar} name={session.name} size="lg" className="ring-1 ring-border" />
            <div className="min-w-0">
              <p className="truncate font-semibold">{session.name}</p>
              <p className="truncate text-xs text-muted-foreground">{session.email}</p>
              <p className="mt-1 text-xs font-medium text-primary">{session.role}</p>
            </div>
          </div>
          <div className="space-y-1 p-2">
            <Link
              href="/settings"
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-muted"
            >
              <UserRoundPen className="size-4" />{t("Edit profile")}
            </Link>
            <button
              type="button"
              disabled={busy}
              onClick={() => void logout()}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-destructive hover:bg-destructive/10"
            >
              <LogOut className="size-4" />{t("Sign out")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
