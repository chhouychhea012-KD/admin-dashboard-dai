"use client";
import { useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useLocale } from "./locale";
import { useResource } from "./use-resource";
import { Panel, ErrorNotice, display, fieldNames, statusLabel, Confirm } from "./shared";
import { send, ApiError, businessDate, type Page, type Row } from "@/lib/cham/api";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { Eye, Plus, Search, SlidersHorizontal, TableProperties } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { toast } from "sonner";
import { EntityForm, GiftForm } from "./forms";
import { ReportsView, SettingsView } from "./special";
import { RolesView, type Role } from "./roles-view";
import {
  AccountActions,
  DirectoryActions,
  GiftActions,
  ObligationActions,
  IconAction,
} from "./management-actions";
import { ActivityAction } from "./activity-action";
import { LedgerHistory, StatementExtras, NoteEditor } from "./detail-extras";
import { PermissionList } from "./permissions";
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
const descriptions: Record<string, string> = {
  gifts: "Review and manage gift records.",
  obligations: "Track outstanding and settled contributions.",
  people: "Manage the people in your directory.",
  ceremonies: "Organize ceremonies and their details.",
  users: "Manage accounts and access to the system.",
  audit: "Review system activity and security events.",
  "my-activity": "Review your recent account and ledger activity.",
};
export function Workspace() {
  const path = usePathname();
  const parts = path.split("/").filter(Boolean);
  const entity = parts[0];
  if (path === "/reports") return <ReportsView />;
  if (path === "/settings") return <SettingsView />;
  if (path === "/roles") return <RolesView />;
  if (parts[1] === "new") return <ListView entity={entity} path={"/" + entity} initialCreate />;
  if (parts[1] && !["given", "received", "payable", "receivable", "settled"].includes(parts[1]))
    return <DetailView entity={entity} id={parts[1]} />;
  return <ListView entity={entity} path={path} />;
}
function ListView({
  entity,
  path,
  initialCreate = false,
}: {
  entity: string;
  path: string;
  initialCreate?: boolean;
}) {
  const { t, session } = useLocale();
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
  const [createOpen, setCreateOpen] = useState(initialCreate);
  const filterForm = useRef<HTMLFormElement>(null);
  const roles = useResource<Pick<Role, "role" | "name">[]>(
    entity === "users" ? "/user-role-filters" : null,
  );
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
  function clearFilters() {
    filterForm.current?.reset();
    const scope = new URLSearchParams();
    for (const key of ["personId", "ceremonyId"]) {
      const value = params.get(key);
      if (value) scope.set(key, value);
    }
    router.push(path + (scope.size ? "?" + scope : ""), { scroll: false });
  }
  const hasFilters = Array.from(params.keys()).some(
    (key) => !["page", "personId", "ceremonyId"].includes(key),
  );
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
  const createPermission: Record<string, string> = {
    gifts: "LEDGER_WRITE",
    people: "CONTACT_WRITE",
    ceremonies: "CEREMONY_WRITE",
    users: "USER_CREATE",
  };
  const canCreate = !!add && !!session?.permissions.includes(createPermission[entity]);
  function closeCreate() {
    setCreateOpen(false);
    if (initialCreate) {
      const scope = new URLSearchParams();
      for (const key of ["personId", "ceremonyId"]) {
        const value = params.get(key);
        if (value) scope.set(key, value);
      }
      router.replace(path + (scope.size ? "?" + scope : ""), { scroll: false });
    }
  }
  function created(row?: Row, keepOpen = false) {
    if (keepOpen) {
      refresh();
      return;
    }
    setCreateOpen(false);
    if (entity === "gifts" && row?.id) {
      router.replace("/gifts/" + row.id);
      return;
    }
    if (initialCreate) router.replace(path, { scroll: false });
    refresh();
  }
  const title = t(titles[path] || titles["/" + entity] || entity);
  const select = (name: string, label: string, options: [string, string][]) => (
    <Select
      id={"filter-" + name}
      label={t(label)}
      name={name}
      defaultValue={params.get(name) || ""}
    >
      <option value="">{t("All")}</option>
      {options.map(([v, l]) => (
        <option key={v} value={v}>
          {t(l)}
        </option>
      ))}
    </Select>
  );
  return (
    <div className="grid w-full min-w-0 grid-cols-1 gap-6">
      <PageHeader
        title={title}
        description={t(descriptions[entity] || "")}
        actions={
          canCreate && (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" />
              {t(add!)}
            </Button>
          )
        }
      />
      <Panel className="w-full min-w-0 max-w-none">
        <div className="mb-5 flex items-center gap-2">
          <span className="rounded-lg bg-primary/10 p-2 text-primary">
            <SlidersHorizontal className="size-4" />
          </span>
          <h2 className="font-semibold">{t("Filters")}</h2>
        </div>
        <form
          ref={filterForm}
          key={params.toString()}
          onSubmit={filters}
          className="w-full space-y-4"
        >
          <div className="filter-grid">
            <Input
              icon={<Search className="size-4" />}
              label={t("Search")}
              name="q"
              defaultValue={params.get("q") || ""}
            />
            {["people", "ceremonies"].includes(entity) && (
              <Checkbox
                containerClassName="self-end"
                label={t("Archive")}
                name="archived"
                value="true"
                defaultChecked={params.get("archived") === "true"}
              />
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
                {select(
                  "role",
                  "Role",
                  (roles.data || []).map((r) => [r.role, r.name]),
                )}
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
                <Checkbox
                  containerClassName="self-end"
                  label={t("Include deleted")}
                  name="includeDeleted"
                  value="true"
                  defaultChecked={params.get("includeDeleted") === "true"}
                />
              </>
            )}
            {["audit", "my-activity"].includes(entity) && (
              <>
                {select("type", "Type", [
                  ["ACCOUNT", "Account"],
                  ["ROLE", "Role"],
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
                <Checkbox
                  containerClassName="self-end"
                  label={t("Include reversed")}
                  name="includeReversed"
                  value="true"
                  defaultChecked={params.get("includeReversed") === "true"}
                />
              </>
            )}
            {path === "/obligations/settled" &&
              select("state", "Status", [
                ["CLOSED", "All closed states"],
                ["SETTLED", "Settled"],
                ["WAIVED", "Waived"],
                ["CANCELLED", "Cancelled"],
              ])}
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
            <Button>{t("Apply filters")}</Button>
            <Button type="button" variant="outline" onClick={clearFilters}>
              {t("Clear filters")}
            </Button>
          </div>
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
      </Panel>
      <Panel className="w-full min-w-0 max-w-none overflow-hidden p-0 sm:p-0 lg:p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-5">
          <div className="flex items-center gap-2">
            <TableProperties className="size-5 text-primary" />
            <h2 className="font-semibold">{t("Records")}</h2>
          </div>
          {data && (
            <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
              {data.totalElements} {t("Records")}
            </span>
          )}
        </div>
        <div>
          {error && (
            <div className="p-4">
              <ErrorNotice error={error} retry={refresh} />
            </div>
          )}
          {loading ? (
            <p className="p-5 text-sm text-muted-foreground">{t("Loading")}</p>
          ) : (
            !error &&
            (!data?.items.length ? (
              <EmptyState
                title={t(hasFilters ? "No matching records" : "No records")}
                description={t(
                  hasFilters
                    ? "Try changing or clearing your filters."
                    : "Records will appear here when they are added.",
                )}
                className="border-0 bg-transparent py-12"
                action={
                  hasFilters
                    ? { label: t("Clear filters"), onClick: clearFilters }
                    : canCreate
                      ? { label: t(add!), onClick: () => setCreateOpen(true) }
                      : undefined
                }
              />
            ) : (
              <div className="w-full min-w-0 overflow-x-auto">
                <table className="data-table mobile-rows w-full text-left text-sm">
                  <thead>
                    <tr>
                      {columns[entity]?.map((c) => (
                        <th key={c} className="whitespace-nowrap px-3 py-3 text-muted-foreground">
                          {t(fieldNames[c] || c)}
                        </th>
                      ))}
                      {["audit", "my-activity"].includes(entity) && (
                        <th className="px-3">{t("Actions")}</th>
                      )}
                      {!["audit", "my-activity"].includes(entity) && (
                        <th className="px-3">{t("Actions")}</th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((row) => (
                      <tr key={String(row.id)} className="border-t border-border">
                        {columns[entity]?.map((c) => (
                          <td key={c} data-label={t(fieldNames[c] || c)} className="px-3 py-3">
                            {(c === "state" || c === "linked_state") && row[c] ? (
                              <Badge
                                variant={
                                  ["SETTLED", "CLOSED"].includes(String(row[c]))
                                    ? "success"
                                    : ["CANCELLED", "REVERSED"].includes(String(row[c]))
                                      ? "destructive"
                                      : "secondary"
                                }
                              >
                                {t(statusLabel(row[c]))}
                              </Badge>
                            ) : [
                                "direction",
                                "purpose",
                                "state",
                                "kind",
                                "linked_state",
                                "type",
                              ].includes(c) ? (
                              t(statusLabel(row[c]))
                            ) : c === "active" ? (
                              t(row.deletedAt ? "Deleted" : row[c] ? "Active" : "Disabled")
                            ) : c === "mustChangePassword" ? (
                              t(row[c] ? "Yes" : "No")
                            ) : c === "ceremony_date" && entity === "ceremonies" ? (
                              display(row[c]) +
                              " · " +
                              t(String(row[c]) > businessDate() ? "Planned" : "Past")
                            ) : (
                              display(row[c])
                            )}
                          </td>
                        ))}
                        {["audit", "my-activity"].includes(entity) && (
                          <td data-label={t("Actions")} className="px-3 py-3">
                            <ActivityAction entity={entity} id={String(row.id)} />
                          </td>
                        )}
                        {!["audit", "my-activity"].includes(entity) && (
                          <td data-label={t("Actions")} className="px-3 py-3">
                            {entity === "users" ? (
                              <AccountActions row={row} onChanged={refresh} />
                            ) : entity === "gifts" ? (
                              <GiftActions row={row} onChanged={refresh} />
                            ) : entity === "obligations" ? (
                              <ObligationActions row={row} onChanged={refresh} />
                            ) : entity === "people" || entity === "ceremonies" ? (
                              <DirectoryActions entity={entity} row={row} onChanged={refresh} />
                            ) : (
                              <div className="flex gap-3">
                                <IconAction label={t("View")} href={"/" + entity + "/" + row.id}>
                                  <Eye className="size-4" />
                                </IconAction>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))
          )}
        </div>
        {data && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-4 sm:px-5">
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
      {createOpen && canCreate && (
        <Dialog wide title={t(add!)} closeLabel={t("Close")} onClose={closeCreate}>
          {entity === "gifts" ? (
            <GiftForm
              onSaved={created}
              onCancel={closeCreate}
              initialDirection={path === "/gifts/received" ? "RECEIVED" : "GIVEN"}
            />
          ) : (
            <EntityForm entity={entity} onSaved={created} onCancel={closeCreate} />
          )}
        </Dialog>
      )}
    </div>
  );
}
function DetailView({ entity, id }: { entity: string; id: string }) {
  const { t, session } = useLocale();
  const router = useRouter();
  const can = (permission: string) => !!session?.permissions.includes(permission);
  const { data, error, loading, refresh } = useResource<Row>("/" + entity + "/" + id);
  const [mode, setMode] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<ApiError | null>(null);
  const context = useResource<{ obligation?: Row; history: Row[] }>(
    entity === "gifts" ? "/gifts/" + id + "/context" : null,
  );
  async function act() {
    if (!data) return;
    setBusy(true);
    setFailure(null);
    try {
      if (mode === "archive" || mode === "restore")
        await send("/" + entity + "/" + id + "/" + mode + "?version=" + data.version, {});
      else if (mode === "reverse") await send("/gifts/" + id + "/reverse", { reason, version: data.version });
      else if (mode === "waive")
        await send("/obligations/" + id + "/waive", { reason, version: data.version });
      toast.success(t("Saved"));
      setMode("");
      setReason("");
      context.refresh();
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
            "permissions",
          ].includes(k),
      )
    : [];
  return (
    <div className="space-y-6">
      <PageHeader
        title={t(
          entity === "obligations" ? "Contribution details" : titles["/" + entity] || entity,
        )}
        description={t("Review the details and available actions for this record.")}
      />
      <ErrorNotice error={error} retry={refresh} />
      {loading ? (
        <p>{t("Loading")}</p>
      ) : (
        data && (
          <>
            <Panel>
              {entity === "users" && (
                <p
                  className={
                    "mb-4 inline-flex rounded-full px-3 py-1 text-xs font-medium " +
                    (data.active ? "bg-success/10 text-success" : "bg-muted text-muted-foreground")
                  }
                >
                  {t(data.deletedAt ? "Deleted" : data.active ? "Active" : "Disabled")}
                </p>
              )}
              <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {fields.map(([k, v]) => (
                  <div key={k} className="min-w-0 rounded-lg border border-border bg-muted/30 p-3">
                    <dt className="text-xs text-muted-foreground">{t(fieldNames[k] || k)}</dt>
                    <dd className="break-words text-sm font-medium">{t(statusLabel(v))}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-5 flex flex-wrap gap-2">
                {["people", "ceremonies"].includes(entity) &&
                  can(entity === "people" ? "CONTACT_WRITE" : "CEREMONY_WRITE") && (
                    <Button onClick={() => setMode("edit")}>{t("Edit")}</Button>
                  )}
                {["people", "ceremonies"].includes(entity) &&
                  can(entity === "people" ? "CONTACT_WRITE" : "CEREMONY_WRITE") && (
                    <Button
                      variant="outline"
                      onClick={() => setMode(data.archived_at ? "restore" : "archive")}
                    >
                      {t(data.archived_at ? "Restore" : "Archive")}
                    </Button>
                  )}
                {entity === "gifts" && !data.reversed && can("LEDGER_WRITE") && (
                  <NoteEditor gift={data} onSaved={refresh} />
                )}
                {entity === "gifts" &&
                  !data.reversed &&
                  can("LEDGER_REVERSE") &&
                  (data.purpose === "ORIGINAL_GIFT" || !!context.data?.obligation) && (
                    <Button variant="outline" onClick={() => setMode("correct")}>
                      {t("Record correction")}
                    </Button>
                  )}
                {entity === "gifts" && !data.reversed && can("LEDGER_REVERSE") && (
                  <Button variant="destructive" onClick={() => setMode("reverse")}>
                    {t("Reverse")}
                  </Button>
                )}
                {entity === "obligations" && ["OPEN", "PARTIAL"].includes(String(data.state)) && (
                  <>
                    {can("LEDGER_WRITE") && (
                      <Button onClick={() => setMode("return")}>{t("Record Return")}</Button>
                    )}
                    {can("LEDGER_REVERSE") && (
                      <Button variant="outline" onClick={() => setMode("waive")}>
                        {t("Waive")}
                      </Button>
                    )}
                  </>
                )}
                {entity === "users" && (
                  <AccountActions row={data} onChanged={refresh} showView={false} />
                )}
              </div>
            </Panel>
            {entity === "users" && Array.isArray(data.permissions) && (
              <Panel className="space-y-3">
                <h2 className="font-semibold">{t("Effective permissions")}</h2>
                <p className="text-sm text-muted-foreground">
                  {t("Permissions granted by this account’s role.")}
                </p>
                <PermissionList permissions={data.permissions.map(String)} />
              </Panel>
            )}
            {["people", "ceremonies"].includes(entity) && can("LEDGER_READ") && (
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
              <Dialog
                wide
                title={t("Record correction")}
                closeLabel={t("Close")}
                onClose={() => setMode("")}
              >
                <GiftForm
                  original={data}
                  onCancel={() => setMode("")}
                  obligation={data.purpose === "RETURN_GIFT" ? context.data?.obligation : undefined}
                  onSaved={(replacement) => {
                    setMode("");
                    context.refresh();
                    refresh();
                    if (replacement.id) router.push("/gifts/" + replacement.id);
                  }}
                />
              </Dialog>
            )}
            {mode === "edit" && (
              <Dialog
                wide
                title={t(entity === "people" ? "Edit person" : "Edit ceremony")}
                closeLabel={t("Close")}
                onClose={() => setMode("")}
              >
                <EntityForm
                  entity={entity}
                  initial={data}
                  onCancel={() => setMode("")}
                  onSaved={() => {
                    setMode("");
                    refresh();
                  }}
                />
              </Dialog>
            )}
            {mode === "return" && (
              <Dialog
                wide
                title={t("Record Return")}
                closeLabel={t("Close")}
                onClose={() => setMode("")}
              >
                <GiftForm
                  obligation={data}
                  onCancel={() => setMode("")}
                  onSaved={() => {
                    setMode("");
                    refresh();
                  }}
                />
              </Dialog>
            )}
            {["archive", "restore", "reverse", "waive"].includes(mode) && (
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
                        : mode === "archive"
                          ? "Archive"
                          : "Restore",
                  )}
                </p>
                {["reverse", "waive"].includes(mode) && (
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
          </>
        )
      )}
    </div>
  );
}
