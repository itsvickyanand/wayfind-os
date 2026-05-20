export const BOOKING_STAGES = [
  "confirmed",
  "hotels_booked",
  "transport_booked",
  "activities_booked",
  "vouchers_issued",
  "client_briefed",
  "trip_active",
  "trip_completed",
] as const;

export const BOOKING_LABEL: Record<string, string> = {
  confirmed: "Confirmed",
  hotels_booked: "Hotels Booked",
  transport_booked: "Transport Booked",
  activities_booked: "Activities Booked",
  vouchers_issued: "Vouchers Issued",
  client_briefed: "Client Briefed",
  trip_active: "Trip Active",
  trip_completed: "Trip Completed",
};

export const CHECKLIST_ITEMS = [
  "visa",
  "insurance",
  "hotels",
  "transport",
  "activities",
  "documents",
];

export const TASK_COLUMNS = ["todo", "in_progress", "blocked", "done"] as const;
export const TASK_COL_LABEL: Record<string, string> = {
  todo: "To Do",
  in_progress: "In Progress",
  blocked: "Blocked",
  done: "Done",
};
export const TASK_PRIORITIES = ["critical", "high", "medium", "low"];

export function priorityColor(p: string): "red" | "amber" | "blue" | "gray" {
  return p === "critical"
    ? "red"
    : p === "high"
      ? "amber"
      : p === "medium"
        ? "blue"
        : "gray";
}
