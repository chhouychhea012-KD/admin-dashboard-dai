import type { Metadata } from "next";
import { AdminOnly } from "@/components/cham/admin-only";
import { CalendarView } from "@/components/cham/calendar-view";

export const metadata: Metadata = { title: "Calendar" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string | string[]; obligation?: string | string[] }>;
}) {
  const params = await searchParams;
  const uuid = (v: unknown) =>
    typeof v === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
      ? v
      : undefined;
  return (
    <AdminOnly permissions={["CALENDAR_READ"]}>
      <CalendarView noticeId={uuid(params.notice)} obligationId={uuid(params.obligation)} />
    </AdminOnly>
  );
}
