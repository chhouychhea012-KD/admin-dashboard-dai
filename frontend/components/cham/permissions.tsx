"use client";

import { useLocale } from "./locale";

// Labels and explanations describe the API permissions shown in role and account details.
export const permissionInfo: Record<string, [string, string, string]> = {
  PROFILE_READ: ["View profile", "View your own account details.", "មើលព័ត៌មានគណនីផ្ទាល់ខ្លួន។"],
  PROFILE_UPDATE: [
    "Update profile",
    "Edit your own profile and preferences.",
    "កែប្រែប្រវត្តិរូប និងចំណូលចិត្តផ្ទាល់ខ្លួន។",
  ],
  OWN_AUDIT_READ: [
    "View own activity",
    "Review your own activity history.",
    "ពិនិត្យប្រវត្តិសកម្មភាពផ្ទាល់ខ្លួន។",
  ],
  LEDGER_READ: [
    "View contributions",
    "Read your own gifts, balances and dashboard.",
    "មើលចំណងដៃ សមតុល្យ និងផ្ទាំងគ្រប់គ្រងផ្ទាល់ខ្លួន។",
  ],
  LEDGER_WRITE: [
    "Record contributions",
    "Record gifts and returns in your own ledger.",
    "កត់ត្រាចំណងដៃ និងការសងក្នុងបញ្ជីផ្ទាល់ខ្លួន។",
  ],
  LEDGER_REVERSE: [
    "Correct and reverse contributions",
    "Correct or reverse your own entries and manage waivers.",
    "កែតម្រូវ ឬបញ្ច្រាសកំណត់ត្រា និងគ្រប់គ្រងការលើកលែងផ្ទាល់ខ្លួន។",
  ],
  CONTACT_READ: ["View people", "Read your own contacts.", "មើលបញ្ជីឈ្មោះផ្ទាល់ខ្លួន។"],
  CONTACT_WRITE: [
    "Manage people",
    "Create, edit, archive and restore your own contacts.",
    "បង្កើត កែប្រែ ទុកក្នុងបណ្ណសារ និងស្ដារបញ្ជីឈ្មោះផ្ទាល់ខ្លួន។",
  ],
  CEREMONY_READ: ["View ceremonies", "Read your own ceremonies.", "មើលពិធីផ្ទាល់ខ្លួន។"],
  CEREMONY_WRITE: [
    "Manage ceremonies",
    "Create, edit, archive and restore your own ceremonies.",
    "បង្កើត កែប្រែ ទុកក្នុងបណ្ណសារ និងស្ដារពិធីផ្ទាល់ខ្លួន។",
  ],
  CALENDAR_READ: [
    "View calendar",
    "Read your own calendar and reminders.",
    "មើលប្រតិទិន និងការរំលឹកផ្ទាល់ខ្លួន។",
  ],
  CALENDAR_WRITE: [
    "Manage calendar notices",
    "Manage your own notices with calendar and contact read access.",
    "គ្រប់គ្រងការជូនដំណឹងផ្ទាល់ខ្លួនដោយមានសិទ្ធិមើលប្រតិទិន និងបញ្ជីឈ្មោះ។",
  ],
  REPORT_READ: [
    "View reports",
    "Preview reports from your own ledger.",
    "មើលរបាយការណ៍ពីបញ្ជីផ្ទាល់ខ្លួន។",
  ],
  REPORT_EXPORT: [
    "Export reports",
    "Download your own reports with report read access.",
    "ទាញយករបាយការណ៍ផ្ទាល់ខ្លួនដោយមានសិទ្ធិមើលរបាយការណ៍។",
  ],
  USER_READ: [
    "View users",
    "View account information and assigned roles.",
    "មើលព័ត៌មានគណនី និងតួនាទីដែលបានកំណត់។",
  ],
  USER_CREATE: [
    "Create users",
    "Create accounts with a role you are allowed to grant.",
    "បង្កើតគណនីជាមួយតួនាទីដែលអ្នកមានសិទ្ធិផ្ដល់។",
  ],
  USER_UPDATE: [
    "Edit users",
    "Edit eligible accounts. Role and status changes need additional permissions.",
    "កែប្រែគណនីដែលអនុញ្ញាត។ ការប្ដូរតួនាទី និងស្ថានភាពត្រូវការសិទ្ធិបន្ថែម។",
  ],
  USER_DISABLE: [
    "Disable and restore users",
    "Disable, delete or restore eligible accounts.",
    "បិទ លុប ឬស្ដារគណនីដែលអនុញ្ញាត។",
  ],
  USER_RESET_PASSWORD: [
    "Reset user passwords",
    "Issue a temporary password for an eligible account.",
    "ចេញពាក្យសម្ងាត់បណ្ដោះអាសន្នសម្រាប់គណនីដែលអនុញ្ញាត។",
  ],
  ROLE_READ: ["View roles", "View roles and their permissions.", "មើលតួនាទី និងសិទ្ធិរបស់វា។"],
  ROLE_ASSIGN: [
    "Assign roles",
    "Assign eligible roles with user management access.",
    "កំណត់តួនាទីដែលអនុញ្ញាតដោយមានសិទ្ធិគ្រប់គ្រងអ្នកប្រើប្រាស់។",
  ],
  ROLE_MANAGE: [
    "Manage roles",
    "Create and manage custom roles using permissions you hold.",
    "បង្កើត និងគ្រប់គ្រងតួនាទីផ្ទាល់ខ្លួនដោយប្រើសិទ្ធិដែលអ្នកមាន។",
  ],
  SYSTEM_AUDIT_READ: [
    "View system activity",
    "Review system security events without access to other users’ private ledgers.",
    "ពិនិត្យព្រឹត្តិការណ៍សុវត្ថិភាពប្រព័ន្ធដោយគ្មានសិទ្ធិមើលបញ្ជីឯកជនរបស់អ្នកដទៃ។",
  ],
};

export function PermissionList({ permissions }: { permissions: string[] }) {
  const { t, locale } = useLocale();
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {permissions.map((code) => {
        const info = permissionInfo[code];
        return (
          <div key={code} className="rounded-lg border border-border bg-muted/30 p-3">
            <p className="text-sm font-medium">{info ? t(info[0]) : code}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {info ? info[locale === "km" ? 2 : 1] : code}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">{code}</p>
          </div>
        );
      })}
    </div>
  );
}
