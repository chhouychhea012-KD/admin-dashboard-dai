import type { Metadata } from "next";
import { Dashboard } from "@/components/cham/dashboard";
import { getSession } from "@/lib/cham/server";
import { navigation, canSee } from "@/config/navigation";
import { redirect } from "next/navigation";
export const metadata: Metadata = { title: "Dashboard" };
export default async function DashboardPage() {
  const session = await getSession();
  if (session && !session.permissions.includes("LEDGER_READ")) {
    const first = navigation
      .flatMap((g) => g.items)
      .find((i) => i.href !== "/dashboard" && canSee(i.href, session.permissions));
    if (first) redirect(first.href);
    return (
      <p className="text-muted-foreground">
        {session.locale === "km"
          ? "គណនីនេះមិនទាន់មានសិទ្ធិចូលប្រើម៉ូឌុលទេ។"
          : "No modules are assigned to your role."}
      </p>
    );
  }
  return <Dashboard />;
}
