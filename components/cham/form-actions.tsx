"use client";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useLocale } from "./locale";

export function FormActions({
  busy,
  onCancel,
  children,
  submitLabel = "Save",
}: {
  busy: boolean;
  onCancel?: () => void;
  children?: ReactNode;
  submitLabel?: string;
}) {
  const { t } = useLocale();
  return (
    <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-end gap-2 border-t border-border bg-card px-4 py-3 sm:-mx-6 sm:px-6">
      {onCancel && (
        <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>
          {t("Cancel")}
        </Button>
      )}
      <Button type="submit" value="save" className="order-last" isLoading={busy}>
        {t(submitLabel)}
      </Button>
      {children}
    </div>
  );
}
