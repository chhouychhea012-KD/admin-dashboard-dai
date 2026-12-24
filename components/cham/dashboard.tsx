"use client";
import { useState } from "react";
import Link from "next/link";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { useLocale } from "./locale";
import { useResource } from "./use-resource";
import { Panel, ErrorNotice, fieldNames, statusLabel, display } from "./shared";
import { SelectField } from "./forms";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/layout/page-header";
import { businessDate, type Row } from "@/lib/cham/api";

type Cash = { currency: string; direction: string; amount: string; count: number };
type Obl = {
  currency: string;
  kind: string;
  state: string;
  amount: string;
  count: number;
  people: number;
};
type Summary = {
  cash: Cash[];
  obligations: Obl[];
  outstanding: Omit<Obl, "state">[];
  people: number;
};
function formatMoney(value: string) {
  const [whole, fraction] = String(value).split(".");
  return BigInt(whole).toLocaleString() + (fraction ? "." + fraction : "");
}
type Trend = { month: string; currency: string; direction: string; amount: string };
export function Dashboard() {
  const { t } = useLocale();
  const [period, setPeriod] = useState("month");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [currency, setCurrency] = useState("USD");
  const now = businessDate();
  let a = "",
    b = "";
  if (period === "today") a = b = now;
  if (period === "month") a = now.slice(0, 7) + "-01";
  if (period === "year") a = now.slice(0, 4) + "-01-01";
  if (period === "custom") {
    a = start;
    b = end;
  }
  const params = new URLSearchParams();
  if (a) params.set("startDate", a);
  if (b) params.set("endDate", b);
  const suffix = params.size ? "?" + params : "";
  const summary = useResource<Summary>("/dashboard/summary" + suffix);
  const trendParams = new URLSearchParams(params);
  trendParams.set(
    "bucket",
    ["today", "month"].includes(period) ||
      (period === "custom" && a && b && a.slice(0, 7) === b.slice(0, 7))
      ? "day"
      : "month",
  );
  const trend = useResource<Trend[]>("/dashboard/trend?" + trendParams);
  const recent = useResource<Row[]>("/dashboard/recent");
  const attention = useResource<Row[]>("/dashboard/attention");
  const points = new Map<string, { month: string; GIVEN: number; RECEIVED: number }>();
  for (const row of trend.data || []) {
    if (row.currency !== currency) continue;
    const p = points.get(row.month) || { month: row.month, GIVEN: 0, RECEIVED: 0 };
    if (row.direction === "GIVEN") p.GIVEN = Number(row.amount);
    else p.RECEIVED = Number(row.amount);
    points.set(row.month, p);
  }
  const data = summary.data;
  const cards: [string, string][] = [
    ["Cash given", "GIVEN"],
    ["Cash received", "RECEIVED"],
    ["Payable Contributions", "PAYABLE"],
    ["Receivable Contributions", "RECEIVABLE"],
  ];
  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Dashboard")}
        actions={
          <Link
            href="/gifts/new"
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            {t("Add Gift")}
          </Link>
        }
      />
      <Panel>
        <div className="grid gap-4 sm:grid-cols-3">
          <SelectField
            label={t("Date")}
            value={period}
            onChange={setPeriod}
            options={[
              ["today", "Today"],
              ["month", "This month"],
              ["year", "This year"],
              ["all", "All time"],
              ["custom", "Custom range"],
            ]}
          />
          {period === "custom" && (
            <>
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
            </>
          )}
          <SelectField
            label={t("Currency")}
            value={currency}
            onChange={setCurrency}
            options={[
              ["USD", "USD"],
              ["KHR", "KHR"],
            ]}
          />
        </div>
      </Panel>
      <ErrorNotice error={summary.error} retry={summary.refresh} />
      {summary.loading ? (
        <p>{t("Loading")}</p>
      ) : (
        data && (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {cards.map(([label, k]) => {
              const cash = k === "GIVEN" || k === "RECEIVED";
              const amount = cash
                ? data.cash.find((r) => r.currency === currency && r.direction === k)?.amount || "0"
                : data.outstanding.find((r) => r.currency === currency && r.kind === k)?.amount ||
                  "0";
              return (
                <Panel key={k}>
                  <p className="text-sm text-muted-foreground">
                    {t(label)}
                    {!cash && <span className="block text-xs">{t("Current outstanding")}</span>}
                  </p>
                  <p className="mt-2 text-2xl font-semibold tabular-nums">
                    {formatMoney(amount)} <span className="text-sm">{currency}</span>
                  </p>
                </Panel>
              );
            })}
            <Panel>
              <p className="text-sm text-muted-foreground">{t("People count")}</p>
              <p className="mt-2 text-2xl font-semibold">{data.people}</p>
            </Panel>
            <Panel>
              <p className="text-sm text-muted-foreground">{t("Settled count")}</p>
              <p className="mt-2 text-2xl font-semibold">
                {data.obligations
                  .filter((r) => r.state === "SETTLED")
                  .reduce((n, r) => n + r.count, 0)}
              </p>
            </Panel>
          </div>
        )
      )}
      <Panel>
        <h2 className="mb-4 font-semibold">
          {t("Cash movements")} · {currency}
        </h2>
        <ErrorNotice error={trend.error} retry={trend.refresh} />
        {trend.loading ? (
          <p>{t("Loading")}</p>
        ) : points.size ? (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={[...points.values()]}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="month" tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
                <YAxis tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
                <Tooltip
                  contentStyle={{ background: "var(--card)", borderColor: "var(--border)" }}
                />
                <Legend />
                <Bar
                  dataKey="GIVEN"
                  name={t("Given")}
                  fill="var(--chart-1)"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="RECEIVED"
                  name={t("Received")}
                  fill="var(--chart-2)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="py-8 text-muted-foreground">{t("No records")}</p>
        )}
      </Panel>
      <Panel>
        <h2 className="mb-3 font-semibold">
          {t("Outstanding distribution")} · {currency}
        </h2>
        {data?.obligations.some(
          (r) => r.currency === currency && ["OPEN", "PARTIAL"].includes(r.state),
        ) ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {data.obligations
              .filter((r) => r.currency === currency && ["OPEN", "PARTIAL"].includes(r.state))
              .map((r) => (
                <div key={r.kind + r.state} className="rounded-lg bg-muted p-3 text-sm">
                  <p>
                    {t(statusLabel(r.kind))} · {t(statusLabel(r.state))}
                  </p>
                  <p className="font-semibold">
                    {formatMoney(r.amount)} {currency} · {r.count} {t("Records")}
                  </p>
                  <p className="text-muted-foreground">
                    {r.people} {t("People")}
                  </p>
                </div>
              ))}
          </div>
        ) : summary.loading ? (
          <p>{t("Loading")}</p>
        ) : summary.error ? null : (
          <p>{t("No records")}</p>
        )}
      </Panel>
      <Panel>
        <h2 className="mb-4 font-semibold">{t("Recent records")}</h2>
        <ErrorNotice error={recent.error} retry={recent.refresh} />
        {recent.loading ? (
          <p>{t("Loading")}</p>
        ) : !recent.data?.length ? (
          <p className="text-muted-foreground">{t("No records")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table w-full text-left text-sm">
              <thead>
                <tr>
                  {[
                    "person_name",
                    "village",
                    "gift_date",
                    "direction",
                    "purpose",
                    "linked_state",
                    "amount",
                    "currency",
                  ].map((k) => (
                    <th key={k} className="px-3 py-2">
                      {t(fieldNames[k])}
                    </th>
                  ))}
                  <th />
                </tr>
              </thead>
              <tbody>
                {recent.data.map((r) => (
                  <tr key={String(r.id)} className="border-t border-border">
                    {[
                      "person_name",
                      "village",
                      "gift_date",
                      "direction",
                      "purpose",
                      "linked_state",
                      "amount",
                      "currency",
                    ].map((k) => (
                      <td key={k} className="px-3 py-2">
                        {["direction", "purpose", "linked_state"].includes(k)
                          ? t(statusLabel(r[k]))
                          : display(r[k])}
                      </td>
                    ))}
                    <td>
                      <Link className="text-primary" href={"/gifts/" + r.id}>
                        {t("View")}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <Panel>
        <h2 className="mb-3 font-semibold">
          {t("Open obligations")} · {t("Current outstanding")}
        </h2>
        <ErrorNotice error={attention.error} retry={attention.refresh} />
        {attention.loading ? (
          <p>{t("Loading")}</p>
        ) : !attention.data?.length ? (
          <p>{t("No records")}</p>
        ) : (
          attention.data.map((r) => (
            <p key={String(r.id)} className="py-2 text-sm">
              <Link href={"/obligations/" + r.id} className="text-primary">
                {display(r.person_name)} · {t(statusLabel(r.kind))} · {display(r.remaining)}{" "}
                {display(r.currency)}
              </Link>
            </p>
          ))
        )}
      </Panel>
      <Panel>
        <h2 className="mb-3 font-semibold">{t("Quick actions")}</h2>
        <div className="flex flex-wrap gap-4">
          {[
            ["/gifts/new", "Add Gift"],
            ["/people/new", "Add Person"],
            ["/ceremonies/new", "Add Ceremony"],
            ["/obligations/receivable", "Record Return"],
            ["/reports", "Reports"],
          ].map(([href, label]) => (
            <Link key={href} className="text-sm text-primary hover:underline" href={href}>
              {t(label)}
            </Link>
          ))}
        </div>
      </Panel>
    </div>
  );
}
