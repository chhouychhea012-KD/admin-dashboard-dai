"use client";
import { useLocale } from "./locale";
import { errors } from "@/lib/cham/i18n";
import { ApiError } from "@/lib/cham/api";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
export function ErrorNotice({ error, retry }: { error: ApiError | null; retry?: () => void }) {
  const { t } = useLocale();
  if (!error) return null;
  const msg = errors[error.code] || "Request failed";
  return (
    <div
      role="alert"
      className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
    >
      {t(msg)}{" "}
      {retry && (
        <Button size="sm" variant="outline" onClick={retry}>
          {t("Retry")}
        </Button>
      )}
    </div>
  );
}
export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-xl border border-border bg-card p-4 shadow-card sm:p-5 lg:p-6",
        className,
      )}
    >
      {children}
    </div>
  );
}
export function Confirm({
  title,
  children,
  onClose,
  onConfirm,
  busy,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  onConfirm: () => void;
  busy: boolean;
}) {
  const { t } = useLocale();
  return (
    <Dialog title={title} onClose={onClose}>
      <div className="space-y-3">
        {children}
        <div className="flex gap-2">
          <Button variant="outline" onClick={onClose}>
            {t("Cancel")}
          </Button>
          <Button disabled={busy} onClick={onConfirm}>
            {t("Confirm")}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
export function display(v: unknown) {
  return v == null ? "—" : String(v);
}
export const fieldNames: Record<string, string> = {
  alternate_name: "Alternate name",
  phone: "Phone",
  commune: "Commune",
  district: "District",
  province: "Province",
  relationship: "Relationship",
  waived: "Waived",
  payment_method: "Payment method",
  created_at: "Created date",
  createdAt: "Created date",
  lastLoginAt: "Last login",
  mustChangePassword: "Must change password",
  archived_at: "Archived date",
  reversed: "Reversed",
  fullName: "Full name",
  locale: "Language",
  linked_state: "Status",
  settlement_date: "Final settlement date",
  ceremony_title: "Ceremony",
  entity_type: "Type",
  period: "period",
  net: "net",
  full_name: "Name",
  person_name: "Person",
  village: "Village",
  gift_date: "Date",
  ceremony_date: "Date",
  direction: "Direction",
  purpose: "Type",
  amount: "Amount",
  currency: "Currency",
  state: "Status",
  kind: "Type",
  expected: "Original gift",
  returned: "Return gift",
  remaining: "Current outstanding",
  reference: "Reference",
  paper_reference: "Paper record reference",
  title: "Title",
  email: "Email",
  role: "Role",
  active: "Status",
  displayName: "Name",
  name: "Name",
  type: "Type",
  location: "Location",
  host_name: "Host",
  note: "Note",
  action: "Type",
  occurred_at: "Date",
  result: "Status",
};
export function statusLabel(v: unknown) {
  return (
    (
      {
        LOGIN: "Sign in",
        LOGOUT: "Sign out",
        LOGIN_FAILED: "Failed sign in",
        PASSWORD_CHANGED: "Password changed",
        PASSWORD_RESET: "Password reset",
        ACCOUNT_CREATED: "Account created",
        ACCOUNT_UPDATED: "Account updated",
        ACCOUNT_DELETED: "Account deleted",
        ACCOUNT_RESTORED: "Account restored",
        ROLE_CREATED: "Role created",
        ROLE_UPDATED: "Role updated",
        ROLE_DELETED: "Role deleted",
        ROLE: "Role",
        PROFILE_UPDATED: "Profile updated",
        PERSON_CREATED: "Person created",
        PERSON_UPDATED: "Person updated",
        PERSON_ARCHIVE: "Person archived",
        PERSON_RESTORE: "Person restored",
        CEREMONY_CREATED: "Ceremony created",
        CEREMONY_UPDATED: "Ceremony updated",
        CEREMONY_ARCHIVE: "Ceremony archived",
        CEREMONY_RESTORE: "Ceremony restored",
        GIFT_CREATED: "Gift created",
        GIFT_REVERSED: "Gift reversed",
        RETURN_RECORDED: "Return recorded",
        NOTE_UPDATED: "Note updated",
        WAIVER_REVERSED: "Waiver reversed",
        REPORT_EXPORTED: "Report exported",
        ACCOUNT: "Account",
        PERSON: "Person",
        CEREMONY: "Ceremony",
        GIFT: "Gift",
        OBLIGATION: "Contributions",
        REPORT: "Reports",
        WAIVED: "Waived",
        MY_WEDDING: "My wedding",
        OTHER_WEDDING: "Other wedding",
        OTHER: "Other",
        USER: "User",
        ADMIN: "Admin",
        SUCCESS: "Success",
        DENIED: "Denied",
        FAILURE: "Failure",
        OPEN: "Open",
        PARTIAL: "Partial",
        GIFT_ONLY: "Gift only",
        WAIVER: "Waived",
        GIFT_REVERSAL: "Reverse",
        WAIVER_REVERSAL: "Reverse",
        GIVEN: "Given",
        RECEIVED: "Received",
        PAYABLE: "To return",
        RECEIVABLE: "To collect",
        SETTLED: "Settled",
        CANCELLED: "Cancelled",
        ORIGINAL_GIFT: "Original gift",
        RETURN_GIFT: "Return gift",
      } as Record<string, string>
    )[String(v)] || display(v)
  );
}
