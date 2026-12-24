"use client";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useState } from "react";

export default function ModalsPage() {
  const [activeModal, setActiveModal] = useState<string | null>(null);

  const [item, setItem] = useState("Sample item");
  const close = () => setActiveModal(null);
  return (
    <div className="space-y-6">
      <PageHeader title="Modals" description="Dialog overlays for focused interactions." />

      <Card>
        <CardHeader>
          <CardTitle>Modal Triggers</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button onClick={() => setActiveModal("basic")}>Basic Modal</Button>
          <Button disabled={!item} variant="destructive" onClick={() => setActiveModal("confirm")}>
            Confirmation
          </Button>
          <Button variant="outline" onClick={() => setActiveModal("form")}>
            Form Modal
          </Button>
        </CardContent>
      </Card>

      <p role="status">{item || "Item deleted"}</p>
      {activeModal && (
        <Dialog
          title={
            activeModal === "basic"
              ? "Basic Modal"
              : activeModal === "form"
                ? "Create New Item"
                : "Delete Item?"
          }
          onClose={close}
        >
          {activeModal === "basic" ? (
            <>
              <p>This is a simple modal dialog with a close button.</p>
              <Button onClick={close}>Close dialog</Button>
            </>
          ) : activeModal === "confirm" ? (
            <>
              <p>Delete {item}?</p>
              <div className="flex gap-2">
                <Button variant="outline" onClick={close}>
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => {
                    setItem("");
                    close();
                  }}
                >
                  Delete
                </Button>
              </div>
            </>
          ) : (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                const values = new FormData(e.currentTarget);
                setItem(values.get("name") + " — " + values.get("email"));
                close();
              }}
            >
              <Input label="Name" name="name" required pattern=".*\S.*" />
              <Input label="Email" name="email" type="email" required />
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={close}>
                  Cancel
                </Button>
                <Button>Submit</Button>
              </div>
            </form>
          )}
        </Dialog>
      )}
    </div>
  );
}
