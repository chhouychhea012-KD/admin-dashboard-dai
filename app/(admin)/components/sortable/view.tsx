"use client";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const items = [
  { id: 1, title: "Design Homepage", priority: "High" },
  { id: 2, title: "Fix Navigation Bug", priority: "Medium" },
  { id: 3, title: "Update Documentation", priority: "Low" },
  { id: 4, title: "Review Pull Requests", priority: "High" },
  { id: 5, title: "Deploy to Staging", priority: "Medium" },
];

export default function SortablePage() {
  const [rows, setRows] = useState(items);
  function move(from: number, to: number) {
    if (from < 0 || to < 0 || from >= rows.length || to >= rows.length) return;
    const next = [...rows];
    next.splice(to, 0, next.splice(from, 1)[0]);
    setRows(next);
  }
  return (
    <div className="space-y-6">
      <PageHeader title="Sortable" description="Drag-and-drop sortable list interface." />

      <Card>
        <CardHeader>
          <CardTitle>Sortable List</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {rows.map((item, i) => (
              <div
                key={item.id}
                draggable
                onDragStart={(e) => e.dataTransfer.setData("text/plain", String(i))}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const index = e.dataTransfer.getData("text/plain");
                  if (index) move(Number(index), i);
                }}
                className="flex items-center gap-3 rounded-xl border border-border px-4 py-3 cursor-grab hover:bg-muted/50 transition-colors"
              >
                <span className="text-muted-foreground">⠿</span>
                <span className="flex-1 text-sm font-medium">{item.title}</span>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full ${
                    item.priority === "High"
                      ? "bg-destructive/10 text-destructive"
                      : item.priority === "Medium"
                        ? "bg-warning/10 text-warning"
                        : "bg-muted text-muted-foreground"
                  }`}
                >
                  {item.priority}
                </span>
                <button
                  className="p-1"
                  disabled={!i}
                  aria-label={"Move " + item.title + " up"}
                  onClick={() => move(i, i - 1)}
                >
                  ↑
                </button>
                <button
                  className="p-1"
                  disabled={i === rows.length - 1}
                  aria-label={"Move " + item.title + " down"}
                  onClick={() => move(i, i + 1)}
                >
                  ↓
                </button>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            Drag a row or use the arrows to change its position.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
