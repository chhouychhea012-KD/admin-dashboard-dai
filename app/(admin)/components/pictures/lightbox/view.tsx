"use client";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useEffect } from "react";
const colors = [
  "from-primary to-info",
  "from-success to-primary",
  "from-warning to-destructive",
  "from-info to-success",
  "from-destructive to-primary",
  "from-success to-warning",
  "from-primary to-warning",
  "from-info to-destructive",
];
export default function LightboxPage() {
  const [index, set] = useState<number | null>(null);
  useEffect(() => {
    if (index === null) return;
    function key(e: KeyboardEvent) {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        set((i) => ((i ?? 0) + (e.key === "ArrowLeft" ? 7 : 1)) % 8);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [index]);
  return (
    <div className="space-y-6">
      <PageHeader title="Lightbox" description="Image gallery with fullscreen preview." />

      <Card>
        <CardHeader>
          <CardTitle>Gallery Grid</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <button
                key={i}
                aria-label={"Open image " + (i + 1)}
                onClick={() => set(i)}
                className={
                  "aspect-square rounded-xl bg-gradient-to-br hover:opacity-75 " + colors[i]
                }
              />
            ))}
          </div>
          {index !== null && (
            <Dialog wide title={"Image " + (index + 1) + " of 8"} onClose={() => set(null)}>
              <div
                role="img"
                aria-label={"Gradient " + (index + 1)}
                className={"rounded-xl h-[60dvh] bg-gradient-to-br " + colors[index]}
              />
              <div className="flex justify-between">
                <Button onClick={() => set((index + 7) % 8)}>Previous</Button>
                <Button onClick={() => set((index + 1) % 8)}>Next</Button>
              </div>
            </Dialog>
          )}
          <p className="mt-4 text-xs text-muted-foreground">
            Click any image to open in a large lightbox view. Use arrow keys to navigate between
            images.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
