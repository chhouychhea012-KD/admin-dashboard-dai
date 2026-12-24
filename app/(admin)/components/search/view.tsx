"use client";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { navigation } from "@/config/navigation";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
const pages = navigation.flatMap((g) => g.items.flatMap((item) => item.children ?? [item]));
function SearchExample({
  title,
  icon = false,
  initial = "",
}: {
  title: string;
  icon?: boolean;
  initial?: string;
}) {
  const router = useRouter();
  const [query, set] = useState(initial);
  const results = query.trim()
    ? pages
        .filter((p) => (p.title + " " + p.href).toLowerCase().includes(query.trim().toLowerCase()))
        .slice(0, 6)
    : [];
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-2 rounded-lg border border-border px-3">
          {icon && <Search className="size-4" />}
          <input
            className="w-full bg-transparent py-2 text-sm"
            type="search"
            aria-label={title}
            placeholder="Search pages..."
            value={query}
            onChange={(e) => set(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && results[0]) router.push(results[0].href);
            }}
          />
        </div>
        {query.trim() && !results.length && <p className="p-2 text-sm">No results</p>}
        {results.map((p) => (
          <Link className="block p-2 text-sm hover:bg-muted" key={p.href} href={p.href}>
            {p.title}
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}
export default function SearchPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Search" description="Find a screen by title or path." />
      <SearchExample title="Basic Search" />
      <SearchExample title="With Icon" icon />
      <SearchExample title="With Suggestions" initial="Dash" />
    </div>
  );
}
