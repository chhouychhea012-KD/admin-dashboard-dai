import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Colored Links",
};

export default function ColoredLinksPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Colored Links"
        description="Links styled with different color utilities."
      />

      <Card>
        <CardHeader>
          <CardTitle>Link Colors</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <p>
              <Link
                href="/components/buttons"
                className="text-primary underline hover:text-primary/80"
              >
                Primary link
              </Link>
            </p>
            <p>
              <Link
                href="/components/buttons"
                className="text-green-600 underline hover:text-green-500"
              >
                Success link
              </Link>
            </p>
            <p>
              <Link
                href="/components/buttons"
                className="text-destructive underline hover:text-destructive/80"
              >
                Destructive link
              </Link>
            </p>
            <p>
              <Link
                href="/components/buttons"
                className="text-yellow-600 underline hover:text-yellow-500"
              >
                Warning link
              </Link>
            </p>
            <p>
              <Link
                href="/components/buttons"
                className="text-blue-600 underline hover:text-blue-500"
              >
                Info link
              </Link>
            </p>
            <p>
              <Link
                href="/components/buttons"
                className="text-muted-foreground underline hover:text-foreground"
              >
                Muted link
              </Link>
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Links in Context</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            This is a paragraph with an{" "}
            <Link
              href="/components/buttons"
              className="text-primary underline hover:text-primary/80"
            >
              inline primary link
            </Link>
            , a{" "}
            <Link
              href="/components/buttons"
              className="text-green-600 underline hover:text-green-500"
            >
              success link
            </Link>
            , and a{" "}
            <Link
              href="/components/buttons"
              className="text-destructive underline hover:text-destructive/80"
            >
              destructive link
            </Link>{" "}
            demonstrating links within text content.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
