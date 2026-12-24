"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AuthBrand } from "@/components/layout/auth-brand";
import { LanguageSwitch, useLocale } from "@/components/cham/locale";
import { send, ApiError, type Session } from "@/lib/cham/api";
import { safeReturnPath } from "@/lib/cham/return-path";
export function LoginView() {
  const { t } = useLocale();
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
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
    <Card className="w-full max-w-md shadow-dropdown">
      <CardHeader className="text-center">
        <AuthBrand className="mx-auto mb-2" />
        <CardTitle className="text-2xl">{t("Sign in")}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-4">
          <Input label={t("Email")} name="email" type="email" autoComplete="username" required />
          <Input
            label={t("Password")}
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button className="w-full" disabled={busy}>
            {t(busy ? "Loading" : "Sign in")}
          </Button>
        </form>
        <div className="mt-4 text-center">
          <LanguageSwitch />
        </div>
      </CardContent>
    </Card>
  );
}
