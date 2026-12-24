"use client";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function DropdownsPage() {
  const [selection, select] = useState("");
  return (
    <div className="space-y-6">
      <PageHeader title="Dropdowns" description="Dropdown menu examples and patterns." />

      <p role="status" className="text-sm">
        {selection && "Selected menu action — " + selection}
      </p>
      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Basic Dropdown</CardTitle>
          </CardHeader>
          <CardContent>
            <details open>
              <summary className="cursor-pointer text-sm mb-2">Toggle menu</summary>
              <div className="rounded-xl border border-border">
                <div className="border-b border-border px-4 py-2 text-sm font-medium text-muted-foreground">
                  Menu
                </div>
                <div className="p-1">
                  <button
                    className="block w-full text-left rounded-lg px-3 py-2 text-sm hover:bg-muted/50 cursor-pointer"
                    onClick={() => select("Action")}
                  >
                    {" "}
                    Action
                  </button>
                  <button
                    className="block w-full text-left rounded-lg px-3 py-2 text-sm hover:bg-muted/50 cursor-pointer"
                    onClick={() => select("Another action")}
                  >
                    {" "}
                    Another action
                  </button>
                  <button
                    className="block w-full text-left rounded-lg px-3 py-2 text-sm hover:bg-muted/50 cursor-pointer"
                    onClick={() => select("Something else")}
                  >
                    {" "}
                    Something else
                  </button>
                </div>
              </div>
            </details>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>With Dividers</CardTitle>
          </CardHeader>
          <CardContent>
            <details open>
              <summary className="cursor-pointer text-sm mb-2">Toggle menu</summary>
              <div className="rounded-xl border border-border p-1">
                <button
                  className="block w-full text-left rounded-lg px-3 py-2 text-sm hover:bg-muted/50 cursor-pointer"
                  onClick={() => select("Edit")}
                >
                  {" "}
                  Edit
                </button>
                <button
                  className="block w-full text-left rounded-lg px-3 py-2 text-sm hover:bg-muted/50 cursor-pointer"
                  onClick={() => select("Duplicate")}
                >
                  {" "}
                  Duplicate
                </button>
                <div className="my-1 border-t border-border" />
                <button
                  className="block w-full text-left rounded-lg px-3 py-2 text-sm hover:bg-muted/50 cursor-pointer"
                  onClick={() => select("Archive")}
                >
                  {" "}
                  Archive
                </button>
                <div className="my-1 border-t border-border" />
                <button
                  className="block w-full text-left rounded-lg px-3 py-2 text-sm text-destructive hover:bg-destructive/10 cursor-pointer"
                  onClick={() => select("Delete")}
                >
                  {" "}
                  Delete
                </button>
              </div>
            </details>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>With Icons</CardTitle>
          </CardHeader>
          <CardContent>
            <details open>
              <summary className="cursor-pointer text-sm mb-2">Toggle menu</summary>
              <div className="rounded-xl border border-border p-1">
                <button
                  className="block w-full text-left flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-muted/50 cursor-pointer"
                  onClick={() => select("✏️ Edit")}
                >
                  {" "}
                  ✏️ Edit
                </button>
                <button
                  className="block w-full text-left flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-muted/50 cursor-pointer"
                  onClick={() => select("📋 Copy")}
                >
                  {" "}
                  📋 Copy
                </button>
                <button
                  className="block w-full text-left flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-muted/50 cursor-pointer"
                  onClick={() => select("📁 Move to")}
                >
                  {" "}
                  📁 Move to
                </button>
                <button
                  className="block w-full text-left flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-muted/50 cursor-pointer"
                  onClick={() => select("⭐ Favorite")}
                >
                  {" "}
                  ⭐ Favorite
                </button>
                <div className="my-1 border-t border-border" />
                <button
                  className="block w-full text-left flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-destructive hover:bg-destructive/10 cursor-pointer"
                  onClick={() => select("🗑️ Delete")}
                >
                  {" "}
                  🗑️ Delete
                </button>
              </div>
            </details>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
