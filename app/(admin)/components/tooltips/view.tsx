"use client";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
export default function Examples() {
  const [open, set] = useState("");
  return (
    <div className="space-y-6">
      <PageHeader title="Tooltips" description="Hover, focus or tap a button to show a tooltip." />
      <Card>
        <CardHeader>
          <CardTitle>Tooltip Positions</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-14 py-14 sm:grid-cols-2">
          {Object.entries({
            Top: "bottom-full mb-2",
            Right: "left-full ml-1",
            Bottom: "top-full mt-2",
            Left: "right-full mr-1",
          }).map(([side, position]) => (
            <div className="relative mx-auto flex items-center justify-center" key={side}>
              <button
                className="rounded-lg border px-3 py-2 text-sm"
                onBlur={() => set("")}
                onKeyDown={(e) => {
                  if (e.key === "Escape") set("");
                }}
                aria-describedby={open === side ? side : undefined}
                onFocus={() => set(side)}
                onMouseEnter={() => set(side)}
                onMouseLeave={() => set("")}
                onClick={() => set(side)}
              >
                {side}
              </button>
              {open === side && (
                <span
                  id={side}
                  role="tooltip"
                  className={
                    "absolute z-10 w-24 max-w-[25vw] text-center rounded-lg p-2 text-xs shadow-dropdown bg-foreground text-background " +
                    position
                  }
                >
                  {side} Tooltip
                </span>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
