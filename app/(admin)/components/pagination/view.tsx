"use client";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PaginationPage() {
  const [basic, setBasic] = useState(1);
  const [current, setCurrent] = useState(3);
  const [simple, setSimple] = useState(3);
  return (
    <div className="space-y-6">
      <PageHeader title="Pagination" description="Page navigation for multi-page content." />

      <Card>
        <CardHeader>
          <CardTitle>Basic Pagination</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((page) => (
              <button
                onClick={() => setBasic(page)}
                aria-current={basic === page ? "page" : undefined}
                key={page}
                className={`h-9 w-9 rounded-lg text-sm font-medium transition-colors ${
                  page === basic
                    ? "bg-primary text-primary-foreground"
                    : "border border-border hover:bg-muted/50"
                }`}
              >
                {page}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>With Prev/Next</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-1">
            <button
              disabled={current === 1}
              onClick={() => setCurrent(current - 1)}
              className="h-9 rounded-lg border border-border px-3 text-sm text-muted-foreground hover:bg-muted/50"
            >
              ← Prev
            </button>
            {(current <= 3
              ? [1, 2, 3, 4, "...", 10]
              : current >= 8
                ? [1, "...", 7, 8, 9, 10]
                : [1, "...", current - 1, current, current + 1, "...", 10]
            ).map((page, i) => (
              <button
                disabled={typeof page === "string"}
                onClick={() => typeof page === "number" && setCurrent(page)}
                aria-current={current === page ? "page" : undefined}
                key={i}
                className={`h-9 w-9 rounded-lg text-sm font-medium transition-colors ${
                  page === current
                    ? "bg-primary text-primary-foreground"
                    : "border border-border hover:bg-muted/50"
                } ${page === "..." ? "pointer-events-none border-none" : ""}`}
              >
                {page}
              </button>
            ))}
            <button
              disabled={current === 10}
              onClick={() => setCurrent(current + 1)}
              className="h-9 rounded-lg border border-border px-3 text-sm text-muted-foreground hover:bg-muted/50"
            >
              Next →
            </button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Simple Navigation</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center justify-between">
            <button
              disabled={simple === 1}
              onClick={() => setSimple(simple - 1)}
              className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted/50"
            >
              Previous
            </button>
            <span className="text-sm text-muted-foreground">Page {simple} of 10</span>
            <button
              disabled={simple === 10}
              onClick={() => setSimple(simple + 1)}
              className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted/50"
            >
              Next
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
