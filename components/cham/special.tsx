"use client";
import { useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useLocale } from "./locale";
import { useResource } from "./use-resource";
import { Panel, ErrorNotice, display, fieldNames, statusLabel } from "./shared";
import { SelectField, DirectorySelect } from "./forms";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/layout/page-header";
import { send, ApiError, type Row, type Session } from "@/lib/cham/api";
import { toast } from "sonner";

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
  const { t } = useLocale();
  const params = useSearchParams();
  const [type, setType] = useState(
    params.get("personId") ? "PERSON" : params.get("ceremonyId") ? "CEREMONY" : "CASH",
  );
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [currency, setCurrency] = useState("");
  const [person, setPerson] = useState(params.get("personId") || "");
  const [ceremony, setCeremony] = useState(params.get("ceremonyId") || "");
  const [query, setQuery] = useState<string | null>(null);
  const [status, setStatus] = useState("SETTLED");
  const [direction, setDirection] = useState("");
  const [purpose, setPurpose] = useState("");
  const [includeReversed, setIncludeReversed] = useState(false);
  const [page, setPage] = useState(0);
  const [downloadError, setDownloadError] = useState<ApiError | null>(null);
  const [downloading, setDownloading] = useState(false);
  const report = useResource<Report>(query ? "/reports/preview?" + query : null);
  async function download(format: string) {
    if (!report.data || !query) return;
    setDownloading(true);
    setDownloadError(null);
    try {
      const r = await fetch(
        "/api/v1/reports/export?" +
          query +
          "&format=" +
          format +
          "&revision=" +
          report.data.revision,
        { cache: "no-store" },
      );
      if (!r.ok) {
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
    } catch (e) {
      setDownloadError(e instanceof ApiError ? e : new ApiError(0, "REQUEST_FAILED"));
    } finally {
      setDownloading(false);
    }
  }
  function preview() {
    setDownloadError(null);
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
    setPage(0);
    if (query === p.toString()) report.refresh();
    else setQuery(p.toString());
  }
  return (
    <div className="space-y-6">
      <PageHeader title={t("Reports")} />
      <div className="print:hidden">
        <Panel>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              preview();
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={includeReversed}
                    onChange={(e) => setIncludeReversed(e.target.checked)}
                  />
                  {t("Include reversed")}
                </label>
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
                <DirectorySelect entity="people" value={person} onChange={setPerson} required />
              )}
              {type === "CEREMONY" && (
                <DirectorySelect
                  entity="ceremonies"
                  value={ceremony}
                  onChange={setCeremony}
                  required
                />
              )}
            </div>
            <Button>{t("Preview")}</Button>
          </form>
        </Panel>
      </div>
      {query && (
        <Panel>
          <ErrorNotice error={report.error} retry={report.refresh} />
          {report.loading ? (
            <p>{t("Loading")}</p>
          ) : (
            report.data && (
              <>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-muted-foreground">
                    {report.data.count} · {report.data.scope} · {report.data.owner} ·{" "}
                    {report.data.generatedAt}
                  </p>
                  <div className="flex flex-wrap gap-2 print:hidden">
                    <Button variant="outline" onClick={() => window.print()}>
                      {t("Print")}
                    </Button>
                    {["csv", "xlsx", "pdf"].map((format) => (
                      <Button
                        key={format}
                        variant="outline"
                        disabled={downloading}
                        onClick={() => void download(format)}
                      >
                        {t("Export")} {format.toUpperCase()}
                      </Button>
                    ))}
                  </div>
                </div>
                <ErrorNotice error={downloadError} retry={report.refresh} />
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
                <div className="mb-4 grid gap-2 sm:grid-cols-2">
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
                <p className="hidden text-xs print:block">
                  Designed &amp; developed by <a href="https://datadropx.net">DataDropX</a>
                </p>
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
              </>
            )
          )}
        </Panel>
      )}
    </div>
  );
}
export function SettingsView() {
  const { t, setLocale } = useLocale();
  const router = useRouter();
  const p = useResource<Session & { version: number }>("/profile");
  const [draft, setDraft] = useState<{
    name: string;
    locale: "km" | "en";
    currency: "USD" | "KHR";
  } | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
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
      <PageHeader title={t("Settings & Profile")} />
      <Panel>
        <ErrorNotice error={p.error} retry={p.refresh} />
        {p.loading ? (
          <p>{t("Loading")}</p>
        ) : (
          value && (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void save();
              }}
            >
              <Input
                label={t("Name")}
                required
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
              <ErrorNotice error={error} />
              <Button isLoading={busy}>{t("Save")}</Button>
            </form>
          )
        )}
      </Panel>
    </div>
  );
}
export function RolesView() {
  const { t } = useLocale();
  const { data, error, loading, refresh } =
    useResource<{ role: string; permissions: string[]; count: number }[]>("/roles");
  return (
    <div className="space-y-6">
      <PageHeader title={t("Roles & Permissions")} />
      <ErrorNotice error={error} retry={refresh} />
      {loading ? (
        <p>{t("Loading")}</p>
      ) : (
        data?.map((r) => (
          <Panel key={r.role}>
            <h2 className="text-lg font-semibold">{t(r.role === "ADMIN" ? "Admin" : "User")}</h2>
            <p className="text-sm text-muted-foreground">
              {r.count} {t("Active")}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {r.permissions.map((p) => (
                <span key={p} className="rounded-md bg-muted px-2 py-1 text-xs">
                  {p}
                </span>
              ))}
            </div>
          </Panel>
        ))
      )}
    </div>
  );
}
