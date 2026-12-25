import { redirect } from "next/navigation";
import { getSession } from "@/lib/cham/server";
export async function AdminOnly({
  children,
  permissions,
  requireAll = false,
}: {
  children: React.ReactNode;
  permissions: string[];
  requireAll?: boolean;
}) {
  const session = await getSession();
  if (!session) redirect("/auth/card/login");
  if (
    !(requireAll
      ? permissions.every((p) => session.permissions.includes(p))
      : permissions.some((p) => session.permissions.includes(p)))
  )
    redirect("/dashboard");
  return children;
}
