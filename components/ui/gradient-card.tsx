import { cn } from "@/lib/utils";

type GradientVariant =
  "primary" | "success" | "warning" | "danger" | "info" | "purple" | "pink" | "ocean" | "sunset";

interface GradientCardProps {
  title: string;
  value: string | number;
  change?: number;
  changeLabel?: string;
  description?: string;
  icon?: React.ReactNode;
  variant?: GradientVariant;
  className?: string;
}

const accents: Record<GradientVariant, string> = {
  primary: "bg-primary/10 text-primary",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  danger: "bg-destructive/10 text-destructive",
  info: "bg-info/10 text-info",
  purple: "bg-primary/10 text-primary",
  pink: "bg-primary/10 text-primary",
  ocean: "bg-info/10 text-info",
  sunset: "bg-warning/10 text-warning",
};

export function GradientCard({
  title,
  value,
  change,
  changeLabel = "vs last month",
  description,
  icon,
  variant = "primary",
  className,
}: GradientCardProps) {
  return (
    <div
      className={cn("min-w-0 rounded-xl border border-border bg-card p-5 shadow-card", className)}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-muted-foreground">{title}</p>
        {icon && (
          <span
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-lg",
              accents[variant],
            )}
          >
            {icon}
          </span>
        )}
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
      {description && <p className="mt-1 text-xs text-muted-foreground">{description}</p>}
      {change !== undefined && (
        <p className="mt-1 text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">
            {change >= 0 ? "↑" : "↓"} {Math.abs(change)}%
          </span>{" "}
          {changeLabel}
        </p>
      )}
    </div>
  );
}
