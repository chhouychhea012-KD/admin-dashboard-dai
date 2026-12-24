"use client";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function ButtonsPage() {
  const [last, setLast] = useState("");
  return (
    <div className="space-y-6">
      <PageHeader title="Buttons" description="Button styles, variants, and sizes." />

      <p role="status" className="text-sm text-primary">
        {last}
      </p>
      <Card>
        <CardHeader>
          <CardTitle>Variants</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button variant="default" onClick={() => setLast("Default button pressed")}>
            {" "}
            Default
          </Button>
          <Button variant="secondary" onClick={() => setLast("Secondary button pressed")}>
            {" "}
            Secondary
          </Button>
          <Button variant="destructive" onClick={() => setLast("Destructive button pressed")}>
            {" "}
            Destructive
          </Button>
          <Button variant="outline" onClick={() => setLast("Outline button pressed")}>
            {" "}
            Outline
          </Button>
          <Button variant="ghost" onClick={() => setLast("Ghost button pressed")}>
            {" "}
            Ghost
          </Button>
          <Button variant="link" onClick={() => setLast("Link button pressed")}>
            {" "}
            Link
          </Button>
          <Button variant="success" onClick={() => setLast("Success button pressed")}>
            {" "}
            Success
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Sizes</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Button size="sm" onClick={() => setLast("Small button pressed")}>
            {" "}
            Small
          </Button>
          <Button size="default" onClick={() => setLast("Default button pressed")}>
            {" "}
            Default
          </Button>
          <Button size="lg" onClick={() => setLast("Large button pressed")}>
            {" "}
            Large
          </Button>
          <Button size="xl" onClick={() => setLast("Extra Large button pressed")}>
            {" "}
            Extra Large
          </Button>
          <Button size="icon" aria-label="Lightning" onClick={() => setLast("⚡ button pressed")}>
            {" "}
            ⚡
          </Button>
          <Button size="icon-sm" aria-label="Check" onClick={() => setLast("✓ button pressed")}>
            {" "}
            ✓
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>States</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Button onClick={() => setLast("Normal button pressed")}> Normal</Button>
          <Button disabled>Disabled</Button>
          <Button isLoading>Loading</Button>
        </CardContent>
      </Card>
    </div>
  );
}
