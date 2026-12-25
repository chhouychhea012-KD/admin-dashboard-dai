"use client";
import { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/components/cham/locale";
import { AuthBrand } from "@/components/layout/auth-brand";
import { send } from "@/lib/cham/api";
export function ChangeView() {
  const { t } = useLocale();
  const [error, set] = useState("");
  const [busy, wait] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (f.get("new") !== f.get("confirm")) {
      set(t("Passwords must match"));
      return;
    }
    wait(true);
    try {
      await send("/auth/change-password", {
        currentPassword: f.get("current"),
        newPassword: f.get("new"),
      });
      window.location.replace("/auth/card/login");
    } catch {
      set(t("Request failed"));
      wait(false);
    }
  }
  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <AuthBrand className="mx-auto mb-2" />
        <CardTitle>{t("Change password")}</CardTitle>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={submit}>
          <Input
            name="current"
            label={t("Current password")}
            type="password"
            autoComplete="current-password"
            required
          />
          <Input
            name="new"
            label={t("New password")}
            type="password"
            autoComplete="new-password"
            minLength={12}
            required
          />
          <Input
            name="confirm"
            label={t("Confirm password")}
            type="password"
            autoComplete="new-password"
            required
          />
          {error && <p role="alert">{error}</p>}
          <Button disabled={busy}>{t("Change password")}</Button>
        </form>
      </CardContent>
    </Card>
  );
}
