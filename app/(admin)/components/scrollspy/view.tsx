"use client";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";

import { useRef } from "react";
export default function ScrollspyPage() {
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  return (
    <div className="space-y-6">
      <PageHeader
        title="Scrollspy"
        description="Automatically highlight navigation based on scroll position."
      />

      <div className="grid gap-6 lg:grid-cols-4">
        <Card className="lg:col-span-1">
          <CardContent>
            <nav className="flex flex-wrap lg:flex-col">
              {[
                "Introduction",
                "Getting Started",
                "Configuration",
                "Advanced",
                "API Reference",
              ].map((name, i) => (
                <button
                  key={name}
                  className={
                    "rounded-lg px-3 py-2 text-left text-sm " +
                    (active === i ? "bg-primary/10 font-medium text-primary" : "hover:bg-muted")
                  }
                  aria-current={active === i ? "location" : undefined}
                  onClick={() => {
                    const el = box.current!;
                    el.scrollTo({
                      top: (el.children[i] as HTMLElement).offsetTop,
                      behavior: "smooth",
                    });
                  }}
                >
                  {name}
                </button>
              ))}
            </nav>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardContent>
            <div
              ref={box}
              className="relative h-72 overflow-y-auto"
              onScroll={(e) => {
                const el = e.currentTarget;
                setActive(Math.round(el.scrollTop / el.clientHeight));
              }}
            >
              <section className="min-h-full pr-4">
                <h3 className="text-lg font-semibold">Introduction</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  Scrollspy tracks the scroll position and highlights the corresponding navigation
                  link. As you scroll through sections, the active nav item updates automatically.
                </p>
              </section>
              <section className="min-h-full pr-4">
                <h3 className="text-lg font-semibold">Getting Started</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  Set up scrollspy by assigning IDs to your content sections and configuring the
                  navigation to observe scroll events. The active item follows the scroll position
                  of this panel.
                </p>
              </section>
              <section className="min-h-full pr-4">
                <h3 className="text-lg font-semibold">Configuration</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  Configure offset, threshold, and smooth scrolling behavior. Customize the active
                  class and transition effects to match your design system.
                </p>
              </section>
              <section className="min-h-full pr-4">
                <h3 className="text-lg font-semibold">Advanced</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  Advanced patterns include nested scrollspy, dynamic sections, and integration with
                  routing for single-page applications.
                </p>
              </section>
              <section className="min-h-full pr-4">
                <h3 className="text-lg font-semibold">API Reference</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  Full API documentation including props, events, methods, and TypeScript interfaces
                  for the scrollspy component.
                </p>
              </section>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
