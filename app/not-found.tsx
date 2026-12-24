"use client";
import { useLocale } from "@/components/cham/locale";
import Link from "next/link";
export default function NotFound() {
  const { t } = useLocale();
  return (
    <main className="mx-auto max-w-lg space-y-4 p-6">
      <h1 className="text-xl font-semibold">{t("Page not found")}</h1>
      <Link className="text-primary" href="/">
        {t("Go to dashboard")}
      </Link>
    </main>
  );
}
