"use client";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
export default function Examples() {
  const [open, set] = useState("");
  return (
    <div className="space-y-6">
      <PageHeader title="Popovers" description="Tap a button to toggle a popover." />
      <Card>
        <CardHeader>
          <CardTitle>Popover Positions</CardTitle>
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
                aria-expanded={open === side}
                onClick={() => set(open === side ? "" : side)}
              >
                {side}
              </button>
              {open === side && (
                <span
                  id={side}
                  role="status"
                  className={
                    "absolute z-10 w-24 max-w-[25vw] text-center rounded-lg p-2 text-xs shadow-dropdown bg-card border border-border " +
                    position
                  }
                >
                  {side} Popover
                </span>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
