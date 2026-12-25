import type { Metadata } from "next";
import { AdminOnly } from "@/components/cham/admin-only";
import { RecordReview } from "@/components/cham/record-review";

export const metadata: Metadata = { title: "Record review" };

export default function Page() {
  return (
    <AdminOnly
      permissions={["LEDGER_READ", "CALENDAR_READ", "CONTACT_READ", "CEREMONY_READ"]}
      requireAll
    >
      <RecordReview />
    </AdminOnly>
  );
}
