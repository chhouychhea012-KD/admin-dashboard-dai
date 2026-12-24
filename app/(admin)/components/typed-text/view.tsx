"use client";
import { useState } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { useEffect } from "react";
function Typed({ values }: { values: string[] }) {
  const [tick, advance] = useState(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => advance((n) => n + 1), 110);
    return () => clearInterval(timer);
  }, []);
  const word = values[Math.floor(tick / 34) % values.length];
  return (
    <span className="border-r-2 border-primary text-primary">{word.slice(0, 1 + (tick % 34))}</span>
  );
}
export default function TypedTextPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Typed Text" description="Typewriter text animation effects." />

      <Card>
        <CardHeader>
          <CardTitle>Typewriter Effect</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-xl border border-border bg-muted/30 p-8 text-center">
            <p className="text-2xl font-bold">
              We build <Typed values={["amazing products", "beautiful websites", "useful tools"]} />
            </p>
            <p className="mt-4 text-sm text-muted-foreground">
              Each word appears one character at a time.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Animated Phrases</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="rounded-lg border border-border px-4 py-3">
              <p className="text-sm text-muted-foreground">Cycling through:</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Typed values={["Developer", "Designer", "Creator", "Innovator"]} />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Animation follows your reduced motion preference.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
