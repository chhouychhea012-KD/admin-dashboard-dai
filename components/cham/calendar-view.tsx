"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Gift,
  Mail,
  Wallet,
  Pencil,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { businessDate, send, ApiError, type Row, type Page } from "@/lib/cham/api";
import { useLocale } from "./locale";
import { useResource } from "./use-resource";
import { Panel, ErrorNotice } from "./shared";
import { DirectorySelect, GiftForm, SelectField } from "./forms";
import { FormActions } from "./form-actions";

type CalendarEvent = Row & {
  event_type: "NOTICE" | "WEDDING" | "REPAYMENT" | "CEREMONY";
  event_date: string;
};
const eventLabels = {
  NOTICE: "Invitation received",
  WEDDING: "Wedding date",
  REPAYMENT: "Repayment due",
  CEREMONY: "Ceremony",
};
const eventIcons = { NOTICE: Mail, WEDDING: Gift, REPAYMENT: Wallet, CEREMONY: CalendarDays };
const directions: [string, string][] = [
  ["THEY_REPAY", "They will repay us"],
  ["WE_REPAY", "We will repay them"],
  ["INFORMATION", "Information only"],
];
const statuses: [string, string][] = [
  ["OPEN", "Open"],
  ["COMPLETED", "Completed"],
  ["CANCELLED", "Cancelled"],
];
const dayDate = (date: string) => new Date(date + "T12:00:00Z");
const iso = (date: Date) => date.toISOString().slice(0, 10);
function addDays(date: string, days: number) {
  const d = dayDate(date);
  d.setUTCDate(d.getUTCDate() + days);
  return iso(d);
}
function moveMonth(month: string, delta: number) {
  const d = dayDate(month + "-01");
  d.setUTCMonth(d.getUTCMonth() + delta);
  return iso(d).slice(0, 7);
}
function formatDate(date: string, locale: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(locale === "km" ? "km-KH" : "en-GB", {
    ...options,
    timeZone: "UTC",
    calendar: "gregory",
  }).format(dayDate(date));
}
function amountText(row: Row) {
  const amount = row.linked_remaining ?? row.planned_amount;
  const currency = row.linked_currency ?? row.currency;
  return amount != null && currency ? String(amount) + " " + String(currency) : "";
}
function overdue(event: CalendarEvent, today: string) {
  return (
    event.event_type === "REPAYMENT" &&
    event.event_date < today &&
    event.status === "OPEN" &&
    (!event.linked_state || ["OPEN", "PARTIAL"].includes(String(event.linked_state)))
  );
}

