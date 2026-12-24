"use client";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function CookieNoticePage() {
  const [choice, save] = useState("");
  const [analytics, setAnalytics] = useState(true);
  const [marketing, setMarketing] = useState(false);
  const [manage, setManage] = useState(false);
  return (
    <div className="space-y-6">
      <PageHeader title="Cookie Notice" description="Cookie consent banner and card examples." />

      {choice ? (
        <Card className="p-5">
          <p role="status">{choice}</p>
          <Button
            className="mt-3"
            onClick={() => {
              save("");
              setManage(false);
            }}
          >
            Change preferences
          </Button>
        </Card>
      ) : (
        <>
          {!manage && (
            <Card>
              <CardHeader>
                <CardTitle>Bottom Bar Style</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="rounded-xl border border-border bg-card p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-muted-foreground">
                      We use cookies to improve your experience. By continuing to use this site, you
                      agree to our cookie policy.
                    </p>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={() => {
                          setMarketing(true);
                          setAnalytics(true);
                          save("All cookies accepted");
                        }}
                      >
                        Accept All
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setManage(true)}>
                        Manage
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Floating Card Style</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="mx-auto max-w-sm rounded-xl border border-border bg-card p-6 shadow-dropdown">
                <div className="mb-1 text-lg">🍪</div>
                <h4 className="font-semibold">Cookie Preferences</h4>
                <p className="mt-2 text-sm text-muted-foreground">
                  This website uses cookies to ensure you get the best experience on our website.
                </p>
                <div className="mt-4 space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span>Essential</span>
                    <span className="text-xs text-muted-foreground">Always on</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span>Analytics</span>
                    <input
                      type="checkbox"
                      aria-label="analytics"
                      checked={analytics}
                      onChange={(e) => setAnalytics(e.target.checked)}
                    />
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span>Marketing</span>
                    <input
                      type="checkbox"
                      aria-label="marketing"
                      checked={marketing}
                      onChange={(e) => setMarketing(e.target.checked)}
                    />
                  </div>
                </div>
                <div className="mt-4 flex gap-2">
                  <Button
                    onClick={() =>
                      save(
                        "Saved preferences. Analytics " +
                          (analytics ? "on" : "off") +
                          ", marketing " +
                          (marketing ? "on" : "off"),
                      )
                    }
                    size="sm"
                    className="flex-1"
                  >
                    Save
                  </Button>
                  <Button
                    onClick={() => {
                      setAnalytics(false);
                      setMarketing(false);
                      save("Only essential cookies enabled");
                    }}
                    size="sm"
                    variant="outline"
                    className="flex-1"
                  >
                    Decline
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
