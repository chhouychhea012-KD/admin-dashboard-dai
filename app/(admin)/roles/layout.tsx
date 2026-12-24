import { AdminOnly } from "@/components/cham/admin-only";
export default function Layout({ children }: { children: React.ReactNode }) {
  return <AdminOnly>{children}</AdminOnly>;
}
