"use client";
import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useLocale } from "./locale";
import { useResource } from "./use-resource";
import { Panel, ErrorNotice, display, fieldNames, statusLabel, Confirm } from "./shared";
import { send, ApiError, businessDate, type Page, type Row } from "@/lib/cham/api";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog } from "@/components/ui/dialog";
import { toast } from "sonner";
import { EntityForm, GiftForm } from "./forms";
import { ReportsView, SettingsView, RolesView } from "./special";
import { Reauthenticate, LedgerHistory, StatementExtras, NoteEditor } from "./detail-extras";
const titles: Record<string, string> = {
  "/gifts": "All Gift Records",
  "/gifts/given": "Contributions Given",
  "/gifts/received": "Contributions Received",
  "/obligations/payable": "Payable Contributions",
  "/obligations/receivable": "Receivable Contributions",
  "/obligations/settled": "Settled Contributions",
  "/people": "People",
  "/ceremonies": "Ceremonies",
  "/users": "User Management",
  "/audit": "System Activity",
  "/my-activity": "My Activity",
};
const columns: Record<string, string[]> = {
  gifts: [
    "reference",
    "person_name",
    "village",
    "ceremony_title",
    "gift_date",
    "direction",
    "purpose",
    "amount",
    "currency",
    "linked_state",
  ],
  obligations: [
    "person_name",
    "village",
    "reference",
    "gift_date",
    "expected",
    "returned",
    "waived",
    "remaining",
    "currency",
    "state",
  ],
  people: ["full_name", "village", "phone", "relationship"],
  ceremonies: ["title", "type", "ceremony_date", "location"],
  users: ["name", "email", "role", "active", "mustChangePassword", "createdAt", "lastLoginAt"],
  audit: ["occurred_at", "action", "entity_type", "result"],
  "my-activity": ["occurred_at", "action", "entity_type", "result"],
};
export function Workspace() {
  const path = usePathname();
  const parts = path.split("/").filter(Boolean);
  const entity = parts[0];
  if (path === "/reports") return <ReportsView />;
  if (path === "/settings") return <SettingsView />;
  if (path === "/roles") return <RolesView />;
  if (parts[1] === "new") return <NewView entity={entity} />;
  if (parts[1] && !["given", "received", "payable", "receivable", "settled"].includes(parts[1]))
    return <DetailView entity={entity} id={parts[1]} />;
  return <ListView entity={entity} path={path} />;
}
function NewView({ entity }: { entity: string }) {
  const { t } = useLocale();
  const title =
    entity === "gifts"
      ? "Add Gift"
      : entity === "people"
        ? "Add Person"
        : entity === "ceremonies"
          ? "Add Ceremony"
          : "Add User";
  return (
    <div className="space-y-6">
      <PageHeader title={t(title)} />
      <Panel>{entity === "gifts" ? <GiftForm /> : <EntityForm entity={entity} />}</Panel>
    </div>
  );
}
function ListView({ entity, path }: { entity: string; path: string }) {
  const { t } = useLocale();
  const router = useRouter();
  const params = useSearchParams();
  const query = new URLSearchParams(params.toString());
  query.set("size", "20");
  query.set("page", params.get("page") || "0");
  if (path === "/gifts/given") query.set("direction", "GIVEN");
  if (path === "/gifts/received") query.set("direction", "RECEIVED");
  if (path === "/obligations/payable") query.set("kind", "PAYABLE");
  if (path === "/obligations/receivable") query.set("kind", "RECEIVABLE");
  if (path === "/obligations/settled") query.set("state", params.get("state") || "CLOSED");
  const page = Number(params.get("page") || 0);
  const { data, error, loading, refresh } = useResource<Page>(
    "/" + entity + "?" + query.toString(),
  );
  const [returnFor, setReturnFor] = useState<Row>();
  function filters(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const p = new URLSearchParams();
    for (const [k, v] of new FormData(e.currentTarget)) {
      if (typeof v === "string" && v) p.set(k, v);
    }
    for (const k of ["personId", "ceremonyId"]) if (params.get(k)) p.set(k, params.get(k)!);
    router.push(path + (p.size ? "?" + p : ""), { scroll: false });
  }
  function changePage(n: number) {
    const p = new URLSearchParams(params.toString());
    p.set("page", String(n));
    router.push(path + "?" + p, { scroll: false });
  }
  const add =
    entity === "gifts"
      ? "Add Gift"
      : entity === "people"
        ? "Add Person"
        : entity === "ceremonies"
          ? "Add Ceremony"
          : entity === "users"
            ? "Add User"
            : null;
  const title = t(titles[path] || titles["/" + entity] || entity);
  const select = (name: string, label: string, options: [string, string][]) => (
    <label className="text-sm">
      {t(label)}
      <select
        name={name}
        defaultValue={params.get(name) || ""}
        className="mt-1 block h-9 w-full rounded-lg border border-input bg-card px-3"
      >
        <option value="">{t("All")}</option>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {t(l)}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        actions={
          add && (
            <Link
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
              href={"/" + entity + "/new"}
            >
              {t(add)}
            </Link>
          )
        }
      />
      <Panel>
        <form
          key={params.toString()}
          onSubmit={filters}
          className="mb-4 flex flex-wrap items-end gap-3"
        >
          <div className="min-w-40 flex-1">
            <Input label={t("Search")} name="q" defaultValue={params.get("q") || ""} />
          </div>
          {["people", "ceremonies"].includes(entity) && (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="archived"
                value="true"
                defaultChecked={params.get("archived") === "true"}
              />
              {t("Archive")}
            </label>
          )}
          {entity === "ceremonies" && (
            <>
              {select("type", "Type", [
                ["MY_WEDDING", "My wedding"],
                ["OTHER_WEDDING", "Other wedding"],
                ["OTHER", "Other"],
              ])}
              {select("sort", "Sort", [
                ["date_desc", "Newest first"],
                ["date_asc", "Oldest first"],
                ["name", "Name"],
              ])}
            </>
          )}
          {entity === "users" && (
            <>
              {select("role", "Role", [
                ["USER", "User"],
                ["ADMIN", "Admin"],
              ])}
              {select("active", "Status", [
                ["true", "Active"],
                ["false", "Disabled"],
              ])}
              {select("sort", "Sort", [
                ["name", "Name"],
                ["email", "Email"],
                ["role", "Role"],
                ["created", "Created date"],
              ])}
            </>
          )}
          {["audit", "my-activity"].includes(entity) && (
            <>
              {select("type", "Type", [
                ["ACCOUNT", "Account"],
                ["PERSON", "Person"],
                ["CEREMONY", "Ceremony"],
                ["GIFT", "Gift"],
                ["OBLIGATION", "Contributions"],
                ["REPORT", "Reports"],
              ])}
              {select("result", "Result", [
                ["SUCCESS", "Success"],
                ["DENIED", "Denied"],
                ["FAILURE", "Failure"],
              ])}
            </>
          )}
          {["ceremonies", "audit", "my-activity"].includes(entity) && (
            <>
              <Input
                name="startDate"
                label={t("Start date")}
                type="date"
                defaultValue={params.get("startDate") || ""}
              />
              <Input
                name="endDate"
                label={t("End date")}
                type="date"
                defaultValue={params.get("endDate") || ""}
              />
            </>
          )}
          {["gifts", "obligations"].includes(entity) && (
            <>
              {select("currency", "Currency", [
                ["USD", "USD"],
                ["KHR", "KHR"],
              ])}
              <Input
                name="startDate"
                label={t("Start date")}
                type="date"
                defaultValue={params.get("startDate") || ""}
              />
              <Input
                name="endDate"
                label={t("End date")}
                type="date"
                defaultValue={params.get("endDate") || ""}
              />
              {select("sort", "Sort", [
                ["date_desc", "Newest first"],
                ["date_asc", "Oldest first"],
                ["name", "Name"],
                ["amount", "Amount"],
              ])}
            </>
          )}
          {entity === "gifts" && (
            <>
              {path === "/gifts" &&
                select("direction", "Direction", [
                  ["GIVEN", "Given"],
                  ["RECEIVED", "Received"],
                ])}
              {select("purpose", "Purpose", [
                ["ORIGINAL_GIFT", "Original gift"],
                ["RETURN_GIFT", "Return gift"],
              ])}
              {select("state", "Status", [
                ["OPEN", "OPEN"],
                ["PARTIAL", "PARTIAL"],
                ["SETTLED", "Settled"],
                ["WAIVED", "Waived"],
                ["CANCELLED", "Cancelled"],
                ["GIFT_ONLY", "Gift only"],
              ])}
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="includeReversed"
                  value="true"
                  defaultChecked={params.get("includeReversed") === "true"}
                />
                {t("Include reversed")}
              </label>
            </>
          )}
          {path === "/obligations/settled" &&
            select("state", "Status", [
              ["CLOSED", "All closed states"],
              ["SETTLED", "Settled"],
              ["WAIVED", "Waived"],
              ["CANCELLED", "Cancelled"],
            ])}
          <Button>{t("Apply filters")}</Button>
          <Button type="button" variant="outline" onClick={() => router.push(path)}>
            {t("Clear filters")}
          </Button>
        </form>
        {Array.from(params.entries()).filter(
          ([key, value]) =>
            value &&
            [
              "q",
              "type",
              "role",
              "active",
              "result",
              "startDate",
              "endDate",
              "currency",
              "sort",
              "direction",
              "purpose",
              "state",
              "includeReversed",
              "archived",
              "personId",
              "ceremonyId",
            ].includes(key),
        ).length > 0 && (
          <div className="mb-4 flex flex-wrap gap-2">
            {Array.from(params.entries())
              .filter(
                ([key, value]) =>
                  value &&
                  [
                    "q",
                    "type",
                    "role",
                    "active",
                    "result",
                    "startDate",
                    "endDate",
                    "currency",
                    "sort",
                    "direction",
                    "purpose",
                    "state",
                    "includeReversed",
                    "archived",
                    "personId",
                    "ceremonyId",
                  ].includes(key),
              )
              .map(([key, value]) => (
                <button
                  key={key}
                  type="button"
                  className="rounded-full border border-border bg-muted px-3 py-1 text-xs"
                  onClick={() => {
                    const next = new URLSearchParams(params.toString());
                    next.delete(key);
                    next.delete("page");
                    router.push(path + (next.size ? "?" + next : ""));
                  }}
                >
                  {t(
                    (
                      {
                        q: "Search",
                        type: "Type",
                        role: "Role",
                        active: "Status",
                        result: "Result",
                        startDate: "Start date",
                        endDate: "End date",
                        currency: "Currency",
                        sort: "Sort",
                        direction: "Direction",
                        purpose: "Purpose",
                        state: "Status",
                        includeReversed: "Include reversed",
                        archived: "Archive",
                        personId: "Person",
                        ceremonyId: "Ceremony",
                      } as Record<string, string>
                    )[key],
                  )}{" "}
                  · {t(statusLabel(value))} ×
                </button>
              ))}
          </div>
        )}
        <ErrorNotice error={error} retry={refresh} />
        {loading ? (
          <p>{t("Loading")}</p>
        ) : (
          !error &&
          (!data?.items.length ? (
            <p className="py-8 text-center text-muted-foreground">{t("No records")}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="data-table w-full text-left text-sm">
                <thead>
                  <tr>
                    {columns[entity]?.map((c) => (
                      <th key={c} className="whitespace-nowrap px-3 py-3 text-muted-foreground">
                        {t(fieldNames[c] || c)}
                      </th>
                    ))}
                    {!["audit", "my-activity"].includes(entity) && (
                      <th className="px-3">{t("View")}</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((row) => (
                    <tr key={String(row.id)} className="border-t border-border">
                      {columns[entity]?.map((c) => (
                        <td key={c} className="px-3 py-3">
                          {[
                            "direction",
                            "purpose",
                            "state",
                            "kind",
                            "linked_state",
                            "type",
                          ].includes(c)
                            ? t(statusLabel(row[c]))
                            : c === "active"
                              ? t(row[c] ? "Active" : "Disabled")
                              : c === "mustChangePassword"
                                ? t(row[c] ? "Yes" : "No")
                                : c === "ceremony_date" && entity === "ceremonies"
                                  ? display(row[c]) +
                                    " · " +
                                    t(String(row[c]) > businessDate() ? "Planned" : "Past")
                                  : display(row[c])}
                        </td>
                      ))}
                      {!["audit", "my-activity"].includes(entity) && (
                        <td className="px-3 py-3">
                          <div className="flex gap-3">
                            <Link
                              className="text-primary hover:underline"
                              href={"/" + entity + "/" + row.id}
                            >
                              {t("View")}
                            </Link>
                            {entity === "obligations" &&
                              ["OPEN", "PARTIAL"].includes(String(row.state)) && (
                                <button
                                  className="text-primary hover:underline"
                                  onClick={() => setReturnFor(row)}
                                >
                                  {t("Record Return")}
                                </button>
                              )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))
        )}
        {data && (
          <div className="mt-4 flex items-center justify-between">
            <Button variant="outline" disabled={page === 0} onClick={() => changePage(page - 1)}>
              {t("Previous")}
            </Button>
            <span className="text-sm">
              {page + 1} / {Math.max(1, data.totalPages)}
            </span>
            <Button
              variant="outline"
              disabled={page + 1 >= data.totalPages}
              onClick={() => changePage(page + 1)}
            >
              {t("Next")}
            </Button>
          </div>
        )}
      </Panel>
      {returnFor && (
        <Dialog title={t("Record Return")} onClose={() => setReturnFor(undefined)}>
          <GiftForm
            obligation={returnFor}
            onSaved={() => {
              setReturnFor(undefined);
              refresh();
            }}
          />
        </Dialog>
      )}
    </div>
  );
}
function DetailView({ entity, id }: { entity: string; id: string }) {
  const { t } = useLocale();
  const { data, error, loading, refresh } = useResource<Row>("/" + entity + "/" + id);
  const [mode, setMode] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<ApiError | null>(null);
  const [secret, setSecret] = useState("");
  const [reauth, setReauth] = useState(false);
  const context = useResource<{ obligation?: Row; history: Row[] }>(
    entity === "gifts" ? "/gifts/" + id + "/context" : null,
  );
  async function act(authorized = false) {
    if (mode === "reset" && !authorized) {
      setReauth(true);
      return;
    }
    if (!data) return;
    setBusy(true);
    setFailure(null);
    try {
      if (mode === "archive" || mode === "restore")
        await send("/" + entity + "/" + id + "/" + mode + "?version=" + data.version, {});
      else if (mode === "reverse") await send("/gifts/" + id + "/reverse", { reason });
      else if (mode === "waive")
        await send("/obligations/" + id + "/waive", { reason, version: data.version });
      else if (mode === "reset") {
        const r = await send<{ temporaryPassword: string }>("/users/" + id + "/reset-password", {
          reason,
        });
        setSecret(r.temporaryPassword);
      }
      toast.success(t("Saved"));
      setMode("");
      refresh();
    } catch (e) {
      setFailure(e instanceof ApiError ? e : new ApiError(0, "REQUEST_FAILED"));
    } finally {
      setBusy(false);
    }
  }
  const fields = data
    ? Object.entries(data).filter(
        ([k]) =>
          ![
            "owner_id",
            "id",
            "version",
            "person_id",
            "ceremony_id",
            "obligation_id",
            "original_id",
          ].includes(k),
      )
    : [];
  return (
    <div className="space-y-6">
      <PageHeader
        title={t(
          entity === "obligations" ? "Contribution details" : titles["/" + entity] || entity,
        )}
      />
      <ErrorNotice error={error} retry={refresh} />
      {loading ? (
        <p>{t("Loading")}</p>
      ) : (
        data && (
          <>
            <Panel>
              <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {fields.map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-xs text-muted-foreground">{t(fieldNames[k] || k)}</dt>
                    <dd className="break-words text-sm font-medium">{t(statusLabel(v))}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-5 flex flex-wrap gap-2">
                {["people", "ceremonies", "users"].includes(entity) && (
                  <Button onClick={() => setMode("edit")}>{t("Edit")}</Button>
                )}
                {["people", "ceremonies"].includes(entity) && (
                  <Button
                    variant="outline"
                    onClick={() => setMode(data.archived_at ? "restore" : "archive")}
                  >
                    {t(data.archived_at ? "Restore" : "Archive")}
                  </Button>
                )}
                {entity === "gifts" && !data.reversed && (
                  <NoteEditor gift={data} onSaved={refresh} />
                )}
                {entity === "gifts" &&
                  !data.reversed &&
                  (data.purpose === "ORIGINAL_GIFT" || !!context.data?.obligation) && (
                    <Button variant="outline" onClick={() => setMode("correct")}>
                      {t("Record correction")}
                    </Button>
                  )}
                {entity === "gifts" && !data.reversed && (
                  <Button variant="destructive" onClick={() => setMode("reverse")}>
                    {t("Reverse")}
                  </Button>
                )}
                {entity === "obligations" && ["OPEN", "PARTIAL"].includes(String(data.state)) && (
                  <>
                    <Button onClick={() => setMode("return")}>{t("Record Return")}</Button>
                    <Button variant="outline" onClick={() => setMode("waive")}>
                      {t("Waive")}
                    </Button>
                  </>
                )}
                {entity === "users" && (
                  <Button onClick={() => setMode("reset")}>{t("Reset password")}</Button>
                )}
              </div>
            </Panel>
            {["people", "ceremonies"].includes(entity) && (
              <StatementExtras entity={entity} id={id} />
            )}
            {entity === "obligations" && (
              <LedgerHistory key={String(data.version)} id={id} onChanged={refresh} />
            )}
            {entity === "gifts" && context.data?.obligation && (
              <>
                <p>
                  <Link
                    className="text-primary"
                    href={"/obligations/" + context.data.obligation.id}
                  >
                    {t("Current outstanding")} · {display(context.data.obligation.remaining)}{" "}
                    {display(context.data.obligation.currency)}
                  </Link>
                </p>
                <LedgerHistory
                  id={String(context.data.obligation.id)}
                  onChanged={context.refresh}
                />
              </>
            )}
            {mode === "correct" && (
              <Dialog wide title={t("Record correction")} onClose={() => setMode("")}>
                <GiftForm
                  original={data}
                  obligation={data.purpose === "RETURN_GIFT" ? context.data?.obligation : undefined}
                  onSaved={() => {
                    setMode("");
                    refresh();
                  }}
                />
              </Dialog>
            )}
            {reauth && (
              <Reauthenticate
                onClose={() => setReauth(false)}
                onSuccess={() => {
                  setReauth(false);
                  void act(true);
                }}
              />
            )}
            {mode === "edit" && (
              <Dialog title={t("Edit")} onClose={() => setMode("")}>
                <EntityForm
                  entity={entity}
                  initial={data}
                  onSaved={() => {
                    setMode("");
                    refresh();
                  }}
                />
              </Dialog>
            )}
            {mode === "return" && (
              <Dialog title={t("Record Return")} onClose={() => setMode("")}>
                <GiftForm
                  obligation={data}
                  onSaved={() => {
                    setMode("");
                    refresh();
                  }}
                />
              </Dialog>
            )}
            {["archive", "restore", "reverse", "waive", "reset"].includes(mode) && (
              <Confirm
                title={t("Confirm action")}
                busy={busy}
                onClose={() => setMode("")}
                onConfirm={() => void act()}
              >
                <p>
                  {t(
                    mode === "reverse"
                      ? "Reverse"
                      : mode === "waive"
                        ? "Waive"
                        : mode === "reset"
                          ? "Reset password"
                          : mode === "archive"
                            ? "Archive"
                            : "Restore",
                  )}
                </p>
                {["reverse", "waive", "reset"].includes(mode) && (
                  <Input
                    label={t("Reason")}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    required
                  />
                )}
                <ErrorNotice error={failure} />
              </Confirm>
            )}
            {secret && (
              <Dialog title={t("Temporary password")} onClose={() => setSecret("")}>
                <p className="break-all font-mono">{secret}</p>
                <Button onClick={() => setSecret("")}>{t("Confirm")}</Button>
              </Dialog>
            )}
          </>
        )
      )}
    </div>
  );
}
