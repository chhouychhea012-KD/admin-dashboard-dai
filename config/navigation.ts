import type { NavGroup } from "@/types";
import { LayoutDashboard, Layers } from "lucide-react";

export const navigation: NavGroup[] = [
  {
    label: "Dashboard",
    items: [
      { title: "Default", href: "/dashboard", icon: LayoutDashboard },
      { title: "Analytics", href: "/dashboard/analytics", icon: LayoutDashboard },
      { title: "Support Desk", href: "/dashboard/support-desk", icon: LayoutDashboard },
    ],
  },
  {
    label: "Application",
    items: [
      { title: "Calendar", href: "/app/calendar", icon: Layers },
      { title: "Chat", href: "/app/chat", icon: Layers },
      { title: "Kanban", href: "/app/kanban", icon: Layers },
      {
        title: "Email",
        href: "/app/email/inbox",
        icon: Layers,
        children: [
          { title: "Inbox", href: "/app/email/inbox" },
          { title: "Email Detail", href: "/app/email/detail" },
          { title: "Compose", href: "/app/email/compose" },
        ],
      },
      {
        title: "Events",
        href: "/app/events/create",
        icon: Layers,
        children: [
          { title: "Create an Event", href: "/app/events/create" },
          { title: "Event Detail", href: "/app/events/detail" },
          { title: "Event List", href: "/app/events/list" },
        ],
      },
      {
        title: "E-commerce",
        href: "/app/ecommerce/products",
        icon: Layers,
        children: [
          { title: "Product List", href: "/app/ecommerce/products" },
          { title: "Product Grid", href: "/app/ecommerce/products/grid" },
          { title: "Product Details", href: "/app/ecommerce/products/details" },
          { title: "Add Product", href: "/app/ecommerce/products/new" },
          { title: "Order List", href: "/app/ecommerce/orders" },
          { title: "Order Details", href: "/app/ecommerce/orders/details" },
          { title: "Customers", href: "/app/ecommerce/customers" },
          { title: "Customer Details", href: "/app/ecommerce/customers/details" },
          { title: "Shopping Cart", href: "/app/ecommerce/cart" },
          { title: "Checkout", href: "/app/ecommerce/checkout" },
          { title: "Billing", href: "/app/ecommerce/billing" },
          { title: "Invoice", href: "/app/ecommerce/invoice" },
        ],
      },
      {
        title: "Support Desk",
        href: "/app/support-desk/table",
        icon: Layers,
        children: [
          { title: "Table View", href: "/app/support-desk/table" },
          { title: "Card View", href: "/app/support-desk/cards" },
          { title: "Contacts", href: "/app/support-desk/contacts" },
          { title: "Contact Detail", href: "/app/support-desk/contacts/detail" },
          { title: "Tickets Preview", href: "/app/support-desk/tickets" },
          { title: "Quick Links", href: "/app/support-desk/quick-links" },
          { title: "Reports", href: "/app/support-desk/reports" },
        ],
      },
    ],
  },
];







