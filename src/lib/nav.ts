import type { Permission } from "@/lib/rbac";

export type NavItem = {
  label: string;
  href: string;
  perm?: Permission;
};

export type NavGroup = {
  title: string;
  items: NavItem[];
};

export const NAV: NavGroup[] = [
  {
    title: "Overview",
    items: [{ label: "Dashboard", href: "/dashboard" }],
  },
  {
    title: "CRM",
    items: [
      { label: "Leads", href: "/crm/leads", perm: "crm.leads.view_own" },
      { label: "Clients", href: "/crm/clients", perm: "crm.clients.view" },
    ],
  },
  {
    title: "System Masters",
    items: [
      { label: "Destinations", href: "/masters/destinations", perm: "masters.view" },
      { label: "Hotels & Stays", href: "/masters/hotels", perm: "masters.view" },
      { label: "Activities", href: "/masters/activities", perm: "masters.view" },
      { label: "Transport", href: "/masters/transport", perm: "masters.view" },
      { label: "Meal Plans", href: "/masters/meal-plans", perm: "masters.view" },
      { label: "Visa Services", href: "/masters/visa", perm: "masters.view" },
      { label: "Markup & Pricing", href: "/masters/markup", perm: "masters.view" },
      { label: "Travel Seasons", href: "/masters/travel-seasons", perm: "masters.view" },
      { label: "Document Templates", href: "/masters/doc-templates", perm: "masters.view" },
      { label: "Vendors", href: "/masters/vendors", perm: "masters.view" },
    ],
  },
  {
    title: "Sales",
    items: [
      { label: "Itineraries", href: "/itineraries", perm: "itinerary.create" },
      { label: "Quotations", href: "/quotations", perm: "quotation.create" },
    ],
  },
  {
    title: "Insights",
    items: [
      {
        label: "Executive Dashboard",
        href: "/executive",
        perm: "reports.revenue",
      },
      {
        label: "Reports",
        href: "/reports",
        perm: "reports.sales_pipeline",
      },
    ],
  },
  {
    title: "Finance",
    items: [
      { label: "Invoices", href: "/invoices", perm: "invoice.create" },
      { label: "Vendor Payouts", href: "/vendors/payouts", perm: "invoice.create" },
    ],
  },
  {
    title: "Operations",
    items: [
      { label: "Bookings", href: "/bookings", perm: "operations.view" },
      { label: "Departures", href: "/bookings/calendar", perm: "operations.view" },
      { label: "Tasks", href: "/tasks", perm: "operations.view" },
    ],
  },
  {
    title: "Administration",
    items: [
      { label: "Users", href: "/admin/users", perm: "admin.users" },
      { label: "Roles", href: "/admin/roles", perm: "admin.roles" },
      { label: "Audit Log", href: "/admin/audit", perm: "reports.audit_log" },
      { label: "Settings", href: "/admin/settings", perm: "admin.system" },
      { label: "Brand Identity", href: "/admin/brand", perm: "admin.system" },
      { label: "Terms & Conditions", href: "/admin/terms", perm: "admin.system" },
      { label: "Testimonials", href: "/admin/testimonials", perm: "admin.system" },
    ],
  },
];
