"use client";
import { useRef, useState } from "react";
import { FileSpreadsheet, FileText, Globe, Info, Pencil, UserRound } from "lucide-react";
import { useSearchParams, useRouter } from "next/navigation";
import { useLocale } from "./locale";
import { useResource } from "./use-resource";
import { Panel, ErrorNotice, display, fieldNames, statusLabel } from "./shared";
import { SelectField, DirectorySelect } from "./forms";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/layout/page-header";
import { send, ApiError, redirectExpiredSession, type Row, type Session } from "@/lib/cham/api";
import { toast } from "sonner";
import { ReportVisuals } from "./report-visuals";
import { ProfilePhoto } from "./profile-photo";
import { Dialog } from "@/components/ui/dialog";
import { FormActions } from "./form-actions";
import { PermissionList } from "./permissions";

type Report = {
  columns: string[];
  revision: string;
  rows: Row[];
  totals: Record<string, Record<string, string>>;
  count: number;
  generatedAt: string;
  basis: string;
  owner: string;
  scope: string;
  currentObligations?: Row[];
};
const types: [string, string][] = [
  ["CASH", "Cash movements"],
  ["GIVEN", "Contributions Given"],
  ["RECEIVED", "Contributions Received"],
  ["PAYABLE", "Payable Contributions"],
  ["RECEIVABLE", "Receivable Contributions"],
  ["SETTLED", "Settled Contributions"],
  ["PERSON", "Person report"],
  ["CEREMONY", "Ceremony report"],
  ["MONTHLY", "Monthly report"],
  ["YEARLY", "Yearly report"],
];
export function ReportsView() {
  const { t, locale, session } = useLocale();
  const params = useSearchParams();
  const [type, setType] = useState(
    params.get("personId")
      ? "PERSON"
      : params.get("ceremonyId")
        ? "CEREMONY"
        : types.some(([id]) => id === params.get("type"))
          ? params.get("type")!
          : "CASH",
  );
  const [start, setStart] = useState(params.get("startDate") || "");
  const [end, setEnd] = useState(params.get("endDate") || "");
  const [currency, setCurrency] = useState(
    ["USD", "KHR"].includes(params.get("currency") || "") ? params.get("currency")! : "",
  );
  const [person, setPerson] = useState(params.get("personId") || "");
  const [ceremony, setCeremony] = useState(params.get("ceremonyId") || "");
  const [status, setStatus] = useState("SETTLED");
  const [direction, setDirection] = useState("");
  const [purpose, setPurpose] = useState("");
  const [includeReversed, setIncludeReversed] = useState(false);
  const [query, setQuery] = useState<string | null>(() =>
    (type === "PERSON" && !person) || (type === "CEREMONY" && !ceremony) ? null : buildQuery(),
  );
  const [page, setPage] = useState(0);
  const [downloadError, setDownloadError] = useState<ApiError | null>(null);
  const [downloading, setDownloading] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const report = useResource<Report>(query ? "/reports/preview?" + query : null);
  async function download(format: "csv" | "xlsx" | "pdf", filters: string, revision?: string) {
    setDownloading(true);
    setDownloadError(null);
    try {
      const parameters = new URLSearchParams(filters);
      parameters.set("format", format);
      if (revision) parameters.set("revision", revision);
      const r = await fetch("/api/v1/reports/export?" + parameters.toString(), {
        cache: "no-store",
      });
      if (!r.ok) {
        if (r.status === 401) redirectExpiredSession();
        const body = await r.json().catch(() => ({ code: "REQUEST_FAILED" }));
        throw new ApiError(r.status, body.code || "REQUEST_FAILED");
      }
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download =
        r.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1] ||
        "report." + format;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success(t("Report exported"));
    } catch (e) {
      setDownloadError(e instanceof ApiError ? e : new ApiError(0, "REQUEST_FAILED"));
    } finally {
      setDownloading(false);
    }
  }
  function buildQuery() {
    const p = new URLSearchParams({ type });
    if (start) p.set("startDate", start);
    if (end) p.set("endDate", end);
    if (currency) p.set("currency", currency);
    if (type === "SETTLED") p.set("status", status);
    if (type === "PERSON" && person) p.set("personId", person);
    if (type === "CEREMONY" && ceremony) p.set("ceremonyId", ceremony);
    const cash = !["PAYABLE", "RECEIVABLE", "SETTLED"].includes(type);
    if (cash && !["GIVEN", "RECEIVED"].includes(type) && direction) p.set("direction", direction);
    if (cash && purpose) p.set("purpose", purpose);
    if (["CASH", "GIVEN", "RECEIVED", "PERSON", "CEREMONY"].includes(type) && includeReversed)
      p.set("includeReversed", "true");
    return p.toString();
  }
  function preview() {
    setDownloadError(null);
    const nextQuery = buildQuery();
    setPage(0);
    if (query === nextQuery) report.refresh();
    else setQuery(nextQuery);
  }
  function exportCurrent(format: "csv" | "xlsx") {
    if (!formRef.current?.reportValidity()) return;
    void download(format, buildQuery());
  }
  return (
    <div className="min-w-0 space-y-6">
      <PageHeader title={t("Reports")} description={t("Review and export contribution reports.")} />
      <div className="print:hidden">
        <Panel className="w-full">
          <form
            ref={formRef}
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              preview();
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <SelectField
                label={t("Report type")}
                value={type}
                onChange={setType}
                options={types}
              />
              <SelectField
                label={t("Currency")}
                value={currency}
                onChange={setCurrency}
                options={[
                  ["", "All"],
                  ["USD", "USD"],
                  ["KHR", "KHR"],
                ]}
              />
              <Input
                label={t("Start date")}
                type="date"
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
              <Input
                label={t("End date")}
                type="date"
                min={start}
                value={end}
                onChange={(e) => setEnd(e.target.value)}
              />
              {!["PAYABLE", "RECEIVABLE", "SETTLED", "GIVEN", "RECEIVED"].includes(type) && (
                <SelectField
                  label={t("Direction")}
                  value={direction}
                  onChange={setDirection}
                  options={[
                    ["", "All"],
                    ["GIVEN", "Given"],
                    ["RECEIVED", "Received"],
                  ]}
                />
              )}
              {!["PAYABLE", "RECEIVABLE", "SETTLED"].includes(type) && (
                <SelectField
                  label={t("Purpose")}
                  value={purpose}
                  onChange={setPurpose}
                  options={[
                    ["", "All"],
                    ["ORIGINAL_GIFT", "Original gift"],
                    ["RETURN_GIFT", "Return gift"],
                  ]}
                />
              )}
              {["CASH", "GIVEN", "RECEIVED", "PERSON", "CEREMONY"].includes(type) && (
                <Checkbox
                  label={t("Include reversed")}
                  checked={includeReversed}
                  onChange={(e) => setIncludeReversed(e.target.checked)}
                />
              )}
              {type === "SETTLED" && (
                <SelectField
                  label={t("Status filter")}
                  value={status}
                  onChange={setStatus}
                  options={[
                    ["SETTLED", "Settled"],
                    ["WAIVED", "Waived"],
                    ["CANCELLED", "Cancelled"],
                    ["ALL", "All closed states"],
                  ]}
                />
              )}
              {type === "PERSON" && (
                <DirectorySelect
                  entity="people"
                  value={person}
                  onChange={setPerson}
                  required
                  lookup
                />
              )}
              {type === "CEREMONY" && (
                <DirectorySelect
                  entity="ceremonies"
                  value={ceremony}
                  onChange={setCeremony}
                  required
                  lookup
                />
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button>{t("Preview")}</Button>
            </div>
            {session?.permissions.includes("REPORT_EXPORT") && (
              <section
                className="space-y-3 border-t border-border pt-4"
                aria-label={t("Export report")}
              >
                <div>
                  <h2 className="font-semibold">{t("Export report")}</h2>
                  <p className="text-sm text-muted-foreground">
                    {t("Download using the current filters.")}
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 p-4">
                    <div className="flex items-center gap-3">
                      <span className="rounded-lg bg-primary/10 p-2 text-primary">
                        <FileText className="size-5" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="font-medium">CSV</p>
                        <p className="text-xs text-muted-foreground">
                          {t("Plain table for imports and analysis.")}
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={downloading}
                      onClick={() => exportCurrent("csv")}
                    >
                      {t("Export")} CSV
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 p-4">
                    <div className="flex items-center gap-3">
                      <span className="rounded-lg bg-success/10 p-2 text-success">
                        <FileSpreadsheet className="size-5" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="font-medium">Excel (.xlsx)</p>
                        <p className="text-xs text-muted-foreground">
                          {t("Formatted columns, filters and summary sheet.")}
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={downloading}
                      onClick={() => exportCurrent("xlsx")}
                    >
                      {t("Export")} XLSX
                    </Button>
                  </div>
                </div>
              </section>
            )}
            {query && query !== buildQuery() && (
              <p role="status" className="text-sm text-muted-foreground">
                {t("Preview to apply changed filters.")}
              </p>
            )}
            <ErrorNotice error={downloadError} />
          </form>
        </Panel>
      </div>
      {query && (
        <div className="space-y-5">
          <ErrorNotice error={report.error} retry={report.refresh} />
          {report.loading ? (
            <p>{t("Loading")}</p>
          ) : (
            report.data && (
              <>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-semibold">
                      {t(
                        types.find(([id]) => id === new URLSearchParams(query).get("type"))?.[1] ||
                          "Reports",
                      )}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {report.data.scope} · {report.data.count} {t("Records")}
                      {report.data.owner !== report.data.scope && " · " + report.data.owner}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t("Generated")} ·{" "}
                      {new Intl.DateTimeFormat(locale === "km" ? "km-KH" : "en-GB", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: "Asia/Phnom_Penh",
                      }).format(new Date(report.data.generatedAt))}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 print:hidden">
                    <Button variant="outline" onClick={() => window.print()}>
                      {t("Print")}
                    </Button>
                    {session?.permissions.includes("REPORT_EXPORT") && (
                      <Button
                        variant="outline"
                        disabled={downloading}
                        onClick={() => void download("pdf", query, report.data!.revision)}
                      >
                        {t("Export")} PDF
                      </Button>
                    )}
                  </div>
                </div>
                <p className="mb-3 text-sm">{t(report.data.basis)}</p>
                <p className="hidden text-sm print:block">
                  {t("Filters")} ·{" "}
                  {Array.from(new URLSearchParams(query).entries())
                    .filter(([k]) => !["personId", "ceremonyId"].includes(k))
                    .map(([k, v]) =>
                      k === "type"
                        ? t(types.find(([id]) => id === v)?.[1] || v)
                        : t(statusLabel(v)),
                    )
                    .join(" · ")}
                </p>
                <ReportVisuals
                  report={report.data}
                  preferredCurrency={
                    new URLSearchParams(query).get("currency") || session?.currency || "USD"
                  }
                />
                <div className="mb-4 hidden gap-2 print:grid sm:grid-cols-2">
                  {Object.entries(report.data.totals).map(([cur, totals]) => (
                    <div key={cur} className="rounded-lg bg-muted p-3 text-sm">
                      <strong>{cur}</strong>
                      {Object.entries(totals).map(([k, v]) => (
                        <p key={k}>
                          {t(k)} · {v}
                        </p>
                      ))}
                    </div>
                  ))}
                </div>
                <Panel>
                  <h2 className="mb-4 text-base font-semibold">{t("Report records")}</h2>
                  {report.data.rows.length ? (
                    <div className="overflow-x-auto">
                      <table className="data-table w-full text-left text-sm">
                        <thead>
                          <tr>
                            {report.data!.columns.map((k) => (
                              <th key={k} className="px-3 py-2">
                                {t(fieldNames[k] || k)}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {report.data.rows.map((r, i) => (
                            <tr
                              key={i}
                              className={
                                "border-t border-border " +
                                (i < page * 20 || i >= (page + 1) * 20
                                  ? "hidden print:table-row"
                                  : "")
                              }
                            >
                              {report.data!.columns.map((k) => (
                                <td key={k} className="px-3 py-2">
                                  {[
                                    "direction",
                                    "purpose",
                                    "kind",
                                    "state",
                                    "payment_method",
                                  ].includes(k)
                                    ? t(statusLabel(r[k]))
                                    : display(r[k])}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p>{t("No records")}</p>
                  )}
                  {report.data.currentObligations && (
                    <section className="mt-5">
                      <h2 className="mb-3 font-semibold">{t("Current outstanding")}</h2>
                      {report.data.currentObligations.length ? (
                        <div className="overflow-x-auto">
                          <table className="data-table w-full text-left text-sm">
                            <thead>
                              <tr>
                                {[
                                  "kind",
                                  "expected",
                                  "returned",
                                  "waived",
                                  "remaining",
                                  "currency",
                                  "state",
                                ].map((k) => (
                                  <th key={k} className="px-3 py-2">
                                    {t(fieldNames[k] || k)}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {report.data.currentObligations.map((r, i) => (
                                <tr key={i} className="border-t border-border">
                                  {[
                                    "kind",
                                    "expected",
                                    "returned",
                                    "waived",
                                    "remaining",
                                    "currency",
                                    "state",
                                  ].map((k) => (
                                    <td key={k} className="px-3 py-2">
                                      {["kind", "state"].includes(k)
                                        ? t(statusLabel(r[k]))
                                        : display(r[k])}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground">{t("No records")}</p>
                      )}
                    </section>
                  )}
                  {report.data.rows.length > 20 && (
                    <div className="mt-3 flex items-center justify-between print:hidden">
                      <Button
                        variant="outline"
                        disabled={page === 0}
                        onClick={() => setPage(page - 1)}
                      >
                        {t("Previous")}
                      </Button>
                      <span>
                        {page + 1} / {Math.ceil(report.data.rows.length / 20)}
                      </span>
                      <Button
                        variant="outline"
                        disabled={(page + 1) * 20 >= report.data.rows.length}
                        onClick={() => setPage(page + 1)}
                      >
                        {t("Next")}
                      </Button>
                    </div>
                  )}
                </Panel>
              </>
            )
          )}
        </div>
      )}
    </div>
  );
}
export function SettingsView() {
  const { t, setLocale, session } = useLocale();
  const router = useRouter();
  const p = useResource<Session & { version: number }>("/profile");
  const [draft, setDraft] = useState<{
    name: string;
    locale: "km" | "en";
    currency: "USD" | "KHR";
  } | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const value = draft || p.data;
  async function save() {
    if (!value || !p.data) return;
    setBusy(true);
    try {
      await send(
        "/profile",
        {
          name: value.name,
          locale: value.locale,
          currency: value.currency,
          version: p.data.version,
        },
        "PATCH",
      );
      setDraft(null);
      setEditing(false);
      p.refresh();
      await setLocale(value.locale, false);
      router.refresh();
      toast.success(t("Saved"));
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError(0, "REQUEST_FAILED"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Settings & Profile")}
        description={t("Manage your profile and preferences.")}
      />
      <ErrorNotice error={p.error} retry={p.refresh} />
      {p.loading && (
        <Panel>
          <p className="text-sm text-muted-foreground">{t("Loading")}</p>
        </Panel>
      )}
      {p.data && (
        <>
          <Panel className="overflow-hidden p-0 sm:p-0 lg:p-0">
            <div className="h-1.5 bg-primary/80" aria-hidden="true" />
            <div className="bg-gradient-to-r from-primary/5 to-transparent p-5 sm:p-6 lg:p-8">
              <ProfilePhoto
                name={p.data.name}
                role={p.data.role === "ADMIN" ? "Administrator" : p.data.role}
                revision={p.data.avatarRevision}
                editable={!!session?.permissions.includes("PROFILE_UPDATE")}
                onUpdated={() => {
                  p.refresh();
                  router.refresh();
                }}
              />
            </div>
          </Panel>
          <div className="grid min-w-0 gap-6 lg:grid-cols-2">
            <Panel>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="rounded-lg bg-primary/10 p-2 text-primary">
                    <UserRound className="size-5" aria-hidden="true" />
                  </span>
                  <h2 className="font-semibold">{t("Account details")}</h2>
                </div>
                {session?.permissions.includes("PROFILE_UPDATE") && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setDraft(null);
                      setError(null);
                      setEditing(true);
                    }}
                  >
                    <Pencil className="size-4" aria-hidden="true" />
                    {t("Edit")}
                  </Button>
                )}
              </div>
              <dl className="divide-y divide-border">
                {[
                  ["Name", p.data.name],
                  ["Email", p.data.email],
                ].map(([label, content]) => (
                  <div key={label} className="py-3 first:pt-0 last:pb-0">
                    <dt className="text-sm text-muted-foreground">{t(label)}</dt>
                    <dd className="mt-1 break-words font-medium">{content}</dd>
                  </div>
                ))}
              </dl>
            </Panel>
            <Panel>
              <div className="mb-5 flex items-center gap-3">
                <span className="rounded-lg bg-primary/10 p-2 text-primary">
                  <Globe className="size-5" aria-hidden="true" />
                </span>
                <h2 className="font-semibold">{t("Preferences")}</h2>
              </div>
              <dl className="divide-y divide-border">
                {[
                  ["Language", p.data.locale === "km" ? "Khmer" : "English"],
                  ["Currency", p.data.currency],
                ].map(([label, content]) => (
                  <div key={label} className="py-3 first:pt-0 last:pb-0">
                    <dt className="text-sm text-muted-foreground">{t(label)}</dt>
                    <dd className="mt-1 font-medium">{t(content)}</dd>
                  </div>
                ))}
              </dl>
            </Panel>
          </div>
          <Panel className="space-y-3">
            <h2 className="font-semibold">{t("Effective permissions")}</h2>
            <p className="text-sm text-muted-foreground">
              {t("Permissions granted by this account’s role.")}
            </p>
            <PermissionList permissions={p.data.permissions} />
          </Panel>
        </>
      )}
      {editing && value && (
        <Dialog
          wide
          title={t("Settings & Profile")}
          closeLabel={t("Close")}
          onClose={() => {
            setEditing(false);
            setDraft(null);
            setError(null);
          }}
        >
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={t("Name")}
                required
                maxLength={120}
                value={value.name}
                onChange={(e) => setDraft({ ...value, name: e.target.value })}
              />
              <Input label={t("Email")} value={p.data?.email || ""} disabled />
              <SelectField
                label={t("Language")}
                value={value.locale}
                onChange={(v) => setDraft({ ...value, locale: v as "km" | "en" })}
                options={[
                  ["km", "ខ្មែរ"],
                  ["en", "English"],
                ]}
              />
              <SelectField
                label={t("Currency")}
                value={value.currency}
                onChange={(v) => setDraft({ ...value, currency: v as "USD" | "KHR" })}
                options={[
                  ["USD", "USD"],
                  ["KHR", "KHR"],
                ]}
              />
            </div>
            <ErrorNotice error={error} />
            <FormActions
              busy={busy}
              onCancel={() => {
                setEditing(false);
                setDraft(null);
                setError(null);
              }}
            />
          </form>
        </Dialog>
      )}
      <Panel className="flex items-start gap-3">
        <span className="rounded-lg bg-muted p-2 text-muted-foreground">
          <Info className="size-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="font-semibold">{t("About ChamNongDai")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("Manage wedding contributions and repayment records.")}
          </p>
        </div>
      </Panel>
    </div>
  );
}
