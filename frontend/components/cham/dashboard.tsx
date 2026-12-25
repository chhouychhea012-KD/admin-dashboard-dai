"use client";
import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  CheckCheck,
  Coins,
  FileBarChart,
  Gift,
  HandCoins,
  HeartHandshake,
  LineChart,
  Users,
  Wallet,
} from "lucide-react";
import { useLocale } from "./locale";
import { useResource } from "./use-resource";
import { Panel, ErrorNotice, fieldNames, statusLabel, display } from "./shared";
import { SelectField } from "./forms";
import { Input } from "@/components/ui/input";
import { GradientCard } from "@/components/ui/gradient-card";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/layout/page-header";
import { businessDate, type Row } from "@/lib/cham/api";
import { ChartCard, CashGraph, StateGraph, type CashPoint } from "./analytics-charts";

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
type Trend = { month: string; currency: string; direction: string; amount: string; count: number };

function formatMoney(value: string) {
  const [whole, fraction] = String(value).split(".");
  return BigInt(whole).toLocaleString() + (fraction ? "." + fraction : "");
}

export function Dashboard() {
  const { t, session } = useLocale();
  const [period, setPeriod] = useState("month");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [currency, setCurrency] = useState<string>(session?.currency || "USD");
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
  const valid = !a || !b || a <= b;
  const params = new URLSearchParams();
  if (a) params.set("startDate", a);
  if (b) params.set("endDate", b);
  const summary = useResource<Summary>(
    valid ? "/dashboard/summary" + (params.size ? "?" + params : "") : null,
  );
  const trendParams = new URLSearchParams(params);
  trendParams.set(
    "bucket",
    ["today", "month"].includes(period) ||
      (period === "custom" && a && b && a.slice(0, 7) === b.slice(0, 7))
      ? "day"
      : "month",
  );
  const trend = useResource<Trend[]>(valid ? "/dashboard/trend?" + trendParams : null);
  const recent = useResource<Row[]>("/dashboard/recent");
  const attention = useResource<Row[]>("/dashboard/attention");
  const points = new Map<string, CashPoint>();
  for (const row of trend.data || []) {
    if (row.currency !== currency) continue;
    const p = points.get(row.month) || {
      period: row.month,
      given: 0,
      received: 0,
      net: 0,
      count: 0,
    };
    if (row.direction === "GIVEN") p.given = Number(row.amount);
    else p.received = Number(row.amount);
    p.count = (p.count || 0) + Number(row.count || 0);
    p.net = p.received - p.given;
    points.set(row.month, p);
  }
  const chartPoints = [...points.values()].sort((x, y) => x.period.localeCompare(y.period));
  const data = summary.data;
  const cards = [
    {
      label: "Cash given",
      key: "GIVEN",
      variant: "primary" as const,
      icon: <ArrowUpRight className="h-4 w-4" />,
    },
    {
      label: "Cash received",
      key: "RECEIVED",
      variant: "success" as const,
      icon: <ArrowDownLeft className="h-4 w-4" />,
    },
    {
      label: "Payable Contributions",
      key: "PAYABLE",
      variant: "sunset" as const,
      icon: <Wallet className="h-4 w-4" />,
    },
    {
      label: "Receivable Contributions",
      key: "RECEIVABLE",
      variant: "ocean" as const,
      icon: <HandCoins className="h-4 w-4" />,
    },
  ];
  const states = (data?.obligations || [])
    .filter((r) => r.currency === currency)
    .map((r) => ({
      label: t(statusLabel(r.kind)) + " · " + t(statusLabel(r.state)),
      value: Number(r.count),
    }));
  const shortcuts = [
    { href: "/gifts/new", label: "Add Gift", icon: Gift },
    { href: "/people", label: "People", icon: Users },
    { href: "/ceremonies", label: "Ceremonies", icon: CalendarDays },
    { href: "/reports", label: "Reports", icon: FileBarChart },
  ];
  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Dashboard")}
        description={t("Overview of contributions and current activity.")}
        actions={
          session?.permissions.includes("LEDGER_WRITE") && (
            <Link
              href="/gifts/new"
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
            >
              {t("Add Gift")}
            </Link>
          )
        }
      />
      <Panel className="w-full min-w-0 max-w-none">
        <div className="filter-grid">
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
        {!valid && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {t("Invalid date range")}
          </p>
        )}
      </Panel>
      <ErrorNotice error={summary.error} retry={summary.refresh} />
      <div className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => {
          const cash = c.key === "GIVEN" || c.key === "RECEIVED";
          const amount = cash
            ? data?.cash.find((r) => r.currency === currency && r.direction === c.key)?.amount
            : data?.outstanding.find((r) => r.currency === currency && r.kind === c.key)?.amount;
          return (
            <GradientCard
              key={c.key}
              title={t(c.label)}
              value={data ? formatMoney(amount || "0") + " " + currency : "—"}
              variant={c.variant}
              icon={c.icon}
              description={t(cash ? "Selected period" : "Current outstanding")}
            />
          );
        })}
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {shortcuts
          .filter(({ href }) => {
            const permission =
              href === "/gifts/new"
                ? "LEDGER_WRITE"
                : href === "/people"
                  ? "CONTACT_READ"
                  : href === "/ceremonies"
                    ? "CEREMONY_READ"
                    : "REPORT_READ";
            return session?.permissions.includes(permission);
          })
          .map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href}>
              <Card className="h-full transition hover:border-primary/30 hover:shadow-dropdown">
                <CardContent className="flex items-center gap-3 py-4">
                  <span className="rounded-lg bg-primary/10 p-2 text-primary">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="text-sm font-semibold">{t(label)}</span>
                </CardContent>
              </Card>
            </Link>
          ))}
      </div>
      <ErrorNotice error={trend.error} retry={trend.refresh} />
      <div className="grid gap-6 lg:grid-cols-7">
        <ChartCard
          title={t("Cash movements") + " · " + currency}
          icon={<Coins className="h-4 w-4 text-primary" />}
          href={
            session?.permissions.includes("REPORT_READ")
              ? "/reports?type=CASH&currency=" +
                currency +
                (a ? "&startDate=" + a : "") +
                (b ? "&endDate=" + b : "")
              : undefined
          }
          className="lg:col-span-4"
        >
          <CashGraph points={chartPoints} currency={currency} mode="area" />
        </ChartCard>
        <ChartCard
          title={t("Gift count")}
          icon={<Activity className="h-4 w-4 text-primary" />}
          href="/gifts"
          className="lg:col-span-3"
        >
          <CashGraph points={chartPoints} currency={currency} mode="bar" />
        </ChartCard>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard
          title={t("Obligation status") + " · " + currency}
          icon={<HeartHandshake className="h-4 w-4 text-success" />}
        >
          <StateGraph points={states} label={t("Obligation status")} />
          <p className="mt-2 text-xs text-muted-foreground">{t("Current status")}</p>
        </ChartCard>
        <ChartCard
          title={t("Net cash flow") + " · " + currency}
          icon={<LineChart className="h-4 w-4 text-primary" />}
          href={session?.permissions.includes("REPORT_READ") ? "/reports" : undefined}
        >
          <CashGraph points={chartPoints} currency={currency} mode="line" />
        </ChartCard>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Panel>
          <div className="flex items-center gap-3">
            <Users className="h-5 w-5 text-primary" />
            <div>
              <p className="text-sm text-muted-foreground">{t("People count")}</p>
              <p className="text-xl font-semibold">{data?.people ?? "—"}</p>
            </div>
          </div>
        </Panel>
        <Panel>
          <div className="flex items-center gap-3">
            <CheckCheck className="h-5 w-5 text-success" />
            <div>
              <p className="text-sm text-muted-foreground">{t("Settled count")}</p>
              <p className="text-xl font-semibold">
                {data
                  ? data.obligations
                      .filter((r) => r.state === "SETTLED")
                      .reduce((n, r) => n + Number(r.count), 0)
                  : "—"}
              </p>
            </div>
          </div>
        </Panel>
      </div>
      <Panel>
        <h2 className="mb-4 font-semibold">{t("Recent records")}</h2>
        <ErrorNotice error={recent.error} retry={recent.refresh} />
        {recent.loading ? (
          <p>{t("Loading")}</p>
        ) : !recent.data?.length ? (
          <p className="text-muted-foreground">{t("No records")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table mobile-rows w-full text-left text-sm">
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
                      <td key={k} data-label={t(fieldNames[k])} className="px-3 py-2">
                        {["direction", "purpose", "linked_state"].includes(k)
                          ? t(statusLabel(r[k]))
                          : display(r[k])}
                      </td>
                    ))}
                    <td data-label={t("Actions")}>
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
          <p className="text-muted-foreground">{t("No records")}</p>
        ) : (
          attention.data.map((r) => (
            <p key={String(r.id)} className="py-2 text-sm">
              <Link href={"/obligations/" + r.id} className="text-primary hover:underline">
                {display(r.person_name)} · {t(statusLabel(r.kind))} · {display(r.remaining)}{" "}
                {display(r.currency)}
              </Link>
            </p>
          ))
        )}
      </Panel>
    </div>
  );
}
