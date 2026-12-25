"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AuthBrand } from "@/components/layout/auth-brand";
import { LanguageSwitch, useLocale } from "@/components/cham/locale";
import { send, ApiError, type Session } from "@/lib/cham/api";
import { safeReturnPath } from "@/lib/cham/return-path";
export function LoginView({ expired = false }: { expired?: boolean }) {
  const { t } = useLocale();
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const f = new FormData(e.currentTarget);
    try {
      const s = await send<Session>("/auth/login", {
        email: f.get("email"),
        password: f.get("password"),
      });
      document.cookie = "cnd-locale=" + s.locale + "; Path=/; SameSite=Lax; Max-Age=31536000";
      router.replace(
        s.mustChangePassword
          ? "/auth/change-password"
          : safeReturnPath(new URLSearchParams(window.location.search).get("returnTo")),
      );
      router.refresh();
    } catch (e) {
      setError(
        t(e instanceof ApiError && e.status === 429 ? "Request failed" : "Invalid credentials"),
      );
      setBusy(false);
    }
  }
  return (
    <Card className="w-full max-w-md rounded-2xl shadow-dropdown">
      <CardHeader className="px-6 pt-7 pb-2 text-center sm:px-8 sm:pt-8">
        <AuthBrand className="mx-auto mb-5" />
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("Sign in")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("Sign in to your ChamNongDai account.")}
        </p>
        {expired && (
          <p role="status" className="mt-3 rounded-lg bg-muted p-3 text-sm text-muted-foreground">
            {t("Your session expired. Please sign in again.")}
          </p>
        )}
      </CardHeader>
      <CardContent className="px-6 pt-4 pb-6 sm:px-8 sm:pb-8">
        <form onSubmit={submit} className="space-y-5">
          <Input
            label={t("Email")}
            name="email"
            type="email"
            autoComplete="username"
            icon={<Mail className="size-4" />}
            className="h-11"
            required
          />
          <div className="relative">
            <Input
              label={t("Password")}
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              icon={<LockKeyhole className="size-4" />}
              className="h-11 pr-11"
              required
            />
            <button
              type="button"
              aria-label={t(showPassword ? "Hide password" : "Show password")}
              aria-pressed={showPassword}
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-1 bottom-1 flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button className="h-11 w-full" disabled={busy}>
            {t(busy ? "Loading" : "Sign in")}
          </Button>
        </form>
        <div className="mt-6 border-t border-border pt-5">
          <LanguageSwitch variant="segmented" />
        </div>
      </CardContent>
    </Card>
  );
}
