import { redirect } from "next/navigation";
import { getSession } from "@/lib/cham/server";
export async function AdminOnly({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/auth/card/login");
  if (session.role !== "ADMIN") redirect("/dashboard");
  return children;
}
