import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Navigation",
};

export default function NavsPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Navigation" description="Navigation pills and link styles." />

      <Card>
        <CardHeader>
          <CardTitle>Nav Pills</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-1 rounded-xl bg-muted/50 p-1">
            <Link
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
              href="/dashboard"
            >
              Dashboard
            </Link>
            <Link
              className="rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground cursor-pointer"
              href="/dashboard/analytics"
            >
              Analytics
            </Link>
            <Link
              className="rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground cursor-pointer"
              href="/app/support-desk/reports"
            >
              Reports
            </Link>
            <Link
              className="rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground cursor-pointer"
              href="/pages/user/settings"
            >
              Settings
            </Link>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Nav Links</CardTitle>
        </CardHeader>
        <CardContent>
          <nav className="flex flex-col gap-1">
            <Link
              className="rounded-lg bg-primary/10 px-4 py-2 text-sm font-medium text-primary"
              href="/pages/user/profile"
            >
              Overview
            </Link>
            <Link
              className="rounded-lg px-4 py-2 text-sm text-muted-foreground hover:bg-muted/50 cursor-pointer"
              href="/pages/misc/associations"
            >
              Members
            </Link>
            <Link
              className="rounded-lg px-4 py-2 text-sm text-muted-foreground hover:bg-muted/50 cursor-pointer"
              href="/pages/user/settings"
            >
              Integrations
            </Link>
            <Link
              className="rounded-lg px-4 py-2 text-sm text-muted-foreground hover:bg-muted/50 cursor-pointer"
              href="/app/ecommerce/billing"
            >
              Billing
            </Link>
            <div className="rounded-lg px-4 py-2 text-sm text-muted-foreground opacity-50 cursor-not-allowed">
              Disabled
            </div>
          </nav>
        </CardContent>
      </Card>
    </div>
  );
}
