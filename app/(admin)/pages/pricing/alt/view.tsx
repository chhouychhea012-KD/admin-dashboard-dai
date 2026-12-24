"use client";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const plans = [
  {
    name: "Starter",
    monthly: 9,
    yearly: 89,
    features: ["5 Projects", "10GB Storage", "Email Support"],
  },
  {
    name: "Pro",
    monthly: 29,
    yearly: 289,
    features: ["Unlimited Projects", "100GB Storage", "Priority Support", "Analytics"],
  },
  {
    name: "Enterprise",
    monthly: 99,
    yearly: 989,
    features: ["Everything in Pro", "Custom Integrations", "Dedicated Account Manager", "SLA"],
  },
];

import { useLocal } from "@/lib/use-local";
export default function PricingAltPage() {
  const [yearly, toggle] = useLocal("yearly", false);
  const [chosen, choose] = useLocal("pricing-choice", "");
  return (
    <div className="space-y-6">
      {chosen && (
        <p role="status" className="rounded-lg bg-primary/10 p-3 text-sm">
          {chosen} selected for this demo.{" "}
          <a href="/auth/simple/register" className="text-primary underline">
            Continue to registration
          </a>
        </p>
      )}
      <PageHeader
        title="Pricing"
        description="Alternative pricing layout with monthly/yearly toggle."
      />

      <div className="text-center">
        <Button variant="outline" aria-pressed={yearly} onClick={() => toggle(!yearly)}>
          {yearly ? "Switch to monthly" : "Switch to yearly"}
        </Button>
      </div>

      <div className="grid gap-6 sm:grid-cols-3">
        {plans.map((plan) => (
          <Card key={plan.name} className="flex flex-col">
            <CardHeader className="text-center">
              <CardTitle>{plan.name}</CardTitle>
              <p className="text-3xl font-bold mt-2">
                ${yearly ? plan.yearly : plan.monthly}
                <span className="text-sm font-normal text-muted-foreground">
                  {yearly ? "/year" : "/mo"}
                </span>
              </p>
            </CardHeader>
            <CardContent className="flex-1 space-y-3">
              <ul className="space-y-2 text-sm">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <span className="text-primary">✓</span> {f}
                  </li>
                ))}
              </ul>
            </CardContent>
            <div className="p-6 pt-0">
              <Button
                onClick={() => choose(plan.name)}
                aria-pressed={chosen === plan.name}
                className="w-full"
                variant={plan.name === "Pro" ? "default" : "outline"}
              >
                {chosen === plan.name ? "Selected" : "Choose " + plan.name}
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
