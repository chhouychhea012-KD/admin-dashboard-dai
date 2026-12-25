import type { NavGroup } from "@/types";
import {
  LayoutDashboard,
  Gift,
  ArrowUpRight,
  ArrowDownLeft,
  Wallet,
  HandCoins,
  CheckCheck,
  Users,
  CalendarDays,
  CalendarRange,
  ChartNoAxesCombined,
  Shield,
  Activity,
  Settings,
  ClipboardCheck,
} from "lucide-react";
export const navigation: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
      { title: "Record review", href: "/record-review", icon: ClipboardCheck },
    ],
  },
  {
    label: "Contributions",
    items: [
      { title: "All Gift Records", href: "/gifts", icon: Gift },
      { title: "Contributions Given", href: "/gifts/given", icon: ArrowUpRight },
      { title: "Contributions Received", href: "/gifts/received", icon: ArrowDownLeft },
      { title: "Payable Contributions", href: "/obligations/payable", icon: Wallet },
      { title: "Receivable Contributions", href: "/obligations/receivable", icon: HandCoins },
      { title: "Settled Contributions", href: "/obligations/settled", icon: CheckCheck },
    ],
  },
  {
    label: "Directory",
    items: [
      { title: "People", href: "/people", icon: Users },
      { title: "Ceremonies", href: "/ceremonies", icon: CalendarDays },
      { title: "Calendar", href: "/calendar", icon: CalendarRange },
    ],
  },
  {
    label: "Analytics",
    items: [{ title: "Reports", href: "/reports", icon: ChartNoAxesCombined }],
  },
  {
    label: "Administration",
    items: [
      { title: "User Management", href: "/users", icon: Users },
      { title: "Roles & Permissions", href: "/roles", icon: Shield },
      { title: "System Activity", href: "/audit", icon: Activity },
    ],
  },
  {
    label: "Account",
    items: [
      { title: "My Activity", href: "/my-activity", icon: Activity },
      { title: "Settings & Profile", href: "/settings", icon: Settings },
    ],
  },
];
export function canSee(href: string, permissions: string[]) {
  if (href === "/record-review")
    return ["LEDGER_READ", "CALENDAR_READ", "CONTACT_READ", "CEREMONY_READ"].every((p) =>
      permissions.includes(p),
    );
  const required: Record<string, string[]> = {
    "/dashboard": ["LEDGER_READ"],
    "/gifts": ["LEDGER_READ"],
    "/gifts/given": ["LEDGER_READ"],
    "/gifts/received": ["LEDGER_READ"],
    "/obligations/payable": ["LEDGER_READ"],
    "/obligations/receivable": ["LEDGER_READ"],
    "/obligations/settled": ["LEDGER_READ"],
    "/people": ["CONTACT_READ"],
    "/ceremonies": ["CEREMONY_READ"],
    "/calendar": ["CALENDAR_READ"],
    "/reports": ["REPORT_READ"],
    "/users": ["USER_READ"],
    "/roles": ["ROLE_READ", "ROLE_MANAGE"],
    "/audit": ["SYSTEM_AUDIT_READ"],
    "/my-activity": ["OWN_AUDIT_READ"],
    "/settings": ["PROFILE_READ"],
  };
  return !required[href] || required[href].some((p) => permissions.includes(p));
}
