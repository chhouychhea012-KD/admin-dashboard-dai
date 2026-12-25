"use client";
import { useState } from "react";
import { Eye } from "lucide-react";
import { useLocale } from "./locale";
import { useResource } from "./use-resource";
import { IconAction } from "./management-actions";
import { ErrorNotice, display, statusLabel } from "./shared";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { Row } from "@/lib/cham/api";

export function ActivityAction({ entity, id }: { entity: string; id: string }) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const event = useResource<Row>(open ? "/" + entity + "/" + id : null);
  const labels: Record<string, string> = {
    occurred_at: "Date",
    action: "Action",
    entity_type: "Type",
    entity_id: "Record ID",
    actor_name: "Performed by",
    result: "Result",
    summary: "Reason",
  };
  return (
    <>
      <IconAction label={t("View")} onClick={() => setOpen(true)}>
        <Eye className="size-4" />
      </IconAction>
      {open && (
        <Dialog title={t("Activity details")} onClose={() => setOpen(false)}>
          <ErrorNotice error={event.error} retry={event.refresh} />
          {event.loading ? (
            <p>{t("Loading")}</p>
          ) : (
            event.data && (
              <dl className="space-y-3">
                {Object.entries(labels).map(
                  ([key, label]) =>
                    event.data?.[key] != null && (
                      <div key={key}>
                        <dt className="text-xs text-muted-foreground">{t(label)}</dt>
                        <dd className="break-words text-sm font-medium">
                          {["action", "entity_type", "result"].includes(key)
                            ? t(statusLabel(event.data?.[key]))
                            : display(event.data?.[key])}
                        </dd>
                      </div>
                    ),
                )}
              </dl>
            )
          )}
          <Button variant="outline" onClick={() => setOpen(false)}>
            {t("Close")}
          </Button>
        </Dialog>
      )}
    </>
  );
}
