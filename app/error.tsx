"use client";
import { useLocale } from "@/components/cham/locale";
import { Button } from "@/components/ui/button";
import Link from "next/link";
export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useLocale();
  return (
    <main className="mx-auto max-w-lg space-y-4 p-6">
      <h1 className="text-xl font-semibold">{t("Service unavailable")}</h1>
      <p>{t("Please try again or return to sign in.")}</p>
      <div className="flex gap-3">
        <Button onClick={reset}>{t("Retry")}</Button>
        <Link className="text-primary" href="/auth/card/login">
          {t("Sign in")}
        </Link>
      </div>
    </main>
  );
}
