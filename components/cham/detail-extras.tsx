"use client";
import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { useLocale } from "./locale";
import { useResource } from "./use-resource";
import { Panel, ErrorNotice, Confirm, display, statusLabel } from "./shared";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { send, ApiError, type Row } from "@/lib/cham/api";
export function Reauthenticate({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { t } = useLocale();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit() {
    setBusy(true);
    try {
      await send("/auth/reauthenticate", { password });
      setPassword("");
      onSuccess();
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError(0, "REQUEST_FAILED"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog title={t("Reauthenticate")} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Input
          type="password"
          autoComplete="current-password"
          label={t("Current password")}
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <ErrorNotice error={error} />
        <Button isLoading={busy}>{t("Confirm")}</Button>
      </form>
    </Dialog>
  );
}
export function LedgerHistory({ id, onChanged }: { id: string; onChanged?: () => void }) {
  const { t, session } = useLocale();
  const history = useResource<Row[]>("/obligations/" + id + "/history");
  const [waiver, setWaiver] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  async function reverse() {
    setBusy(true);
    try {
      await send("/waivers/" + waiver + "/reverse", { reason });
      setWaiver("");
      setReason("");
      setError(null);
      history.refresh();
      onChanged?.();
      toast.success(t("Saved"));
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError(0, "REQUEST_FAILED"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel>
      <h2 className="mb-3 font-semibold">{t("History")}</h2>
      <ErrorNotice error={history.error} retry={history.refresh} />
      {history.loading ? (
        <p>{t("Loading")}</p>
      ) : !history.data?.length ? (
        <p>{t("No records")}</p>
      ) : (
        <div className="space-y-2">
          {history.data.map((r) => (
            <div
              key={String(r.id)}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-2 text-sm"
            >
              <div>
                <strong>{t(statusLabel(r.event))}</strong> · {display(r.amount)}{" "}
                {display(r.currency)} · {display(r.event_date)}{" "}
                <p className="text-xs text-muted-foreground">
                  {display(r.actor_name)} {r.reversed ? t("Cancelled") : ""} {r.reason || ""}
                </p>
              </div>
              {r.event === "WAIVER" &&
                !r.reversed &&
                session?.permissions.includes("LEDGER_REVERSE") && (
                  <Button size="sm" variant="outline" onClick={() => setWaiver(String(r.id))}>
                    {t("Reverse")}
                  </Button>
                )}
              {["ORIGINAL_GIFT", "RETURN_GIFT"].includes(String(r.event)) && (
                <Link className="text-primary" href={"/gifts/" + r.id}>
                  {t("View")}
                </Link>
              )}
            </div>
          ))}
        </div>
      )}
      {waiver && (
        <Confirm
          title={t("Confirm action")}
          busy={busy}
          onClose={() => setWaiver("")}
          onConfirm={() => void reverse()}
        >
          <Input
            label={t("Reason")}
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <ErrorNotice error={error} />
        </Confirm>
      )}
    </Panel>
  );
}
type Statement = { totals: Row[]; gifts: Row[]; obligations: Row[]; people: number };
export function StatementExtras({ entity, id }: { entity: string; id: string }) {
  const { t, session } = useLocale();
  const s = useResource<Statement>("/" + entity + "/" + id + "/statement");
  const key = entity === "people" ? "personId" : "ceremonyId";
  return (
    <Panel>
      <h2 className="mb-3 font-semibold">{t("Current balances")}</h2>
      <ErrorNotice error={s.error} retry={s.refresh} />
      {s.loading ? (
        <p>{t("Loading")}</p>
      ) : (
        s.data && (
          <>
            {entity === "ceremonies" && (
              <p className="mb-3 text-sm">
                {t("People")} · {s.data.people}
              </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              {s.data.totals.map((r, i) => (
                <p key={i} className="rounded-lg bg-muted p-3 text-sm">
                  {t(statusLabel(r.direction))} · {display(r.amount)} {display(r.currency)} ·{" "}
                  {display(r.count)}
                </p>
              ))}
            </div>
            {entity === "people" &&
              s.data.obligations.map((r) => (
                <p key={String(r.id)} className="mt-2 text-sm">
                  <Link className="text-primary" href={"/obligations/" + r.id}>
                    {t(statusLabel(r.kind))} · {display(r.remaining)} {display(r.currency)} ·{" "}
                    {t(statusLabel(r.state))}
                  </Link>
                </p>
              ))}
            <h3 className="mt-4 font-medium">{t("Recent records")}</h3>
            {s.data.gifts.map((r) => (
              <p key={String(r.id)} className="text-sm">
                <Link className="text-primary" href={"/gifts/" + r.id}>
                  {display(r.gift_date)} · {t(statusLabel(r.direction))} · {display(r.amount)}{" "}
                  {display(r.currency)}
                </Link>
              </p>
            ))}
            <div className="mt-4 flex flex-wrap gap-4 text-sm text-primary">
              <Link href={"/gifts?" + key + "=" + id}>{t("All Gift Records")}</Link>
              {session?.permissions.includes("REPORT_READ") && (
                <Link href={"/reports?" + key + "=" + id}>{t("Reports")}</Link>
              )}
              {entity === "people" && session?.permissions.includes("LEDGER_WRITE") && (
                <Link href={"/gifts/new?personId=" + id}>{t("Add Gift")}</Link>
              )}
            </div>
          </>
        )
      )}
    </Panel>
  );
}
export function NoteEditor({ gift, onSaved }: { gift: Row; onSaved: () => void }) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState(String(gift.note || ""));
  const [paperReference, setPaperReference] = useState(String(gift.paper_reference || ""));
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try {
      await send(
        "/gifts/" + gift.id + "/note",
        { note, paperReference: paperReference.trim() || null, version: gift.version },
        "PATCH",
      );
      setOpen(false);
      onSaved();
      toast.success(t("Saved"));
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError(0, "REQUEST_FAILED"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          setNote(String(gift.note || ""));
          setPaperReference(String(gift.paper_reference || ""));
          setError(null);
          setOpen(true);
        }}
      >
        {t("Note")}
      </Button>
      {open && (
        <Dialog title={t("Note")} onClose={() => setOpen(false)}>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <Input
              label={t("Paper record reference")}
              placeholder={t("Book, page and line (optional)")}
              maxLength={120}
              value={paperReference}
              onChange={(e) => setPaperReference(e.target.value)}
            />
            <Input
              label={t("Note")}
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <ErrorNotice error={error} />
            <Button isLoading={busy}>{t("Save")}</Button>
          </form>
        </Dialog>
      )}
    </>
  );
}
