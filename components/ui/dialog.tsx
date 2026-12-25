"use client";
import { useId, useRef, useEffect, useState, type ReactNode } from "react";
import { Button, Input } from "@/components/ui";
import { X } from "lucide-react";
export function Dialog({
  title,
  children,
  onClose,
  side = false,
  wide = false,
  large = false,
  description,
  closeLabel = "Close",
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  side?: boolean;
  wide?: boolean;
  large?: boolean;
  description?: string;
  closeLabel?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={
        "overflow-hidden border border-border bg-card text-foreground shadow-modal focus:outline-none " +
        (side
          ? "ml-auto mr-0 h-dvh max-h-dvh w-[calc(100vw-1rem)] max-w-md"
          : "m-auto max-h-[90dvh] w-[calc(100vw-1.5rem)] rounded-xl sm:w-[calc(100vw-3rem)] " +
            (large ? "max-w-[46rem]" : wide ? "max-w-[38rem]" : "max-w-[28rem]"))
      }
    >
      <div className={side ? "flex h-full flex-col" : "flex max-h-[calc(90dvh-2px)] flex-col"}>
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-4 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-semibold">
              {title}
            </h2>
            {description && (
              <p id={descriptionId} className="mt-1 text-sm text-muted-foreground">
                {description}
              </p>
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={closeLabel}
            onClick={onClose}
          >
            <X className="size-4" />
          </Button>
        </div>
        <div className="min-h-0 overflow-y-auto p-4 sm:p-6 [&_input:not([type=checkbox]):not([type=file])]:min-h-11 [&_select]:min-h-11">
          {children}
        </div>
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
