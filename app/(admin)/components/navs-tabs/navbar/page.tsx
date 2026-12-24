import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Navbar",
};

export default function NavbarPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Navbar" description="Top navigation bar variations." />

      <Card>
        <CardHeader>
          <CardTitle>Default Navbar</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-xl border border-border bg-card px-4 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-6">
                <span className="text-lg font-bold text-primary">Brand</span>
                <nav className="flex flex-wrap items-center gap-2 text-sm sm:gap-4">
                  <Link className="font-medium text-foreground cursor-pointer" href="/dashboard">
                    Home
                  </Link>
                  <Link
                    className="text-muted-foreground hover:text-foreground cursor-pointer"
                    href="/components/cards"
                  >
                    Features
                  </Link>
                  <Link
                    className="text-muted-foreground hover:text-foreground cursor-pointer"
                    href="/pages/pricing"
                  >
                    Pricing
                  </Link>
                  <Link
                    className="text-muted-foreground hover:text-foreground cursor-pointer"
                    href="/pages/landing"
                  >
                    About
                  </Link>
                </nav>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-medium text-primary">
                  U
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Dark Navbar</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-xl bg-slate-900 px-4 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-6">
                <span className="text-lg font-bold text-white">Brand</span>
                <nav className="flex flex-wrap items-center gap-2 text-sm sm:gap-4">
                  <Link className="font-medium text-white cursor-pointer" href="/dashboard">
                    Home
                  </Link>
                  <Link
                    className="text-slate-400 hover:text-white cursor-pointer"
                    href="/app/ecommerce/products"
                  >
                    Products
                  </Link>
                  <Link
                    className="text-slate-400 hover:text-white cursor-pointer"
                    href="/app/social/followers"
                  >
                    Team
                  </Link>
                  <Link
                    className="text-slate-400 hover:text-white cursor-pointer"
                    href="/app/support-desk/contacts"
                  >
                    Contact
                  </Link>
                </nav>
              </div>
              <Link
                href="/auth/simple/login"
                className="rounded-lg bg-white/10 px-3 py-1.5 text-sm text-white"
              >
                Sign In
              </Link>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