export function CalendarView({
  noticeId,
  obligationId,
}: {
  noticeId?: string;
  obligationId?: string;
}) {
  const { t, locale, session } = useLocale();
  const router = useRouter();
  const today = businessDate();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);
  const [view, setView] = useState<"month" | "week" | "day" | "list">("month");
  const [filter, setFilter] = useState("ALL");
  const [includeCancelled, setIncludeCancelled] = useState(false);
  const [creating, setCreating] = useState(
    !!obligationId &&
      !!session?.permissions.includes("CALENDAR_WRITE") &&
      !!session?.permissions.includes("CONTACT_READ") &&
      !!session?.permissions.includes("LEDGER_READ"),
  );
  const [detail, setDetail] = useState<CalendarEvent | undefined>(
    noticeId ? { id: noticeId, event_type: "REPAYMENT", event_date: today } : undefined,
  );
  const prefill = useResource<Row>(
    obligationId && session?.permissions.includes("LEDGER_READ")
      ? "/obligations/" + obligationId
      : null,
  );
  const first = month + "-01";
  const start = addDays(first, -((dayDate(first).getUTCDay() + 6) % 7));
  const end = addDays(start, 41);
  const events = useResource<CalendarEvent[]>("/calendar?startDate=" + start + "&endDate=" + end);
  const attention = useResource<CalendarEvent[]>("/calendar/attention");
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const visible = (events.data || []).filter(
    (e) =>
      (includeCancelled || e.status !== "CANCELLED") &&
      (filter === "ALL" ||
        e.event_type === filter ||
        (filter === "WEDDING" && e.event_type === "CEREMONY")),
  );
  const monthEvents = visible.filter((e) => e.event_date.startsWith(month));
  const weekStart = addDays(selected, -((dayDate(selected).getUTCDay() + 6) % 7));
  const weekEnd = addDays(weekStart, 6);
  const agenda =
    view === "list"
      ? monthEvents
      : view === "week"
        ? visible.filter((e) => e.event_date >= weekStart && e.event_date <= weekEnd)
        : visible.filter((e) => e.event_date === selected);
  const canCreate =
    session?.permissions.includes("CALENDAR_WRITE") && session.permissions.includes("CONTACT_READ");
  function navigate(delta: number) {
    if (view === "week" || view === "day") {
      selectDay(addDays(selected, delta * (view === "week" ? 7 : 1)));
      return;
    }
    const next = moveMonth(month, delta);
    setMonth(next);
    setSelected(next + "-01");
  }
  function selectDay(date: string) {
    setSelected(date);
    setMonth(date.slice(0, 7));
  }
  function resetToday() {
    setMonth(today.slice(0, 7));
    setSelected(today);
  }
  function eventName(e: CalendarEvent) {
    return String(e.person_name || e.ceremony_title || t(eventLabels[e.event_type]));
  }
  function eventKey(e: CalendarEvent) {
    return e.event_type + ":" + String(e.id || e.ceremony_id) + ":" + e.event_date;
  }
  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Calendar")}
        description={t("Track invitations, wedding dates and repayments.")}
        actions={
          canCreate && (
            <Button onClick={() => setCreating(true)}>
              <CalendarPlus className="size-4" />
              {t("Add notification")}
            </Button>
          )
        }
      />
      <Panel className="space-y-3">
        <div>
          <h2 className="font-semibold">{t("Repayments to follow up")}</h2>
          <p className="text-sm text-muted-foreground">
            {t("Overdue and next 30 days · up to 20 reminders")}
          </p>
        </div>
        <ErrorNotice error={attention.error} retry={attention.refresh} />
        {attention.loading ? (
          <p className="text-sm text-muted-foreground">{t("Loading")}</p>
        ) : !attention.data?.length ? (
          <p className="text-sm text-muted-foreground">{t("No repayments to follow up")}</p>
        ) : (
          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {attention.data.map((e) => (
              <button
                key={eventKey(e)}
                type="button"
                onClick={() => setDetail(e)}
                className="flex items-center gap-3 rounded-lg border border-border p-3 text-left hover:bg-muted/40"
              >
                <Wallet
                  className={
                    "size-4 shrink-0 " + (overdue(e, today) ? "text-destructive" : "text-primary")
                  }
                />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{eventName(e)}</span>
                  <span className="block text-xs text-muted-foreground">
                    {formatDate(e.event_date, locale, { dateStyle: "medium" })} ·{" "}
                    {t(directions.find(([k]) => k === e.direction)?.[1] || "")}
                  </span>
                  {overdue(e, today) && (
                    <span className="text-xs text-destructive">{t("Overdue")}</span>
                  )}
                </span>
                <span className="text-sm font-medium">{amountText(e)}</span>
              </button>
            ))}
          </div>
        )}
      </Panel>
      <Panel className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              aria-label={t(view === "week" || view === "day" ? "Previous" : "Previous month")}
              onClick={() => navigate(-1)}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <h2 className="min-w-32 text-center font-semibold">
              {view === "day"
                ? formatDate(selected, locale, { dateStyle: "medium" })
                : view === "week"
                  ? formatDate(weekStart, locale, { dateStyle: "medium" }) +
                    " – " +
                    formatDate(weekEnd, locale, { dateStyle: "medium" })
                  : formatDate(first, locale, { month: "long", year: "numeric" })}
            </h2>
            <Button
              variant="outline"
              size="icon"
              aria-label={t(view === "week" || view === "day" ? "Next" : "Next month")}
              onClick={() => navigate(1)}
            >
              <ChevronRight className="size-4" />
            </Button>
            <Button variant="ghost" size="sm" onClick={resetToday}>
              {t("Today")}
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={view === "week" ? "secondary" : "outline"}
              size="sm"
              aria-pressed={view === "week"}
              onClick={() => setView("week")}
            >
              {t("Week")}
            </Button>
            <Button
              variant={view === "day" ? "secondary" : "outline"}
              size="sm"
              aria-pressed={view === "day"}
              onClick={() => setView("day")}
            >
              {t("Day")}
            </Button>
            <Button
              variant={view === "month" ? "secondary" : "outline"}
              size="sm"
              aria-pressed={view === "month"}
              onClick={() => setView("month")}
            >
              {t("Month")}
            </Button>
            <Button
              variant={view === "list" ? "secondary" : "outline"}
              size="sm"
              aria-pressed={view === "list"}
              onClick={() => setView("list")}
            >
              {t("List")}
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-full sm:w-56">
            <SelectField
              label={t("Event type")}
              value={filter}
              onChange={setFilter}
              options={[
                ["ALL", "All"],
                ["NOTICE", "Invitation received"],
                ["WEDDING", "Wedding date"],
                ["REPAYMENT", "Repayment due"],
              ]}
            />
          </div>
          <label className="flex min-h-9 items-center gap-2 text-sm text-muted-foreground">
            <input
              type="checkbox"
              checked={includeCancelled}
              onChange={(e) => setIncludeCancelled(e.target.checked)}
            />
            {t("Include cancelled")}
          </label>
        </div>
        <ErrorNotice error={events.error} retry={events.refresh} />
        {view === "month" && (
          <div className="overflow-hidden rounded-lg border border-border">
            <div className="grid grid-cols-7 bg-muted/50">
              {days.slice(0, 7).map((d) => (
                <div key={d} className="py-2 text-center text-xs font-medium text-muted-foreground">
                  {formatDate(d, locale, { weekday: "short" })}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {days.map((d) => {
                const items = visible.filter((e) => e.event_date === d);
                return (
                  <div
                    key={d}
                    className={
                      "min-h-14 min-w-0 border-t border-r border-border p-1 sm:min-h-24 sm:p-2 " +
                      (d === selected
                        ? "bg-primary/10"
                        : !d.startsWith(month)
                          ? "bg-muted/30"
                          : "bg-card")
                    }
                  >
                    <button
                      type="button"
                      aria-label={formatDate(d, locale, { dateStyle: "full" })}
                      aria-pressed={d === selected}
                      className={
                        "flex size-7 items-center justify-center rounded-md text-xs font-medium " +
                        (d === today ? "bg-primary text-primary-foreground" : "hover:bg-muted")
                      }
                      onClick={() => selectDay(d)}
                    >
                      {Number(d.slice(-2))}
                    </button>
                    <div className="mt-1 space-y-1">
                      {items.slice(0, 3).map((e) => (
                        <button
                          key={eventKey(e)}
                          type="button"
                          onClick={() => setDetail(e)}
                          className={
                            "hidden w-full truncate rounded px-1.5 py-1 text-left text-xs font-medium sm:block " +
                            (overdue(e, today)
                              ? "bg-destructive/10 text-destructive"
                              : "bg-primary/10 text-primary")
                          }
                        >
                          {t(eventLabels[e.event_type])} · {eventName(e)}
                        </button>
                      ))}
                      {items.length > 3 && (
                        <button
                          type="button"
                          className="hidden text-xs text-muted-foreground sm:block"
                          onClick={() => selectDay(d)}
                        >
                          +{items.length - 3}
                        </button>
                      )}
                      {!!items.length && (
                        <button
                          type="button"
                          className="rounded-full bg-primary/15 px-1.5 text-xs text-primary sm:hidden"
                          onClick={() => selectDay(d)}
                        >
                          {items.length}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        {view === "week" && (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-7">
            {Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)).map((d) => (
              <div key={d} className="min-w-0 rounded-lg border border-border p-2">
                <button
                  type="button"
                  className="mb-2 text-sm font-medium text-primary"
                  onClick={() => {
                    selectDay(d);
                    setView("day");
                  }}
                >
                  {formatDate(d, locale, { weekday: "short", day: "numeric" })}
                </button>
                {visible
                  .filter((e) => e.event_date === d)
                  .map((e) => (
                    <button
                      key={eventKey(e)}
                      type="button"
                      onClick={() => setDetail(e)}
                      className={
                        "mb-1 block w-full rounded p-2 text-left text-xs " +
                        (overdue(e, today)
                          ? "bg-destructive/10 text-destructive"
                          : "bg-primary/10 text-primary")
                      }
                    >
                      {t(eventLabels[e.event_type])} · {eventName(e)}
                    </button>
                  ))}
              </div>
            ))}
          </div>
        )}
        <div className="space-y-3">
          <h2 className="font-semibold">
            {view === "month" || view === "day"
              ? formatDate(selected, locale, { dateStyle: "full" })
              : t(view === "week" ? "Weekly agenda" : "Monthly agenda")}
          </h2>
          {events.loading ? (
            <p className="text-sm text-muted-foreground">{t("Loading")}</p>
          ) : !agenda.length ? (
            <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
              {t("No calendar events")}
            </p>
          ) : (
            agenda.map((e) => {
              const Icon = eventIcons[e.event_type];
              return (
                <button
                  key={eventKey(e)}
                  type="button"
                  onClick={() => setDetail(e)}
                  className="flex w-full items-center gap-3 rounded-lg border border-border p-3 text-left hover:bg-muted/40"
                >
                  <span
                    className={
                      "rounded-lg p-2 " +
                      (overdue(e, today)
                        ? "bg-destructive/10 text-destructive"
                        : "bg-primary/10 text-primary")
                    }
                  >
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{eventName(e)}</span>
                    <span className="block text-xs text-muted-foreground">
                      {formatDate(e.event_date, locale, { dateStyle: "medium" })} ·{" "}
                      {t(eventLabels[e.event_type])}
                      {e.direction
                        ? " · " + t(directions.find(([k]) => k === e.direction)?.[1] || "")
                        : ""}
                    </span>
                  </span>
                  <span className="text-right text-sm">
                    {amountText(e)}
                    {overdue(e, today) && (
                      <span className="block text-xs text-destructive">{t("Overdue")}</span>
                    )}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </Panel>
      {creating && obligationId && !prefill.data && (
        <Panel>
          <ErrorNotice error={prefill.error} retry={prefill.refresh} />
          {prefill.loading && <p>{t("Loading")}</p>}
          <Button
            variant="outline"
            onClick={() => {
              setCreating(false);
              router.replace("/calendar");
            }}
          >
            {t("Cancel")}
          </Button>
        </Panel>
      )}
      {creating && (!obligationId || prefill.data) && (
        <Dialog
          wide
          title={t("Add notification")}
          closeLabel={t("Close")}
          onClose={() => {
            setCreating(false);
            if (obligationId) router.replace("/calendar");
          }}
        >
          <CalendarNoticeForm
            date={selected}
            prefill={prefill.data}
            onCancel={() => {
              setCreating(false);
              if (obligationId) router.replace("/calendar");
            }}
            onSaved={(date) => {
              setCreating(false);
              if (obligationId) router.replace("/calendar");
              selectDay(date);
              events.refresh();
              attention.refresh();
            }}
          />
        </Dialog>
      )}
      {detail && (
        <CalendarDetail
          event={detail}
          onClose={() => {
            setDetail(undefined);
            if (noticeId) router.replace("/calendar");
          }}
          onChanged={() => {
            setDetail(undefined);
            if (noticeId) router.replace("/calendar");
            events.refresh();
            attention.refresh();
          }}
        />
      )}
    </div>
  );
}

function CalendarNoticeForm({
  initial,
  prefill,
  date,
  onCancel,
  onSaved,
}: {
  initial?: Row;
  prefill?: Row;
  date: string;
  onCancel: () => void;
  onSaved: (date: string) => void;
}) {
  const { t, session } = useLocale();
  const [person, setPerson] = useState(String(initial?.person_id || prefill?.person_id || ""));
  const [ceremony, setCeremony] = useState(String(initial?.ceremony_id || ""));
  const [obligation, setObligation] = useState(String(initial?.obligation_id || prefill?.id || ""));
  const [direction, setDirection] = useState(
    String(
      initial?.direction ||
        (prefill ? (prefill.kind === "RECEIVABLE" ? "THEY_REPAY" : "WE_REPAY") : "INFORMATION"),
    ),
  );
  const [notified, setNotified] = useState(String(initial?.notified_on || businessDate()));
  const [wedding, setWedding] = useState(
    String(initial?.effective_wedding_date || initial?.wedding_date || date),
  );
  const [due, setDue] = useState(String(initial?.due_date || ""));
  const [amount, setAmount] = useState(String(initial?.planned_amount || ""));
  const [currency, setCurrency] = useState(String(initial?.currency || "USD"));
  const [status, setStatus] = useState(String(initial?.status || "OPEN"));
  const [announcedBy, setAnnouncedBy] = useState(String(initial?.announced_by || ""));
  const [note, setNote] = useState(String(initial?.note || ""));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const linkedCeremony = useResource<Row>(ceremony ? "/ceremonies/" + ceremony : null);
  const canLink = session?.permissions.includes("LEDGER_READ");
  const options = useResource<Page>(
    canLink && person && direction !== "INFORMATION"
      ? "/obligations?size=100&personId=" +
          person +
          "&kind=" +
          (direction === "THEY_REPAY" ? "RECEIVABLE" : "PAYABLE")
      : null,
  );
  const current = useResource<Row>(canLink && obligation ? "/obligations/" + obligation : null);
  const items = [...(options.data?.items || [])];
  if (current.data && !items.some((o) => o.id === current.data?.id)) items.unshift(current.data);
  const weddingDate = String(linkedCeremony.data?.ceremony_date || wedding);
  async function save() {
    setBusy(true);
    setError(null);
    try {
      await send(
        "/calendar/notices" + (initial ? "/" + initial.id : ""),
        {
          personId: person,
          ceremonyId: ceremony || null,
          obligationId: obligation || null,
          direction,
          notifiedOn: notified,
          weddingDate,
          dueDate: direction === "INFORMATION" ? null : due,
          amount: direction === "INFORMATION" || obligation ? null : amount || null,
          currency: direction === "INFORMATION" || obligation || !amount ? null : currency,
          status,
          announcedBy,
          note,
          version: initial?.version,
        },
        initial ? "PATCH" : "POST",
      );
      toast.success(t("Saved"));
      onSaved(weddingDate);
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError(0, "REQUEST_FAILED"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <DirectorySelect
        entity="people"
        value={person}
        required
        onChange={(v) => {
          setPerson(v);
          setObligation("");
        }}
      />
      <Input
        label={t("Person who delivered invitation")}
        value={announcedBy}
        maxLength={120}
        onChange={(e) => setAnnouncedBy(e.target.value)}
      />
      <SelectField
        label={t("Notification type")}
        value={direction}
        options={directions}
        onChange={(v) => {
          setDirection(v);
          setObligation("");
          setAmount("");
          if (v !== "INFORMATION" && !due) setDue(weddingDate);
        }}
      />
      <p className="rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">
        {t(
          "Calendar reminders do not change contribution balances. Record a return when money is received or paid.",
        )}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label={t("Date notified")}
          type="date"
          required
          max={businessDate()}
          value={notified}
          onChange={(e) => setNotified(e.target.value)}
        />
        <Input
          label={t("Wedding date")}
          type="date"
          required
          readOnly={!!ceremony}
          value={weddingDate}
          onChange={(e) => setWedding(e.target.value)}
        />
      </div>
      {!!session?.permissions.includes("CEREMONY_READ") && (
        <DirectorySelect
          entity="ceremonies"
          value={ceremony}
          onChange={(v) => {
            setWedding(weddingDate);
            setCeremony(v);
          }}
        />
      )}
      {ceremony && <ErrorNotice error={linkedCeremony.error} retry={linkedCeremony.refresh} />}
      {direction !== "INFORMATION" && (
        <>
          <Input
            label={t("Repayment date")}
            type="date"
            required
            value={due}
            onChange={(e) => setDue(e.target.value)}
          />
          {canLink && person && (
            <>
              <SelectField
                label={t("Linked contribution")}
                value={obligation}
                onChange={setObligation}
                options={[
                  ["", "None"],
                  ...items.map(
                    (o) =>
                      [
                        String(o.id),
                        String(o.reference) + " · " + o.remaining + " " + o.currency,
                      ] as [string, string],
                  ),
                ]}
              />
              <ErrorNotice error={options.error} retry={options.refresh} />
              {obligation && <ErrorNotice error={current.error} retry={current.refresh} />}
            </>
          )}
          {!obligation && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={t("Expected amount")}
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              <SelectField
                label={t("Currency")}
                value={currency}
                onChange={setCurrency}
                options={[
                  ["USD", "USD"],
                  ["KHR", "KHR"],
                ]}
              />
            </div>
          )}
          {obligation && current.data && (
            <p className="text-sm text-muted-foreground">
              {t("Current outstanding")} · {String(current.data.remaining)}{" "}
              {String(current.data.currency)}
            </p>
          )}
        </>
      )}
      {initial && (
        <SelectField label={t("Status")} value={status} onChange={setStatus} options={statuses} />
      )}
      <Input
        label={t("Note")}
        maxLength={500}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <ErrorNotice error={error} />
      <FormActions busy={busy || (!!ceremony && !linkedCeremony.data)} onCancel={onCancel} />
    </form>
  );
}

function CalendarDetail({
  event,
  onClose,
  onChanged,
}: {
  event: CalendarEvent;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { t, locale, session } = useLocale();
  const [mode, setMode] = useState<"detail" | "edit" | "return">("detail");
  const notice = useResource<Row>(event.id ? "/calendar/notices/" + event.id : null);
  const row = notice.data;
  const obligation = useResource<Row>(
    row?.obligation_id && session?.permissions.includes("LEDGER_READ")
      ? "/obligations/" + row.obligation_id
      : null,
  );
  if (mode === "edit" && row)
    return (
      <Dialog
        wide
        title={t("Edit notification")}
        closeLabel={t("Close")}
        onClose={() => setMode("detail")}
      >
        <CalendarNoticeForm
          initial={row}
          date={event.event_date}
          onCancel={() => setMode("detail")}
          onSaved={onChanged}
        />
      </Dialog>
    );
  if (mode === "return" && obligation.data)
    return (
      <Dialog
        wide
        title={t("Record Return")}
        closeLabel={t("Close")}
        onClose={() => setMode("detail")}
      >
        <GiftForm
          obligation={obligation.data}
          onCancel={() => setMode("detail")}
          onSaved={onChanged}
        />
      </Dialog>
    );
  return (
    <Dialog wide title={t(eventLabels[event.event_type])} closeLabel={t("Close")} onClose={onClose}>
      {event.id && <ErrorNotice error={notice.error} retry={notice.refresh} />}
      {!event.id ? (
        <div className="space-y-3">
          <p className="font-medium">{String(event.ceremony_title)}</p>
          <p className="text-sm text-muted-foreground">
            {formatDate(event.event_date, locale, { dateStyle: "full" })}
          </p>
          <Link
            className="text-primary"
            href={"/ceremonies/" + event.ceremony_id}
            onClick={onClose}
          >
            {t("View ceremony")}
          </Link>
        </div>
      ) : !row ? (
        <p>{t("Loading")}</p>
      ) : (
        <div className="space-y-4">
          <h3 className="font-semibold">{String(row.person_name)}</h3>
          <dl className="grid gap-3 sm:grid-cols-2">
            {[
              ["Notification type", t(directions.find(([k]) => k === row.direction)?.[1] || "")],
              ["Date notified", row.notified_on],
              ["Person who delivered invitation", row.announced_by],
              ["Wedding date", row.effective_wedding_date],
              ["Repayment date", row.due_date],
              ["Expected amount", amountText(row)],
              ["Status", t(statuses.find(([k]) => k === row.status)?.[1] || "")],
              ["Note", row.note],
            ]
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div key={String(label)} className="rounded-lg bg-muted/40 p-3">
                  <dt className="text-xs text-muted-foreground">{t(String(label))}</dt>
                  <dd className="mt-1 text-sm font-medium">{String(value)}</dd>
                </div>
              ))}
          </dl>
          <div className="flex flex-wrap justify-end gap-2">
            {row.obligation_id && session?.permissions.includes("LEDGER_READ") && (
              <Link
                className="rounded-lg border border-border px-3 py-2 text-sm"
                href={"/obligations/" + row.obligation_id}
                onClick={onClose}
              >
                {t("View contribution")}
              </Link>
            )}
            {obligation.data &&
              ["OPEN", "PARTIAL"].includes(String(obligation.data.state)) &&
              session?.permissions.includes("LEDGER_WRITE") && (
                <Button variant="outline" onClick={() => setMode("return")}>
                  {t("Record Return")}
                </Button>
              )}
            {session?.permissions.includes("CALENDAR_WRITE") &&
              session.permissions.includes("CONTACT_READ") &&
              (!row.obligation_id || session.permissions.includes("LEDGER_READ")) &&
              (!row.ceremony_id || session.permissions.includes("CEREMONY_READ")) && (
                <Button onClick={() => setMode("edit")}>
                  <Pencil className="size-4" />
                  {t("Edit")}
                </Button>
              )}
          </div>
        </div>
      )}
    </Dialog>
  );
}
