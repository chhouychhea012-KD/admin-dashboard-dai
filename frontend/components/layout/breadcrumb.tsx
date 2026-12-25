"use client";
import { navigation } from "@/config/navigation";
import { useLocale } from "@/components/cham/locale";
import { ChevronRight, Home } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
export function Breadcrumb() {
  const path = usePathname();
  const { t } = useLocale();
  const parts = path.split("/").filter(Boolean);
  const routes = new Map(navigation.flatMap((g) => g.items).map((i) => [i.href, i.title]));
  const names: Record<string, string> = {
    gifts: "All Gift Records",
    obligations: "Contributions",
    people: "People",
    ceremonies: "Ceremonies",
    users: "User Management",
    new: "Add",
    given: "Contributions Given",
    received: "Contributions Received",
    payable: "Payable Contributions",
    receivable: "Receivable Contributions",
    settled: "Settled Contributions",
  };
  return (
    <nav
      aria-label="Breadcrumb"
      className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground"
    >
      <Link href="/dashboard" aria-label={t("Dashboard")}>
        <Home className="size-3.5" />
      </Link>
      {parts.map((part, i) => {
        const href = "/" + parts.slice(0, i + 1).join("/");
        const label =
          routes.get(href) ||
          (part === "new"
            ? (
                {
                  gifts: "Add Gift",
                  people: "Add Person",
                  ceremonies: "Add Ceremony",
                  users: "Add User",
                } as Record<string, string>
              )[parts[0]] || "Add"
            : names[part] || "Details");
        const last = i === parts.length - 1;
        return (
          <span key={href} className="flex items-center gap-1">
            <ChevronRight className="size-3.5" aria-hidden />
            {last ? (
              <span aria-current="page" className="text-foreground">
                {t(label)}
              </span>
            ) : routes.has(href) ? (
              <Link href={href}>{t(label)}</Link>
            ) : (
              <span>{t(label)}</span>
            )}
          </span>
        );
      })}
    </nav>
  );
}
