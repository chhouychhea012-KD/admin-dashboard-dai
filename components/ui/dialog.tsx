"use client";
import { useRef, useEffect, useState, type ReactNode } from "react";
import { Button, Input } from "@/components/ui";
export function Dialog({
  title,
  children,
  onClose,
  side = false,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  side?: boolean;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={
        "bg-card text-foreground shadow-modal " +
        (wide ? "w-[92vw] " : "w-[min(92vw,30rem)] ") +
        (side ? "ml-auto mr-0 h-dvh max-h-dvh" : "m-auto rounded-xl")
      }
    >
      <div className="p-6 space-y-4">
        <div className="flex justify-between items-center">
          <h2 className="font-semibold">{title}</h2>
          <Button type="button" variant="ghost" size="icon" aria-label="Close" onClick={onClose}>
            ×
          </Button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Editor({
  title,
  fields,
  onSave,
}: {
  title: string;
  fields: Record<string, string>;
  onSave: (values: Record<string, string>) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>{title}</Button>
      {open && (
        <Dialog title={title} onClose={() => setOpen(false)}>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const values = Object.fromEntries(
                Array.from(new FormData(e.currentTarget), ([k, v]) => [k, String(v).trim()]),
              );
              onSave(values);
              setOpen(false);
            }}
          >
            {Object.entries(fields).map(([key, value]) => (
              <Input
                key={key}
                required
                name={key}
                label={key}
                pattern=".*\S.*"
                defaultValue={value}
                type={key === "Email" ? "email" : "text"}
              />
            ))}
            <Button>Save</Button>
          </form>
        </Dialog>
      )}
    </>
  );
}
