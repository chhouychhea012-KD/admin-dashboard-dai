"use client";
import { useState } from "react";
import Link from "next/link";
import { Eye, Pencil, Trash2, Plus, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useLocale } from "./locale";
import { useResource } from "./use-resource";
import { Panel, ErrorNotice } from "./shared";
import { IconAction } from "./management-actions";
import { Reauthenticate } from "./detail-extras";
import { PageHeader } from "@/components/layout/page-header";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { ApiError, send } from "@/lib/cham/api";
import { FormActions } from "./form-actions";
import { permissionInfo, PermissionList } from "./permissions";
const baseline = ["PROFILE_READ", "PROFILE_UPDATE"];

export type Role = {
  role: string;
  name: string;
  description: string;
  system: boolean;
  permissions: string[];
  count: number;
  assignedCount: number;
  version: number;
};
export function RolesView() {
  const { t, session } = useLocale();
  const canManage = session?.permissions.includes("ROLE_MANAGE");
  const roles = useResource<Role[]>("/roles");
  const catalog = useResource<Record<string, string[]>>(canManage ? "/roles/permissions" : null);
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<"view" | "create" | "edit" | "delete" | "">("");
  const [selected, setSelected] = useState<Role>();
  const [form, setForm] = useState({
    role: "",
    name: "",
    description: "",
    permissions: [] as string[],
    reason: "",
  });
  const [reauth, setReauth] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  function open(mode: typeof dialog, role?: Role) {
    setSelected(role);
    setForm({
      role: role?.role || "",
      name: role?.name || "",
      description: role?.description || "",
      permissions: [...new Set([...baseline, ...(role?.permissions || [])])],
      reason: "",
    });
    setError(null);
    setDialog(mode);
  }
  function close() {
    setDialog("");
    setReauth(false);
    setError(null);
  }
  function toggle(permission: string) {
    setForm((f) => ({
      ...f,
      permissions: f.permissions.includes(permission)
        ? f.permissions.filter((p) => p !== permission)
        : [...f.permissions, permission],
    }));
  }
  async function save() {
    setReauth(false);
    setBusy(true);
    setError(null);
    try {
      if (dialog === "delete" && selected)
        await send(
          "/roles/" + selected.role,
          { version: selected.version, reason: form.reason },
          "DELETE",
        );
      else if (dialog === "edit" && selected)
        await send("/roles/" + selected.role, { ...form, version: selected.version }, "PATCH");
      else await send("/roles", form);
      toast.success(t(dialog === "delete" ? "Role deleted" : "Saved"));
      close();
      roles.refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError(0, "REQUEST_FAILED"));
    } finally {
      setBusy(false);
    }
  }
  const rows =
    roles.data?.filter((r) =>
      (r.name + " " + r.role + " " + r.description).toLowerCase().includes(query.toLowerCase()),
    ) || [];
  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Roles & Permissions")}
        description={t("Manage roles and their access permissions.")}
        actions={
          canManage && (
            <Button onClick={() => open("create")}>
              <Plus className="size-4" />
              {t("Add role")}
            </Button>
          )
        }
      />
      <Panel className="w-full min-w-0 max-w-none">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div className="w-full min-w-0 sm:flex-1">
            <Input label={t("Search")} value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <span className="text-sm text-muted-foreground">
            {rows.length} {t("Roles")}
          </span>
        </div>
        <ErrorNotice error={roles.error} retry={roles.refresh} />
        {roles.loading ? (
          <p>{t("Loading")}</p>
        ) : !rows.length ? (
          <p className="py-8 text-center text-muted-foreground">{t("No records")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table mobile-rows w-full text-left text-sm">
              <thead>
                <tr>
                  {["Role", "Permissions", "Active users", "Actions"].map((k) => (
                    <th key={k} className="px-3 py-3 text-muted-foreground">
                      {t(k)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.role} className="border-t border-border">
                    <td data-label={t("Role")} className="px-3 py-3">
                      <div className="flex items-center gap-2 font-medium">
                        <ShieldCheck className="size-4 text-primary" />
                        {t(r.name)}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {r.role} {r.system && " · " + t("System role")}
                      </p>
                    </td>
                    <td data-label={t("Permissions")} className="px-3 py-3">
                      {r.permissions.length}
                    </td>
                    <td data-label={t("Active users")} className="px-3 py-3">
                      {r.count}
                    </td>
                    <td data-label={t("Actions")} className="px-3 py-3">
                      <div className="flex gap-1.5">
                        <IconAction label={t("View")} onClick={() => open("view", r)}>
                          <Eye className="size-4" />
                        </IconAction>
                        {canManage &&
                          !r.system &&
                          r.permissions.every((p) => session?.permissions.includes(p)) && (
                            <>
                              <IconAction label={t("Edit")} onClick={() => open("edit", r)}>
                                <Pencil className="size-4" />
                              </IconAction>
                              <IconAction
                                label={t("Delete")}
                                danger
                                onClick={() => open("delete", r)}
                              >
                                <Trash2 className="size-4" />
                              </IconAction>
                            </>
                          )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      {dialog === "view" && selected && (
        <Dialog large title={t("Role details")} onClose={close}>
          <h3 className="font-semibold">
            {t(selected.name)} · {selected.role}
          </h3>
          <p className="text-sm text-muted-foreground">{t(selected.description)}</p>
          <p className="text-sm">
            {t("Assigned users")}: {selected.assignedCount}
          </p>
          <PermissionList permissions={selected.permissions} />
          {session?.permissions.includes("USER_READ") && (
            <Link
              href={"/users?role=" + encodeURIComponent(selected.role) + "&includeDeleted=true"}
              className="inline-flex text-sm font-medium text-primary hover:underline"
              onClick={close}
            >
              {t("View users")}
            </Link>
          )}
          <Button variant="outline" onClick={close}>
            {t("Close")}
          </Button>
        </Dialog>
      )}
      {(dialog === "create" || dialog === "edit") && !reauth && (
        <Dialog
          large
          title={t(dialog === "create" ? "Add role" : "Edit role")}
          closeLabel={t("Close")}
          onClose={close}
        >
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!form.permissions.length) {
                setError(new ApiError(400, "INVALID_PERMISSIONS"));
                return;
              }
              setReauth(true);
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label={t("Role code")}
                required
                readOnly={dialog === "edit"}
                pattern="[A-Z][A-Z0-9_]{1,39}"
                maxLength={40}
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value.toUpperCase() })}
              />
              <Input
                label={t("Name")}
                required
                maxLength={120}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <Input
              label={t("Description")}
              maxLength={500}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
            <ErrorNotice error={catalog.error} retry={catalog.refresh} />
            <h3 className="font-semibold">{t("Permissions")}</h3>
            <p className="text-sm text-muted-foreground">
              {t("Personal profile access is always included.")}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {Object.entries(catalog.data || {}).map(([group, permissions]) => (
                <fieldset key={group} className="space-y-2 rounded-lg border border-border p-3">
                  <legend className="px-1 text-sm font-medium">{t(group)}</legend>
                  {permissions.map((p) => (
                    <Checkbox
                      key={p}
                      containerClassName="w-full"
                      label={t(permissionInfo[p]?.[0] || p)}
                      checked={form.permissions.includes(p)}
                      disabled={baseline.includes(p) || !session?.permissions.includes(p)}
                      onChange={() => toggle(p)}
                    />
                  ))}
                </fieldset>
              ))}
            </div>
            <Input
              label={t("Reason")}
              required
              maxLength={500}
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
            />
            <ErrorNotice error={error} />
            <FormActions busy={busy} onCancel={close} />
          </form>
        </Dialog>
      )}
      {dialog === "delete" && selected && !reauth && (
        <Dialog title={t("Delete role")} onClose={close}>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              setReauth(true);
            }}
          >
            <p>
              {selected.name} · {selected.role}
            </p>
            <p className="text-sm text-muted-foreground">
              {t("Assigned roles must be removed from users before deletion.")}
            </p>
            <Input
              label={t("Reason")}
              required
              maxLength={500}
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
            />
            <ErrorNotice error={error} />
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={close}>
                {t("Cancel")}
              </Button>
              <Button variant="destructive">{t("Confirm")}</Button>
            </div>
          </form>
        </Dialog>
      )}
      {reauth && <Reauthenticate onClose={() => setReauth(false)} onSuccess={() => void save()} />}
      {busy && (
        <span role="status" className="text-sm text-muted-foreground">
          {t("Loading")}
        </span>
      )}
    </div>
  );
}
