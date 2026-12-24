"use client";
import { useState } from "react";
import Link from "next/link";
import { LogOut, Settings } from "lucide-react";
import { useLocale } from "@/components/cham/locale";
import { send } from "@/lib/cham/api";
import { toast } from "sonner";
export function UserMenu() {
  const { session, t } = useLocale();
  const [open, set] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!session) return null;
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
    <div className="relative">
      <button
        className="max-w-28 truncate rounded-xl border border-border px-3 py-2 text-sm font-medium sm:max-w-48"
        aria-expanded={open}
        onClick={() => set(!open)}
      >
        {session.name}
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-50 w-56 space-y-2 rounded-xl border border-border bg-card p-3 shadow-dropdown">
          <p className="break-all text-xs text-muted-foreground">{session.email}</p>
          <Link
            href="/settings"
            onClick={() => set(false)}
            className="flex items-center gap-2 text-sm"
          >
            <Settings className="size-4" />
            {t("Settings & Profile")}
          </Link>
          <button
            disabled={busy}
            onClick={logout}
            className="flex items-center gap-2 text-sm text-destructive"
          >
            <LogOut className="size-4" />
            {t("Sign out")}
          </button>
        </div>
      )}
    </div>
  );
}
