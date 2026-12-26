"use client";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Eye, Pencil, Trash2, RotateCcw, KeyRound, HandCoins, CircleMinus } from "lucide-react";
import { toast } from "sonner";
import { useLocale } from "./locale";
import { EntityForm, GiftForm } from "./forms";
import { useResource } from "./use-resource";
import { Reauthenticate } from "./detail-extras";
import { ErrorNotice } from "./shared";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError, send, type Row } from "@/lib/cham/api";

export function ObligationActions({ row, onChanged }: { row: Row; onChanged: () => void }) {
  const { t, session } = useLocale();
  const [mode, setMode] = useState<"return" | "waive" | "">("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const open = ["OPEN", "PARTIAL"].includes(String(row.state));
  function close() {
    setMode("");
    setReason("");
    setError(null);
  }
  async function waive() {
    setBusy(true);
    try {
      await send("/obligations/" + row.id + "/waive", { reason, version: row.version });
      toast.success(t("Saved"));
      close();
      onChanged();
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError(0, "REQUEST_FAILED"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        <IconAction label={t("View")} href={"/obligations/" + row.id}>
          <Eye className="size-4" />
        </IconAction>
        {open && session?.permissions.includes("LEDGER_WRITE") && (
          <IconAction label={t("Record Return")} onClick={() => setMode("return")}>
            <HandCoins className="size-4" />
          </IconAction>
        )}
        {open && session?.permissions.includes("LEDGER_REVERSE") && (
          <IconAction label={t("Waive")} onClick={() => setMode("waive")}>
            <CircleMinus className="size-4" />
          </IconAction>
        )}
      </div>
      {mode === "return" && (
        <Dialog wide title={t("Record Return")} closeLabel={t("Close")} onClose={close}>
          <GiftForm
            obligation={row}
            onCancel={close}
            onSaved={() => {
              close();
              onChanged();
            }}
          />
        </Dialog>
      )}
      {mode === "waive" && (
        <Dialog title={t("Waive")} closeLabel={t("Close")} onClose={close}>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void waive();
            }}
          >
            <p className="text-sm text-muted-foreground">
              {String(row.person_name)} · {String(row.remaining)} {String(row.currency)}
            </p>
            <Input
              label={t("Reason")}
              required
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            <ErrorNotice error={error} />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" disabled={busy} onClick={close}>
                {t("Cancel")}
              </Button>
              <Button isLoading={busy}>{t("Confirm")}</Button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}

export function GiftActions({ row, onChanged }: { row: Row; onChanged: () => void }) {
  const { t, session } = useLocale();
  const [mode, setMode] = useState<"correct" | "reverse" | "">("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const context = useResource<{ obligation?: Row }>(
    mode === "correct" && row.purpose === "RETURN_GIFT" ? "/gifts/" + row.id + "/context" : null,
  );
  function close() {
    setMode("");
    setReason("");
    setError(null);
  }
  async function reverse() {
    setBusy(true);
    try {
      await send("/gifts/" + row.id + "/reverse", { reason, version: row.version });
      toast.success(t("Saved"));
      close();
      onChanged();
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError(0, "REQUEST_FAILED"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        <IconAction label={t("View")} href={"/gifts/" + row.id}>
          <Eye className="size-4" />
        </IconAction>
        {!row.reversed && session?.permissions.includes("LEDGER_REVERSE") && (
          <>
            <IconAction label={t("Record correction")} onClick={() => setMode("correct")}>
              <Pencil className="size-4" />
            </IconAction>
            <IconAction label={t("Reverse")} danger onClick={() => setMode("reverse")}>
              <RotateCcw className="size-4" />
            </IconAction>
          </>
        )}
      </div>
      {mode === "correct" && (
        <Dialog wide title={t("Record correction")} closeLabel={t("Close")} onClose={close}>
          <ErrorNotice error={context.error} retry={context.refresh} />
          {row.purpose !== "RETURN_GIFT" || context.data?.obligation ? (
            <GiftForm
              original={row}
              obligation={context.data?.obligation}
              onCancel={close}
              onSaved={() => {
                close();
                onChanged();
              }}
            />
          ) : context.loading ? (
            <p>{t("Loading")}</p>
          ) : null}
        </Dialog>
      )}
      {mode === "reverse" && (
        <Dialog title={t("Reverse")} closeLabel={t("Close")} onClose={close}>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void reverse();
            }}
          >
            <p className="text-sm text-muted-foreground">
              {String(row.reference)} · {String(row.amount)} {String(row.currency)}
            </p>
            <Input
              label={t("Reason")}
              required
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            <ErrorNotice error={error} />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" disabled={busy} onClick={close}>
                {t("Cancel")}
              </Button>
              <Button variant="destructive" isLoading={busy}>
                {t("Confirm")}
              </Button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}

export function DirectoryActions({
  entity,
  row,
  onChanged,
}: {
  entity: "people" | "ceremonies";
  row: Row;
  onChanged: () => void;
}) {
  const { t, session } = useLocale();
  const canEdit = session?.permissions.includes(
    entity === "people" ? "CONTACT_WRITE" : "CEREMONY_WRITE",
  );
  const [mode, setMode] = useState<"edit" | "archive" | "restore" | "">("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  function close() {
    setMode("");
    setError(null);
  }
  async function changeStatus() {
    setBusy(true);
    try {
      await send("/" + entity + "/" + row.id + "/" + mode + "?version=" + row.version, {});
      toast.success(t("Saved"));
      close();
      onChanged();
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError(0, "REQUEST_FAILED"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        <IconAction label={t("View")} href={"/" + entity + "/" + row.id}>
          <Eye className="size-4" />
        </IconAction>
        {canEdit && (
          <>
            <IconAction label={t("Edit")} onClick={() => setMode("edit")}>
              <Pencil className="size-4" />
            </IconAction>
            <IconAction
              label={t(row.archived_at ? "Restore" : "Archive")}
              danger={!row.archived_at}
              onClick={() => setMode(row.archived_at ? "restore" : "archive")}
            >
              {row.archived_at ? <RotateCcw className="size-4" /> : <Trash2 className="size-4" />}
            </IconAction>
          </>
        )}
      </div>
      {mode === "edit" && (
        <Dialog
          wide
          title={t(entity === "people" ? "Edit person" : "Edit ceremony")}
          closeLabel={t("Close")}
          onClose={close}
        >
          <EntityForm
            entity={entity}
            initial={row}
            onCancel={close}
            onSaved={() => {
              close();
              onChanged();
            }}
          />
        </Dialog>
      )}
      {(mode === "archive" || mode === "restore") && (
        <Dialog
          title={t(mode === "archive" ? "Archive" : "Restore")}
          closeLabel={t("Close")}
          onClose={close}
        >
          <div className="space-y-4">
            <p className="text-sm font-medium">{String(row.full_name || row.title)}</p>
            <p className="text-sm text-muted-foreground">{t("Confirm action")}</p>
            <ErrorNotice error={error} />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" disabled={busy} onClick={close}>
                {t("Cancel")}
              </Button>
              <Button
                type="button"
                variant={mode === "archive" ? "destructive" : "default"}
                isLoading={busy}
                onClick={() => void changeStatus()}
              >
                {t("Confirm")}
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}

export function IconAction({
  label,
  children,
  onClick,
  href,
  danger = false,
  disabled = false,
}: {
  label: string;
  children: ReactNode;
  onClick?: () => void;
  href?: string;
  danger?: boolean;
  disabled?: boolean;
}) {
  const cls =
    "inline-flex size-9 items-center justify-center rounded-lg border border-border " +
    (danger
      ? "text-destructive hover:bg-destructive/10"
      : "text-muted-foreground hover:bg-muted hover:text-foreground");
  return href ? (
    <Link href={href} title={label} aria-label={label} className={cls}>
      {children}
    </Link>
  ) : (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      className={cls + " disabled:opacity-50"}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export function AccountActions({
  row,
  onChanged,
  showView = true,
}: {
  row: Row;
  onChanged: () => void;
  showView?: boolean;
}) {
  const { t, session } = useLocale();
  const p = session?.permissions || [];
  const [mode, setMode] = useState<"edit" | "delete" | "restore" | "reset" | "">("");
  const [reason, setReason] = useState("");
  const [reauth, setReauth] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [secret, setSecret] = useState("");
  const self = row.id === session?.id;
  const deleted = !!row.deletedAt;
  const manageable =
    (row.role !== "ADMIN" || session?.role === "ADMIN") &&
    Array.isArray(row.permissions) &&
    row.permissions.every((permission) => p.includes(String(permission)));
  const close = () => {
    setMode("");
    setReason("");
    setError(null);
    setReauth(false);
  };
  async function execute() {
    setReauth(false);
    setBusy(true);
    try {
      const result = await send<{ temporaryPassword?: string }>(
        "/users/" +
          row.id +
          (mode === "restore" ? "/restore" : mode === "reset" ? "/reset-password" : ""),
        mode === "reset" ? { reason } : { reason, version: row.version },
        mode === "delete" ? "DELETE" : "POST",
      );
      if (mode === "reset" && result.temporaryPassword) {
        setSecret(result.temporaryPassword);
        close();
        return;
      }
      toast.success(t(mode === "restore" ? "Account restored" : "Account deleted"));
      close();
      onChanged();
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError(0, "REQUEST_FAILED"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="flex items-center gap-1.5">
        {showView && p.includes("USER_READ") && (
          <IconAction label={t("View")} href={"/users/" + row.id}>
            <Eye className="size-4" />
          </IconAction>
        )}
        {p.includes("USER_UPDATE") && manageable && !deleted && (
          <IconAction label={t("Edit")} onClick={() => setMode("edit")}>
            <Pencil className="size-4" />
          </IconAction>
        )}
        {p.includes("USER_DISABLE") && manageable && !self && (
          <IconAction
            label={t(deleted ? "Restore" : "Delete")}
            danger={!deleted}
            onClick={() => setMode(deleted ? "restore" : "delete")}
          >
            {deleted ? <RotateCcw className="size-4" /> : <Trash2 className="size-4" />}
          </IconAction>
        )}
        {p.includes("USER_RESET_PASSWORD") && manageable && !deleted && !self && (
          <IconAction label={t("Reset password")} onClick={() => setMode("reset")}>
            <KeyRound className="size-4" />
          </IconAction>
        )}
      </div>
      {mode === "edit" && (
        <Dialog wide title={t("Edit user")} closeLabel={t("Close")} onClose={close}>
          <EntityForm
            entity="users"
            initial={row}
            onCancel={close}
            onSaved={() => {
              close();
              onChanged();
            }}
          />
        </Dialog>
      )}
      {(mode === "delete" || mode === "restore" || mode === "reset") && !reauth && (
        <Dialog
          title={t(
            mode === "delete"
              ? "Delete user"
              : mode === "restore"
                ? "Restore user"
                : "Reset password",
          )}
          onClose={close}
        >
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (mode === "delete") void execute();
              else setReauth(true);
            }}
          >
            <p className="text-sm text-muted-foreground">
              {mode === "reset"
                ? t("A temporary password will be issued and existing sessions will end.")
                : t(
                    mode === "delete"
                      ? "The account will be disabled. Historical records will be preserved."
                      : "The account will be enabled again.",
                  )}
            </p>
            <p className="font-medium">
              {String(row.name)} · {String(row.email)}
            </p>
            <Input
              label={t("Reason")}
              required
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            <ErrorNotice error={error} />
            <div className="flex gap-2">
              <Button type="button" variant="outline" disabled={busy} onClick={close}>
                {t("Cancel")}
              </Button>
              <Button isLoading={busy} variant={mode === "delete" ? "destructive" : "default"}>
                {t("Confirm")}
              </Button>
            </div>
          </form>
        </Dialog>
      )}
      {reauth && (
        <Reauthenticate onClose={() => setReauth(false)} onSuccess={() => void execute()} />
      )}
      {secret && (
        <Dialog
          title={t("Temporary password")}
          onClose={() => {
            setSecret("");
            onChanged();
          }}
        >
          <p className="break-all font-mono">{secret}</p>
          <Button
            onClick={() => {
              setSecret("");
              onChanged();
            }}
          >
            {t("Confirm")}
          </Button>
        </Dialog>
      )}
    </>
  );
}
