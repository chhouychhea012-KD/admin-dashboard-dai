"use client";

import { useId, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, BarChart3 } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { axisTick, chartColors, tooltipProps } from "@/lib/chart-theme";
import { useLocale } from "./locale";

export type CashPoint = {
  period: string;
  given: number;
  received: number;
  net: number;
  count?: number;
};
export type StatePoint = { label: string; value: number };

export function ChartCard({
  title,
  icon,
  href,
  children,
  className,
}: {
  title: string;
  icon: ReactNode;
  href?: string;
  children: ReactNode;
  className?: string;
}) {
  const { t } = useLocale();
  return (
    <Card className={"min-w-0 " + (className || "")}>
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-2">
            {icon}
            {title}
          </CardTitle>
          {href && (
            <Link
              href={href}
              className="flex shrink-0 items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              {t("View details")} <ArrowUpRight className="h-3 w-3" />
            </Link>
          )}
        </div>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function EmptyChart() {
  const { t, session } = useLocale();
  return (
    <div className="relative flex h-[250px] flex-col items-center justify-center gap-2 overflow-hidden rounded-lg border border-border text-sm text-muted-foreground">
      <div
        aria-hidden="true"
        className="absolute inset-4 opacity-50"
        style={{
          backgroundImage:
            "linear-gradient(to right, var(--border) 1px, transparent 1px), linear-gradient(to bottom, var(--border) 1px, transparent 1px)",
          backgroundSize: "20% 25%",
        }}
      />
      <div className="relative flex flex-col items-center gap-2 rounded-lg bg-card px-5 py-3">
        <BarChart3 className="h-7 w-7 text-muted-foreground/70" />
        <span>{t("No records")}</span>
        {session?.permissions.includes("LEDGER_WRITE") && (
          <Link href="/gifts/new" className="text-xs font-medium text-primary hover:underline">
            {t("Add Gift")}
          </Link>
        )}
      </div>
    </div>
  );
}

export function CashGraph({
  points,
  currency,
  mode,
  className,
}: {
  points: CashPoint[];
  currency: string;
  mode: "area" | "line" | "bar";
  className?: string;
}) {
  const { t, locale } = useLocale();
  const id = "cash" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const numberLocale = locale === "km" ? "km-KH" : "en-US";
  const compact = new Intl.NumberFormat(numberLocale, {
    notation: "compact",
    maximumFractionDigits: 1,
  });
  const full = new Intl.NumberFormat(numberLocale, { maximumFractionDigits: 2 });
  if (!points.length) return <EmptyChart />;
  const axes = (
    <>
      <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
      <XAxis dataKey="period" tick={axisTick} axisLine={false} tickLine={false} minTickGap={20} />
      <YAxis
        tick={axisTick}
        axisLine={false}
        tickLine={false}
        width={65}
        tickFormatter={(value: number) => compact.format(value)}
        allowDecimals={mode !== "bar"}
        domain={
          mode === "line"
            ? [(min: number) => Math.min(0, min), (max: number) => Math.max(0, max)]
            : [0, "auto"]
        }
      />
      <Tooltip
        {...tooltipProps}
        formatter={(value) =>
          mode === "bar" ? full.format(Number(value)) : `${full.format(Number(value))} ${currency}`
        }
      />
    </>
  );
  return (
    <div
      className={"w-full min-w-0 " + (className || "h-[250px]")}
      role="img"
      aria-label={
        currency +
        " " +
        t(mode === "line" ? "Net cash flow" : mode === "bar" ? "Gift count" : "Cash movements")
      }
    >
      <ResponsiveContainer width="100%" height="100%">
        {mode === "area" ? (
          <AreaChart data={points} margin={{ left: 0, right: 12, top: 8, bottom: 0 }}>
            <defs>
              <linearGradient id={id + "given"} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={chartColors.primary} stopOpacity={0.3} />
                <stop offset="95%" stopColor={chartColors.primary} stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id={id + "received"} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={chartColors.success} stopOpacity={0.22} />
                <stop offset="95%" stopColor={chartColors.success} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            {axes}
            <Legend />
            <Area
              type="monotone"
              dataKey="given"
              name={t("Given")}
              stroke={chartColors.primary}
              fill={`url(#${id}given)`}
              strokeWidth={2}
              dot={points.length === 1 ? { r: 4 } : false}
            />
            <Area
              type="monotone"
              dataKey="received"
              name={t("Received")}
              stroke={chartColors.success}
              fill={`url(#${id}received)`}
              strokeWidth={2}
              dot={points.length === 1 ? { r: 4 } : false}
            />
          </AreaChart>
        ) : mode === "line" ? (
          <LineChart data={points} margin={{ left: 0, right: 12, top: 8, bottom: 0 }}>
            {axes}
            <Line
              type="monotone"
              dataKey="net"
              name={t("Net cash flow")}
              stroke={chartColors.violet}
              strokeWidth={2.5}
              dot={{ r: 3 }}
            />
          </LineChart>
        ) : (
          <BarChart data={points} margin={{ left: 0, right: 12, top: 8, bottom: 0 }}>
            {axes}
            <Bar
              dataKey="count"
              name={t("Gift count")}
              fill={chartColors.violet}
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}

export function StateGraph({ points, label }: { points: StatePoint[]; label: string }) {
  const { t } = useLocale();
  if (!points.length) return <EmptyChart />;
  return (
    <div className="h-[250px] w-full min-w-0" role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={points}
          layout="vertical"
          margin={{ left: 4, right: 18, top: 8, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" className="stroke-border" horizontal={false} />
          <XAxis
            type="number"
            tick={axisTick}
            axisLine={false}
            tickLine={false}
            allowDecimals={false}
          />
          <YAxis
            type="category"
            dataKey="label"
            tick={axisTick}
            axisLine={false}
            tickLine={false}
            width={105}
          />
          <Tooltip {...tooltipProps} />
          <Bar
            dataKey="value"
            name={t("Records")}
            fill={chartColors.success}
            radius={[0, 4, 4, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
