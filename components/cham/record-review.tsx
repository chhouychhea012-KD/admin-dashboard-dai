"use client";

import { useState } from "react";
import Link from "next/link";
import { ClipboardCheck, CalendarPlus, Eye } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { type Page, type Row } from "@/lib/cham/api";
import { useLocale } from "./locale";
import { useResource } from "./use-resource";
import { Panel, ErrorNotice } from "./shared";
import { SelectField } from "./forms";

const issues: [string, string, string][] = [
  ["UNSCHEDULED", "No follow-up date", "An open contribution has no open linked reminder."],
  ["OVERDUE", "Overdue reminder", "The repayment date has passed and the reminder is still open."],
  [
    "CLOSED_LINK",
    "Closed contribution reminder",
    "The linked contribution is closed. Review the reminder status.",
  ],
  [
    "ARCHIVED_LINK",
    "Archived record link",
    "An open reminder links to an archived person or ceremony.",
  ],
];

export function RecordReview() {
  const { t, session } = useLocale();
  const [type, setType] = useState("ALL");
  const [page, setPage] = useState(0);
  const result = useResource<Page>("/record-review?type=" + type + "&page=" + page);
  const canSchedule =
    session?.permissions.includes("CALENDAR_WRITE") && session.permissions.includes("CONTACT_READ");
  function href(row: Row) {
    return row.issue_type === "UNSCHEDULED"
      ? "/obligations/" + row.record_id
      : "/calendar?notice=" + row.record_id;
  }
  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Record review")}
        description={t("Review linked records and follow up on outstanding work.")}
      />
      <Panel className="space-y-4">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="size-5 text-primary" />
          <h2 className="font-semibold">{t("Review items")}</h2>
        </div>
        <div className="max-w-sm">
          <SelectField
            label={t("Type")}
            value={type}
            onChange={(v) => {
              setType(v);
              setPage(0);
            }}
            options={[
              ["ALL", "All"],
              ...issues.map(([key, label]) => [key, label] as [string, string]),
            ]}
          />
        </div>
        <ErrorNotice error={result.error} retry={result.refresh} />
        {result.loading ? (
          <p>{t("Loading")}</p>
        ) : !result.data?.items.length ? (
          <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
            {t("No review items")}
          </p>
        ) : (
          <div className="space-y-3">
            {result.data.items.map((row, i) => {
              const issue = issues.find(([key]) => key === row.issue_type);
              return (
                <div
                  key={String(row.issue_type) + row.record_id + i}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {t(issue?.[1] || "")} · {String(row.person_name)}
                    </p>
                    <p className="text-sm text-muted-foreground">{t(issue?.[2] || "")}</p>
                    {(row.amount != null || row.due_date) && (
                      <p className="mt-1 text-sm">
                        {row.amount != null
                          ? String(row.amount) + " " + String(row.currency || "")
                          : ""}{" "}
                        {row.due_date ? " · " + row.due_date : ""}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm"
                      href={href(row)}
                    >
                      <Eye className="size-4" />
                      {t("View")}
                    </Link>
                    {row.issue_type === "UNSCHEDULED" && canSchedule && (
                      <Link
                        className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground"
                        href={"/calendar?obligation=" + row.record_id}
                      >
                        <CalendarPlus className="size-4" />
                        {t("Schedule reminder")}
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <Button variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>
            {t("Previous")}
          </Button>
          <span className="text-sm text-muted-foreground">
            {result.data?.totalElements ?? 0} {t("Records")}
          </span>
          <Button
            variant="outline"
            disabled={!result.data || page + 1 >= result.data.totalPages}
            onClick={() => setPage(page + 1)}
          >
            {t("Next")}
          </Button>
        </div>
      </Panel>
    </div>
  );
}
