import type { ServiceBooking } from "./serviceMarketplaceApi";

export type BookingGroup<T extends ServiceBooking = ServiceBooking> = { id: string; services: T[] };
export const isClosedService = (service: ServiceBooking) => ["completed", "declined", "cancelled"].includes(service.status);
export const isOpenOrder = (order: BookingGroup) => order.services.some(service => !isClosedService(service));
export const isCompletedOrder = (order: BookingGroup) => order.services.every(service => service.status === "completed");
export const orderStatus = (order: BookingGroup) => isCompletedOrder(order) ? "Completed" : !isOpenOrder(order) ? "Closed with changes" : order.services.every(service => service.status === "requested") ? "Awaiting acceptance" : "In progress / upcoming";

function groupBy<T extends ServiceBooking>(services: readonly T[], getKey: (service: T) => string): BookingGroup<T>[] {
  const groups = new Map<string, T[]>();
  for (const service of services) {
    const key = getKey(service);
    const group = groups.get(key);
    if (group) group.push(service); else groups.set(key, [service]);
  }
  return Array.from(groups, ([id, rows]) => ({ id, services: rows.sort((a,b) => (a.appointment_at || "").localeCompare(b.appointment_at || "") || a.id.localeCompare(b.id)) }));
}

// A checkout is the order. Legacy bookings without a checkout remain independent.
// The customer/provider scope is already enforced by the server's booking API.
export function groupServiceOrders<T extends ServiceBooking>(services: readonly T[]): BookingGroup<T>[] {
  return groupBy(services, service => service.checkout_id || service.id);
}

// The API's visit_group preserves explicit schedule overrides. Use it instead of
// the transient batch_id for closed rows so declined/cancelled services stay in
// their original provider visit. Reassignments naturally create a new provider visit.
export function groupOrderVisits<T extends ServiceBooking>(services: readonly T[]): BookingGroup<T>[] {
  return groupBy(services, service => service.checkout_id
    ? service.visit_group != null
      ? JSON.stringify([service.checkout_id, service.provider_id, service.visit_group])
      : service.batch_id || service.id
    : service.id);
}

export function bookingTotals(services: readonly ServiceBooking[]) {
  const totals = { amount: 0, online: 0, location: 0, balance: 0, unknown: 0 };
  for (const service of services) {
    if (service.amount_paise == null) { totals.unknown++; continue; }
    const online = service.online_paid_paise ?? (service.payment_status === "paid" ? service.amount_paise : 0);
    const location = service.location_paid_paise ?? 0;
    totals.amount += service.amount_paise;
    totals.online += online;
    totals.location += location;
    totals.balance += service.balance_paise ?? Math.max(0, service.amount_paise - online - location);
  }
  return totals;
}

// Shared actions advance only the services at the matching previous stage.
// Completed, declined and cancelled rows remain unchanged. A late acceptance
// can catch up without moving any already-progressed service backwards.
export const visitActionSteps = [
  { previous: "requested", status: "accepted", label: "Accept all pending services" },
  { previous: "accepted", status: "on_the_way", label: "On the way" },
  { previous: "on_the_way", status: "arrived", label: "Arrived at location" },
  { previous: "arrived", status: "in_progress", label: "Start work" },
] as const;
export function visitActions(visit: BookingGroup) {
  const actions = visitActionSteps.map(step => ({ ...step, ids: visit.services.filter(job => job.status === step.previous).map(job => job.id) })).filter(step => step.ids.length > 0);
  // Acceptance is optional; do not block travel for accepted services if others
  // still await a decision. Present the earliest outstanding travel step only.
  return [actions.find(step => step.status === "accepted"), actions.find(step => step.status !== "accepted")].filter((step): step is NonNullable<typeof step> => Boolean(step));
}
export function visitStatus(visit: BookingGroup): string {
  const open = visit.services.filter(job => !isClosedService(job));
  if (!open.length) return visit.services.every(job => job.status === "completed") ? "Completed" : "Closed with changes";
  const stages = [...new Set(open.map(job => job.status))];
  const labels: Record<string, string> = {requested: "Awaiting acceptance", accepted: "Accepted", on_the_way: "On the way", arrived: "Arrived at location", in_progress: "Work in progress"};
  return stages.length === 1 ? (labels[stages[0]] || stages[0]) : "Mixed service progress";
}

// Admin keeps declined orders in the operational queue until resolved. A
// filter selects complete orders, never hides siblings or changes visit scope.
export function adminOrderMatches(order: BookingGroup, view: "current" | "past" | "requests" | "complaints", status: string, providerId: string, requestIds: ReadonlySet<string>, complaintIds: ReadonlySet<string>): boolean {
  const past = order.services.every(job => ["completed", "cancelled"].includes(job.status));
  if (view === "requests" && !order.services.some(job => requestIds.has(job.id))) return false;
  if (view === "complaints" && !order.services.some(job => complaintIds.has(job.id))) return false;
  if ((view === "past" && !past) || (view === "current" && past)) return false;
  return order.services.some(job => (providerId === "all" || job.provider_id === providerId) &&
    (view === "requests" || view === "complaints" || status === "all" || job.status === status));
}
