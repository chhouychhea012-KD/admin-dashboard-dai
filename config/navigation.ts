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
  ChartNoAxesCombined,
  Shield,
  Activity,
  Settings,
} from "lucide-react";
export const navigation: NavGroup[] = [
  { label: "Overview", items: [{ title: "Dashboard", href: "/dashboard", icon: LayoutDashboard }] },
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
export function canSee(href: string, role: string) {
  return !["/users", "/roles", "/audit"].includes(href) || role === "ADMIN";
}
