import { AdminOnly } from "@/components/cham/admin-only";
export default function Layout({ children }: { children: React.ReactNode }) {
  return <AdminOnly permissions={["ROLE_READ", "ROLE_MANAGE"]}>{children}</AdminOnly>;
}
