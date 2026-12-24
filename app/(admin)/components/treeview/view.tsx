"use client";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
const folders = {
  components: ["Button.tsx", "Card.tsx", "Modal.tsx"],
  pages: ["index.tsx", "about.tsx"],
  utils: ["helpers.ts", "constants.ts"],
};
export default function Tree() {
  const [path, select] = useState("");
  function file(name: string, dir = "") {
    return (
      <button
        key={name}
        className="block px-2 py-1.5 rounded-lg hover:bg-muted aria-pressed:text-primary"
        aria-pressed={path === dir + name}
        onClick={() => select(dir + name)}
      >
        📄 {name}
      </button>
    );
  }
  return (
    <div className="space-y-6">
      <PageHeader title="Tree View" description="Expand folders and select a file." />
      <Card>
        <CardHeader>
          <CardTitle>File Explorer</CardTitle>
        </CardHeader>
        <CardContent className="text-sm">
          <details open>
            <summary className="cursor-pointer py-2">📁 src</summary>
            {Object.entries(folders).map(([dir, files]) => (
              <details open key={dir} className="ml-5">
                <summary className="cursor-pointer py-2">📁 {dir}</summary>
                <div className="ml-5">{files.map((f) => file(f, "src/" + dir + "/"))}</div>
              </details>
            ))}
          </details>
          {file("package.json")}
          {file("tsconfig.json")}
          <p role="status" className="mt-3 text-muted-foreground">
            {path}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
