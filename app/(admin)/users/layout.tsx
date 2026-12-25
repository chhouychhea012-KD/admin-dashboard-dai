import { AdminOnly } from "@/components/cham/admin-only";
export default function Layout({ children }: { children: React.ReactNode }) {
  return <AdminOnly permissions={["USER_READ"]}>{children}</AdminOnly>;
}
