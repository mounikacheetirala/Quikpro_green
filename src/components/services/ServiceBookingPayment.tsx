import type { ServiceBooking } from "../../services/serviceMarketplaceApi";
const money = (amount: number) => `₹${(amount / 100).toLocaleString("en-IN", {maximumFractionDigits: 2})}`;
export function ServiceBookingPayment({ booking }: { booking: ServiceBooking }) {
  if (booking.amount_paise == null) return <p>Payment amount not recorded.</p>;
  const online = booking.online_paid_paise ?? (booking.payment_status === "paid" ? booking.amount_paise : 0);
  const collected = booking.location_paid_paise ?? 0;
  const due = booking.balance_paise ?? Math.max(0, booking.amount_paise - online - collected);
  return <div style={{padding:"10px 0",fontSize:"0.9rem"}}><strong>{booking.payment_mode === "partial" ? "Partial payment" : booking.payment_mode === "location" ? "Pay at location" : "Full pay online"} · {due ? (online + collected ? "Partially paid" : "Payment pending") : "Paid"}</strong><p style={{margin:"4px 0"}}>Total: {money(booking.amount_paise)} · Online paid: {money(online)} · Location received: {money(collected)}</p><strong>Balance at location: {money(due)}</strong></div>;
}
