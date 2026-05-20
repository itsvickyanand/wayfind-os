// Permission atoms follow the BRD's Module > Action granularity.

export const PERMISSIONS = [
  "crm.leads.view_own",
  "crm.leads.view_all",
  "crm.leads.create",
  "crm.leads.edit",
  "crm.leads.delete",
  "crm.leads.reassign",
  "crm.clients.view",
  "crm.clients.edit",
  "itinerary.create",
  "itinerary.edit",
  "itinerary.approve",
  "itinerary.send_to_client",
  "quotation.create",
  "quotation.approve",
  "quotation.send",
  "quotation.discount_override",
  "invoice.create",
  "invoice.mark_paid",
  "invoice.void",
  "invoice.export",
  "masters.view",
  "masters.edit",
  "operations.view",
  "operations.edit",
  "reports.sales_pipeline",
  "reports.revenue",
  "reports.operations",
  "reports.audit_log",
  "admin.users",
  "admin.roles",
  "admin.system",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

// Wildcard grants everything (Super Admin).
export const ALL = "*";

export const SYSTEM_ROLES: Record<
  string,
  { description: string; permissions: string[] }
> = {
  "Super Admin": {
    description: "System owner / founder",
    permissions: [ALL],
  },
  Admin: {
    description: "Operations manager",
    permissions: [
      "crm.leads.view_all",
      "crm.leads.create",
      "crm.leads.edit",
      "crm.leads.delete",
      "crm.leads.reassign",
      "crm.clients.view",
      "crm.clients.edit",
      "itinerary.create",
      "itinerary.edit",
      "itinerary.approve",
      "itinerary.send_to_client",
      "quotation.create",
      "quotation.approve",
      "quotation.send",
      "invoice.create",
      "invoice.mark_paid",
      "invoice.export",
      "masters.view",
      "masters.edit",
      "operations.view",
      "operations.edit",
      "reports.sales_pipeline",
      "reports.revenue",
      "reports.operations",
      "reports.audit_log",
      "admin.users",
    ],
  },
  "Sales Executive": {
    description: "Lead handling and quotation creation",
    permissions: [
      "crm.leads.view_own",
      "crm.leads.create",
      "crm.leads.edit",
      "crm.clients.view",
      "itinerary.create",
      "itinerary.edit",
      "itinerary.send_to_client",
      "quotation.create",
      "quotation.send",
      "masters.view",
      "reports.sales_pipeline",
    ],
  },
  "Sales Manager": {
    description: "Team lead for sales",
    permissions: [
      "crm.leads.view_all",
      "crm.leads.create",
      "crm.leads.edit",
      "crm.leads.reassign",
      "crm.clients.view",
      "crm.clients.edit",
      "itinerary.create",
      "itinerary.edit",
      "itinerary.approve",
      "quotation.create",
      "quotation.approve",
      "quotation.send",
      "quotation.discount_override",
      "masters.view",
      "reports.sales_pipeline",
      "reports.revenue",
    ],
  },
  "Operations Executive": {
    description: "Trip fulfilment and coordination",
    permissions: [
      "crm.leads.view_all",
      "crm.clients.view",
      "operations.view",
      "operations.edit",
      "masters.view",
      "reports.operations",
    ],
  },
  "Finance Executive": {
    description: "Invoice and payment tracking",
    permissions: [
      "crm.clients.view",
      "invoice.create",
      "invoice.mark_paid",
      "invoice.void",
      "invoice.export",
      "reports.revenue",
      "masters.view",
    ],
  },
};

export function hasPermission(
  granted: string[] | undefined | null,
  required: Permission,
): boolean {
  if (!granted) return false;
  if (granted.includes(ALL)) return true;
  return granted.includes(required);
}

export function hasAny(
  granted: string[] | undefined | null,
  required: Permission[],
): boolean {
  return required.some((p) => hasPermission(granted, p));
}
