import { Suspense } from "react";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { safeReturnPath } from "@/lib/cham/return-path";
import Loading from "./loading";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { LocaleProvider } from "@/components/cham/locale";
import { getSession } from "@/lib/cham/server";
export const dynamic = "force-dynamic";
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) {
    const path = safeReturnPath((await headers()).get("x-cnd-return-path"));
    redirect("/auth/card/login?returnTo=" + encodeURIComponent(path));
  }
  if (session.mustChangePassword) redirect("/auth/change-password");
  return (
    <LocaleProvider initial={session.locale} session={session}>
      <div className="flex h-screen overflow-hidden">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <Header />
          <main className="min-w-0 flex-1 overflow-y-auto p-4 md:p-6 xl:p-8">
            <Suspense fallback={<Loading />}>{children}</Suspense>
            <Footer />
          </main>
        </div>
      </div>
    </LocaleProvider>
  );
}
