"use client";

import { useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Coins,
  HandCoins,
  LineChart,
  List,
} from "lucide-react";
import { GradientCard } from "@/components/ui/gradient-card";
import type { Row } from "@/lib/cham/api";
import { CashGraph, ChartCard, StateGraph, type CashPoint } from "./analytics-charts";
import { SelectField } from "./forms";
import { useLocale } from "./locale";
import { statusLabel } from "./shared";

type VisualReport = {
  rows: Row[];
  columns: string[];
  totals: Record<string, Record<string, string>>;
};

function amountText(value: string) {
  const [whole, fraction] = String(value).split(".");
  return /^-?\d+$/.test(whole)
    ? BigInt(whole).toLocaleString() + (fraction ? "." + fraction : "")
    : String(value);
}

export function ReportVisuals({
  report,
  preferredCurrency,
}: {
  report: VisualReport;
  preferredCurrency: string;
}) {
  const { t } = useLocale();
  const [selection, setSelection] = useState("");
  const currencies = Object.keys(report.totals);
  const currency = currencies.includes(selection)
    ? selection
    : currencies.includes(preferredCurrency)
      ? preferredCurrency
      : currencies.includes("USD")
        ? "USD"
        : currencies[0] || preferredCurrency;
  const totals = report.totals[currency] || {};
  const obligations = report.columns.includes("kind");
  const points = new Map<string, CashPoint>();
  const states = new Map<string, number>();
  const dates = report.rows
    .map((row) => String(row.gift_date || ""))
    .filter(Boolean)
    .sort();
  const daily =
    dates.length > 0 && Date.parse(dates[dates.length - 1]) - Date.parse(dates[0]) <= 60 * 86400000;
  for (const row of report.rows) {
    if (row.currency !== currency || row.reversed === true) continue;
    if (obligations) {
      const label = t(statusLabel(row.kind)) + " · " + t(statusLabel(row.state));
      states.set(label, (states.get(label) || 0) + 1);
    } else {
      const period = row.period
        ? String(row.period)
        : String(row.gift_date || "").slice(0, daily ? 10 : 7);
      if (!period) continue;
      const point = points.get(period) || { period, given: 0, received: 0, net: 0 };
      if (row.period) {
        point.given += Number(row.GIVEN || 0);
        point.received += Number(row.RECEIVED || 0);
      } else if (row.direction === "GIVEN") point.given += Number(row.amount || 0);
      else if (row.direction === "RECEIVED") point.received += Number(row.amount || 0);
      point.net = point.received - point.given;
      points.set(period, point);
    }
  }
  const series = [...points.values()].sort((a, b) => a.period.localeCompare(b.period));
  const cards = obligations
    ? ([
        ["expected", "primary"],
        ["returned", "success"],
        ["waived", "sunset"],
        ["remaining", "ocean"],
      ] as const)
    : ([
        ["GIVEN", "primary"],
        ["RECEIVED", "success"],
        ["net", "ocean"],
      ] as const);
  const icons = [
    <ArrowUpRight key="a" />,
    <ArrowDownLeft key="b" />,
    <Coins key="c" />,
    <HandCoins key="d" />,
  ];
  const labels: Record<string, string> = {
    expected: "Expected",
    returned: "Returned",
    waived: "Waived",
    remaining: "Current outstanding",
    net: "Net cash flow",
  };
  return (
    <section className="space-y-4 print:hidden" aria-label={t("Report charts")}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{t("Report overview")}</h2>
          <p className="text-sm text-muted-foreground">
            {t("Summary of the selected report filters.")}
          </p>
        </div>
        {currencies.length > 1 && (
          <div className="w-40">
            <SelectField
              label={t("Chart currency")}
              value={currency}
              onChange={setSelection}
              options={currencies.map((c) => [c, c])}
            />
          </div>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(([key, variant], i) => (
          <GradientCard
            key={key}
            title={t(labels[key] || statusLabel(key))}
            value={amountText(totals[key] || "0") + " " + currency}
            variant={variant}
            icon={icons[i]}
          />
        ))}
        {!obligations && (
          <GradientCard
            title={t("Report rows")}
            value={report.rows.filter((row) => row.currency === currency).length.toLocaleString()}
            variant="purple"
            icon={<List className="size-4" />}
          />
        )}
      </div>
      {obligations ? (
        <ChartCard
          title={t("Obligation status") + " · " + currency}
          icon={<BarChart3 className="h-4 w-4 text-success" />}
        >
          <StateGraph
            points={[...states].map(([label, value]) => ({ label, value }))}
            label={t("Obligation status")}
          />
        </ChartCard>
      ) : (
        <div className="grid gap-6 lg:grid-cols-7">
          <ChartCard
            title={t("Cash movements") + " · " + currency}
            icon={<Coins className="h-4 w-4 text-primary" />}
            className="lg:col-span-4"
          >
            <CashGraph
              points={series}
              currency={currency}
              mode="area"
              className="h-[280px] xl:h-[320px]"
            />
          </ChartCard>
          <ChartCard
            title={t("Net cash flow") + " · " + currency}
            icon={<LineChart className="h-4 w-4 text-primary" />}
            className="lg:col-span-3"
          >
            <CashGraph
              points={series}
              currency={currency}
              mode="line"
              className="h-[280px] xl:h-[320px]"
            />
          </ChartCard>
        </div>
      )}
    </section>
  );
}
