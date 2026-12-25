"use client";

import { useEffect, useState } from "react";
import { Camera, ShieldCheck, Trash2, Upload } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/cham/api";
import { profileAvatarUrl } from "@/lib/cham/avatar";
import { toast } from "sonner";
import { useLocale } from "./locale";

export function ProfilePhoto({
  name,
  role,
  revision,
  editable,
  onUpdated,
}: {
  name: string;
  role?: string;
  revision?: string;
  editable: boolean;
  onUpdated: () => void;
}) {
  const { t } = useLocale();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  function choose(next?: File) {
    if (!next) return;
    if (!["image/jpeg", "image/png"].includes(next.type) || next.size > 2 * 1024 * 1024) {
      toast.error(t("Choose a PNG or JPEG image up to 2 MB."));
      return;
    }
    setFile(next);
    setPreview(URL.createObjectURL(next));
  }

  function clear() {
    setFile(null);
    setPreview(null);
  }

  async function update(remove = false) {
    if (!remove && !file) return;
    setBusy(true);
    try {
      await api(
        "/profile/avatar",
        remove
          ? { method: "DELETE" }
          : { method: "PUT", body: file!, headers: { "Content-Type": file!.type } },
      );
      clear();
      onUpdated();
      toast.success(t(remove ? "Photo removed" : "Photo updated"));
    } catch {
      toast.error(t("Request failed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-col gap-5 sm:flex-row sm:items-center">
      <div className="relative w-fit">
        <Avatar
          src={preview || profileAvatarUrl(revision)}
          name={name}
          size="xl"
          className="size-24 ring-2 ring-border ring-offset-2 ring-offset-card"
        />
        <span
          className="absolute -bottom-1 -right-1 rounded-full border border-border bg-card p-1.5 text-muted-foreground shadow-card"
          aria-hidden="true"
        >
          <Camera className="size-4" />
        </span>
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <h2 className="break-words text-xl font-semibold tracking-tight">{name}</h2>
        {role && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
            <ShieldCheck className="size-3.5" aria-hidden="true" />
            {t(role)}
          </span>
        )}
        <p className="text-sm text-muted-foreground">
          {t("Choose a PNG or JPEG image up to 2 MB.")}
        </p>
        {editable && (
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-border px-3 text-sm font-medium hover:bg-muted focus-within:outline-2 focus-within:outline-primary">
              <Upload className="size-4" aria-hidden="true" />
              {t("Choose photo")}
              <input
                type="file"
                accept="image/png,image/jpeg"
                className="sr-only"
                disabled={busy}
                onChange={(e) => {
                  choose(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
            {file ? (
              <>
                <Button type="button" isLoading={busy} onClick={() => void update()}>
                  {t("Save photo")}
                </Button>
                <Button type="button" variant="ghost" disabled={busy} onClick={clear}>
                  {t("Cancel")}
                </Button>
              </>
            ) : revision ? (
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => void update(true)}
              >
                <Trash2 className="size-4" />
                {t("Remove photo")}
              </Button>
            ) : null}
          </div>
        )}
      </div>
    </section>
  );
}
