"use client";
import { useId, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { useLocale } from "./locale";
import { useResource } from "./use-resource";
import { ErrorNotice, Confirm } from "./shared";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { send, ApiError, businessDate, type Row, type Page } from "@/lib/cham/api";
import type { Role } from "./roles-view";
import { FormActions } from "./form-actions";

type Props = {
  entity: string;
  initial?: Row;
  onSaved?: (row?: Row) => void;
  onCancel?: () => void;
};
const personFields = [
  ["fullName", "Full name", true],
  ["alternateName", "Alternate name"],
  ["village", "Village", true],
  ["phone", "Phone"],
  ["commune", "Commune"],
  ["district", "District"],
  ["province", "Province"],
  ["relationship", "Relationship"],
  ["note", "Note"],
] as const;
const ceremonyFields = [
  ["title", "Title", true],
  ["hostName", "Host"],
  ["ceremonyDate", "Date", true],
  ["location", "Location"],
  ["note", "Note"],
] as const;
const snake = (s: string) => s.replace(/[A-Z]/g, (c) => "_" + c.toLowerCase());
export function SelectField({
  label,
  value,
  onChange,
  options,
  required = false,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
  required?: boolean;
  disabled?: boolean;
}) {
  const { t } = useLocale();
  const id = useId();
  return (
    <Select
      id={id}
      label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      required={required}
      disabled={disabled}
    >
      {options.map(([k, v]) => (
        <option key={k} value={k}>
          {t(v)}
        </option>
      ))}
    </Select>
  );
}
export function DirectorySelect({
  entity,
  value,
  onChange,
  required = false,
  lookup = false,
}: {
  entity: "people" | "ceremonies";
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  lookup?: boolean;
}) {
  const { t } = useLocale();
  const [q, setQ] = useState("");
  const base = (lookup ? "/lookup/" : "/") + entity;
  const rows = useResource<Page>(base + "?size=100&q=" + encodeURIComponent(q));
  const current = useResource<Row>(value ? base + "/" + value : null);
  const items = [...(rows.data?.items || [])];
  if (current.data && !items.some((r) => r.id === current.data?.id)) items.unshift(current.data);
  return (
    <div className="space-y-2">
      <Input
        label={t("Search") + " · " + t(entity === "people" ? "Person" : "Ceremony")}
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <SelectField
        label={t(entity === "people" ? "Person" : "Ceremony")}
        value={value}
        onChange={onChange}
        required={required}
        options={[
          ["", required ? "Select" : "None"],
          ...items.map(
            (r) =>
              [
                String(r.id),
                entity === "people" ? String(r.full_name) + " · " + r.village : String(r.title),
              ] as [string, string],
          ),
        ]}
      />
      <ErrorNotice error={rows.error} retry={rows.refresh} />
      {value && <ErrorNotice error={current.error} retry={current.refresh} />}
    </div>
  );
}
export function EntityForm({ entity, initial, onSaved, onCancel }: Props) {
  const { t, session } = useLocale();
  const router = useRouter();
  const fields =
    entity === "people"
      ? personFields
      : entity === "ceremonies"
        ? ceremonyFields
        : ([
            ["name", "Name", true],
            ["email", "Email", true],
          ] as const);
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries([
      ...fields.map(([k]) => [
        k,
        String(initial?.[k] ?? initial?.[snake(k)] ?? (k === "ceremonyDate" ? businessDate() : "")),
      ]),
      ["type", String(initial?.type ?? "MY_WEDDING")],
      ["role", String(initial?.role ?? "USER")],
      ["active", String(initial?.active ?? true)],
      ["reason", ""],
      ["locale", String(initial?.locale ?? "km")],
    ]),
  );
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [password, setPassword] = useState("");
  const [secret, setSecret] = useState("");
  const matches = useResource<Page>(
    entity === "people" && confirm
      ? "/people?size=100&q=" + encodeURIComponent(values.fullName || "")
      : null,
  );
  const roles = useResource<Role[]>(entity === "users" ? "/role-options" : null);
  function change(k: string, v: string) {
    setValues((old) => ({ ...old, [k]: v }));
  }
  async function save(duplicate = false, authorized = false) {
    setBusy(true);
    setError(null);
    try {
      if (entity === "users" && (initial || values.role !== "USER") && !authorized) {
        setConfirm(true);
        return;
      }
      const payload =
        entity === "people"
          ? {
              ...Object.fromEntries(personFields.map(([k]) => [k, values[k]])),
              version: initial?.version,
              confirmDuplicate: duplicate,
            }
          : entity === "ceremonies"
            ? {
                ...Object.fromEntries(ceremonyFields.map(([k]) => [k, values[k]])),
                type: values.type,
                version: initial?.version,
              }
            : {
                name: values.name,
                email: values.email,
                role: values.role,
                active: values.active === "true",
                locale: values.locale,
                reason: values.reason,
                version: initial?.version,
              };
      const result = await send<Row | { temporaryPassword: string }>(
        "/" + entity + (initial ? "/" + initial.id : ""),
        payload,
        initial ? "PATCH" : "POST",
      );
      setConfirm(false);
      toast.success(t("Saved"));
      if ("temporaryPassword" in result) {
        setSecret(String(result.temporaryPassword));
        return;
      }
      if (onSaved) onSaved(result as Row);
      else {
        router.push("/" + entity + "/" + result.id);
        router.refresh();
      }
    } catch (e) {
      const a = e instanceof ApiError ? e : new ApiError(0, "REQUEST_FAILED");
      setError(a);
      if (a.code === "DUPLICATE_PERSON") setConfirm(true);
    } finally {
      setBusy(false);
    }
  }
  async function authenticate() {
    setBusy(true);
    try {
      await send("/auth/reauthenticate", { password });
      setPassword("");
      setConfirm(false);
      setError(null);
      await save(false, true);
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError(0, "REQUEST_FAILED"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map(([k, label, required]) => (
            <Input
              key={k}
              label={t(label)}
              required={required}
              type={
                k === "ceremonyDate"
                  ? "date"
                  : k === "email"
                    ? "email"
                    : k === "phone"
                      ? "tel"
                      : "text"
              }
              value={values[k] || ""}
              onChange={(e) => change(k, e.target.value)}
              maxLength={k === "note" ? 500 : 254}
            />
          ))}
          {entity === "ceremonies" && (
            <SelectField
              label={t("Type")}
              value={values.type}
              onChange={(v) => change("type", v)}
              options={[
                ["MY_WEDDING", "My wedding"],
                ["OTHER_WEDDING", "Other wedding"],
                ["OTHER", "Other"],
              ]}
            />
          )}
          {entity === "users" && (
            <>
              <SelectField
                label={t("Role")}
                value={values.role}
                disabled={!!initial && !session?.permissions.includes("ROLE_ASSIGN")}
                onChange={(v) => change("role", v)}
                options={(roles.data || [])
                  .filter(
                    (r) =>
                      session?.permissions.includes("ROLE_ASSIGN") ||
                      r.role === values.role ||
                      r.role === "USER",
                  )
                  .map((r) => [r.role, r.name])}
              />
              <ErrorNotice error={roles.error} retry={roles.refresh} />
              <SelectField
                label={t("Language")}
                value={values.locale}
                onChange={(v) => change("locale", v)}
                options={[
                  ["km", "Khmer"],
                  ["en", "English"],
                ]}
              />
              {initial && (
                <>
                  <SelectField
                    label={t("Status")}
                    value={values.active}
                    disabled={!session?.permissions.includes("USER_DISABLE")}
                    onChange={(v) => change("active", v)}
                    options={[
                      ["true", "Active"],
                      ["false", "Disabled"],
                    ]}
                  />
                  <Input
                    label={t("Reason")}
                    required
                    maxLength={500}
                    value={values.reason}
                    onChange={(e) => change("reason", e.target.value)}
                  />
                </>
              )}
            </>
          )}
        </div>
        <ErrorNotice error={error} />
        <FormActions busy={busy} onCancel={onCancel} />
      </form>
      {confirm && (
        <Dialog
          title={t(entity === "users" ? "Reauthenticate" : "Confirm duplicate")}
          onClose={() => setConfirm(false)}
        >
          {entity === "users" ? (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void authenticate();
              }}
            >
              <Input
                label={t("Password")}
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <ErrorNotice error={error} />
              <Button isLoading={busy}>{t("Confirm")}</Button>
            </form>
          ) : (
            <>
              <p>
                {t(
                  initial
                    ? "A matching person exists. Confirm to save this change."
                    : "A matching person exists. Confirm to create another.",
                )}
              </p>
              {matches.data?.items
                .filter(
                  (r) =>
                    r.id !== initial?.id &&
                    String(r.full_name).trim().toLowerCase() ===
                      values.fullName.trim().toLowerCase() &&
                    String(r.village).trim().toLowerCase() === values.village.trim().toLowerCase(),
                )
                .map((r) => (
                  <Button
                    key={String(r.id)}
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setConfirm(false);
                      if (initial) {
                        onCancel?.();
                        router.push("/people/" + r.id);
                      } else if (onSaved) onSaved(r);
                      else router.push("/people/" + r.id);
                    }}
                  >
                    {String(r.full_name)} · {String(r.village)}
                  </Button>
                ))}
              <Button isLoading={busy} onClick={() => void save(true)}>
                {t("Confirm duplicate")}
              </Button>
            </>
          )}
        </Dialog>
      )}
      {secret && (
        <Dialog
          title={t("Temporary password")}
          onClose={() => {
            setSecret("");
            if (onSaved) onSaved();
            else router.push("/users");
          }}
        >
          <p className="break-all font-mono">{secret}</p>
          <Button
            onClick={() => {
              setSecret("");
              if (onSaved) onSaved();
              else router.push("/users");
            }}
          >
            {t("Confirm")}
          </Button>
        </Dialog>
      )}
    </>
  );
}
export function GiftForm({
  obligation,
  original,
  onSaved,
  onCancel,
  initialDirection = "GIVEN",
}: {
  obligation?: Row;
  original?: Row;
  onSaved?: (row: Row, keepOpen?: boolean) => void;
  onCancel?: () => void;
  initialDirection?: "GIVEN" | "RECEIVED";
}) {
  const { t, session } = useLocale();
  const router = useRouter();
  const params = useSearchParams();
  const [direction, setDirection] = useState(
    String(
      obligation
        ? obligation.kind === "PAYABLE"
          ? "RETURN_GIVEN"
          : "RETURN_RECEIVED"
        : original?.direction || initialDirection,
    ),
  );
  const [currency, setCurrency] = useState(
    String(original?.currency || obligation?.currency || session?.currency || "USD"),
  );
  const [personId, setPersonId] = useState(
    String(original?.person_id || obligation?.person_id || params.get("personId") || ""),
  );
  const [obligationId, setObligationId] = useState(String(obligation?.id || ""));
  const [date, setDate] = useState(String(original?.gift_date || businessDate()));
  const [amount, setAmount] = useState(String(original?.amount || ""));
  const [expect, setExpect] = useState(Boolean(original?.expect_return ?? true));
  const [ceremony, setCeremony] = useState(String(original?.ceremony_id || ""));
  const [method, setMethod] = useState(String(original?.payment_method || ""));
  const [note, setNote] = useState(String(original?.note || ""));
  const [paperReference, setPaperReference] = useState(String(original?.paper_reference || ""));
  const [reason, setReason] = useState("");
  const [q, setQ] = useState("");
  const [obligationQuery, setObligationQuery] = useState("");
  const [inline, setInline] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [confirm, setConfirm] = useState("");
  const [confirmed, setConfirmed] = useState<{ duplicate?: boolean; date?: boolean }>({});
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState(() => crypto.randomUUID());
  const people = useResource<Page>("/lookup/people?size=100&q=" + encodeURIComponent(q));
  const selectedPerson = useResource<Row>(personId ? "/lookup/people/" + personId : null);
  const obligations = useResource<Page>(
    direction.startsWith("RETURN") && !obligation
      ? "/obligations?size=100&kind=" +
          (direction === "RETURN_GIVEN" ? "PAYABLE" : "RECEIVABLE") +
          "&q=" +
          encodeURIComponent(obligationQuery)
      : null,
  );
  const selectedObligation = useResource<Row>(
    !obligation && direction.startsWith("RETURN") && obligationId
      ? "/obligations/" + obligationId
      : null,
  );
  const obligationItems = [...(obligations.data?.items || [])];
  if (selectedObligation.data && !obligationItems.some((o) => o.id === selectedObligation.data?.id))
    obligationItems.unshift(selectedObligation.data);
  const selected = obligation || selectedObligation.data;
  async function save(another = false, flags: { duplicate?: boolean; date?: boolean } = {}) {
    setBusy(true);
    setError(null);
    try {
      let result: Row;
      if (direction.startsWith("RETURN")) {
        if (!selected) throw new ApiError(400, "SELECT_OBLIGATION");
        const replacement = {
          giftDate: date,
          amount,
          ceremonyId: ceremony || null,
          paymentMethod: method || null,
          note,
          paperReference: paperReference.trim() || null,
          version: selected.version,
          confirmDateMismatch: !!flags.date,
        };
        result = original
          ? await send<Row>(
              "/gifts/" + original.id + "/correct-return",
              { reason, replacement },
              "POST",
              key,
            )
          : await send<Row>("/obligations/" + selected.id + "/returns", replacement, "POST", key);
      } else {
        const replacement = {
          personId,
          ceremonyId: ceremony || null,
          giftDate: date,
          direction,
          amount,
          currency,
          expectReturn: expect,
          paymentMethod: method || null,
          note,
          paperReference: paperReference.trim() || null,
          confirmDuplicate: !!flags.duplicate,
          confirmDateMismatch: !!flags.date,
        };
        result = original
          ? await send<Row>(
              "/gifts/" + original.id + "/correct",
              { reason, replacement },
              "POST",
              key,
            )
          : await send<Row>("/gifts", replacement, "POST", key);
      }
      setConfirm("");
      toast.success(
        t("Saved") +
          (result.afterRemaining
            ? " · " + t("Current outstanding") + ": " + result.afterRemaining + " " + currency
            : ""),
      );
      setKey(crypto.randomUUID());
      if (another) {
        onSaved?.(result, true);
        setAmount("");
        setNote("");
        setPaperReference("");
        setPersonId("");
        setObligationId("");
      } else if (onSaved) onSaved(result);
      else {
        router.push("/gifts/" + result.id);
        router.refresh();
      }
    } catch (e) {
      const a = e instanceof ApiError ? e : new ApiError(0, "REQUEST_FAILED");
      setError(a);
      if (["DUPLICATE_GIFT", "CEREMONY_DATE_MISMATCH"].includes(a.code)) setConfirm(a.code);
    } finally {
      setBusy(false);
    }
  }
  const [another, setAnother] = useState(false);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const button = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const add = button?.value === "another";
    setAnother(add);
    setConfirmed({});
    void save(add);
  }
  return (
    <>
      <form onSubmit={submit} className="space-y-4">
        {!obligation && (
          <SelectField
            label={t("Direction")}
            value={direction}
            onChange={(v) => {
              setDirection(v);
              setObligationId("");
              setKey(crypto.randomUUID());
            }}
            options={[
              ["GIVEN", "I gave"],
              ["RECEIVED", "I received"],
              ...(!original
                ? ([
                    ["RETURN_GIVEN", "I am returning"],
                    ["RETURN_RECEIVED", "I received a return"],
                  ] as [string, string][])
                : []),
            ]}
          />
        )}
        {direction.startsWith("RETURN") ? (
          !obligation ? (
            <div className="space-y-2">
              <Input
                label={t("Search")}
                value={obligationQuery}
                onChange={(e) => setObligationQuery(e.target.value)}
              />
              <SelectField
                label={t("Open obligations")}
                required
                value={obligationId}
                onChange={setObligationId}
                options={[
                  ["", "Select"],
                  ...obligationItems.map(
                    (o) =>
                      [
                        String(o.id),
                        String(o.person_name) + " · " + o.remaining + " " + o.currency,
                      ] as [string, string],
                  ),
                ]}
              />
              <ErrorNotice error={obligations.error} retry={obligations.refresh} />
              {obligationId && (
                <ErrorNotice error={selectedObligation.error} retry={selectedObligation.refresh} />
              )}
            </div>
          ) : (
            <p className="text-sm">
              {String(obligation.person_name)} · {String(obligation.remaining)}{" "}
              {String(obligation.currency)}
            </p>
          )
        ) : (
          <>
            <Input
              label={t("Search") + " · " + t("Person")}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <SelectField
              label={t("Person")}
              required
              value={personId}
              onChange={setPersonId}
              options={[
                ["", "Select"],
                ...(selectedPerson.data &&
                !people.data?.items.some((p) => p.id === selectedPerson.data?.id)
                  ? [
                      [
                        String(selectedPerson.data.id),
                        String(selectedPerson.data.full_name) + " · " + selectedPerson.data.village,
                      ] as [string, string],
                    ]
                  : []),
                ...(people.data?.items || []).map(
                  (p) =>
                    [String(p.id), String(p.full_name) + " · " + p.village] as [string, string],
                ),
              ]}
            />
            <ErrorNotice error={people.error} retry={people.refresh} />
            {personId && (
              <ErrorNotice error={selectedPerson.error} retry={selectedPerson.refresh} />
            )}
            {session?.permissions.includes("CONTACT_WRITE") && (
              <Button type="button" variant="outline" onClick={() => setInline(true)}>
                {t("Add Person")}
              </Button>
            )}
          </>
        )}
        {original && (
          <>
            <div className="rounded-lg bg-muted p-3 text-sm">
              {t("Original gift")} · {String(original.amount)} {String(original.currency)} ·{" "}
              {String(original.gift_date)}
              <p>
                {t("Replacement")} · {amount || "—"} {currency} · {date}
              </p>
            </div>
            <Input
              label={t("Reason")}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label={t("Date")}
            type="date"
            required
            max={businessDate()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <Input
            label={t("Amount")}
            required
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          {!direction.startsWith("RETURN") && (
            <SelectField
              label={t("Currency")}
              value={currency}
              onChange={setCurrency}
              options={[
                ["USD", "USD"],
                ["KHR", "KHR"],
              ]}
            />
          )}
          <DirectorySelect entity="ceremonies" value={ceremony} onChange={setCeremony} lookup />
          <SelectField
            label={t("Payment method")}
            value={method}
            onChange={setMethod}
            options={[
              ["", "None"],
              ["CASH", "Cash"],
              ["BANK_TRANSFER", "Bank transfer"],
              ["OTHER", "Other"],
            ]}
          />
        </div>
        {!direction.startsWith("RETURN") && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={expect} onChange={(e) => setExpect(e.target.checked)} />
            {t("Expect a return gift?")}
          </label>
        )}
        <Input
          label={t("Paper record reference")}
          placeholder={t("Book, page and line (optional)")}
          value={paperReference}
          maxLength={120}
          onChange={(e) => setPaperReference(e.target.value)}
        />
        <Input
          label={t("Note")}
          value={note}
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
        />
        <ErrorNotice error={error} />
        <FormActions busy={busy} onCancel={onCancel}>
          {!obligation && !original && (
            <Button type="submit" value="another" variant="outline" isLoading={busy}>
              {t("Save & Add Another")}
            </Button>
          )}
        </FormActions>
      </form>
      {inline && (
        <Dialog
          wide
          title={t("Add Person")}
          closeLabel={t("Close")}
          onClose={() => setInline(false)}
        >
          <EntityForm
            entity="people"
            onCancel={() => setInline(false)}
            onSaved={(person) => {
              setInline(false);
              if (person) {
                setPersonId(String(person.id));
                setQ(String(person.full_name));
              }
              people.refresh();
            }}
          />
        </Dialog>
      )}
      {confirm && (
        <Confirm
          title={t(confirm === "DUPLICATE_GIFT" ? "Confirm duplicate" : "Confirm date mismatch")}
          busy={busy}
          onClose={() => {
            setConfirm("");
            setConfirmed({});
          }}
          onConfirm={() => {
            const flags = {
              duplicate: confirmed.duplicate || confirm === "DUPLICATE_GIFT",
              date: confirmed.date || confirm === "CEREMONY_DATE_MISMATCH",
            };
            setConfirmed(flags);
            void save(another, flags);
          }}
        >
          <p>{t("Confirm action")}</p>
        </Confirm>
      )}
    </>
  );
}
