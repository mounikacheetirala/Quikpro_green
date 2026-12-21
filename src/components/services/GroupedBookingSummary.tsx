import { bookingTotals, isOpenOrder, orderStatus, type BookingGroup } from "../../services/serviceBookingGroups";
import "../../styles/grouped-service-bookings.css";

export const groupedMoney = (amount?: number | null) => amount == null ? "Not recorded" : `₹${(amount / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export function GroupedBookingSummary({ order, statusOverride }: { order: BookingGroup; statusOverride?: string }) {
  const totals = bookingTotals(order.services);
  const completed = order.services.filter(service => service.status === "completed").length;
  const modes = [...new Set(order.services.map(service => service.payment_mode).filter(Boolean))];
  const mode = modes.length !== 1 ? (modes.length ? "Mixed payment methods" : "Payment summary") : modes[0] === "partial" ? "Partial payment" : modes[0] === "location" ? "Pay at location" : "Full pay online";
  return <>
    <header className="qgb-order-header"><div><small>Order #{order.id.slice(0, 8).toUpperCase()}</small><h2>{order.services.length} {order.services.length === 1 ? "service" : "services"}</h2><span>{completed} of {order.services.length} completed</span></div><span className="qgb-order-status">{statusOverride || orderStatus(order)}</span></header>
    <div className="qgb-totals" aria-label="Order payment summary">
      <div className="qgb-total-heading"><strong>{mode}</strong><small>Recorded amounts for {order.services.length} {order.services.length === 1 ? "service" : "services"} shown</small></div>
      <div><small>Service total</small><strong>{groupedMoney(totals.amount)}</strong></div>
      <div><small>Online paid</small><strong>{groupedMoney(totals.online)}</strong></div>
      <div><small>Received at location</small><strong>{groupedMoney(totals.location)}</strong></div>
      <div><small>Recorded balance</small><strong>{groupedMoney(totals.balance)}</strong></div>
      {totals.unknown > 0 && <small className="qgb-total-note">{totals.unknown} service amount(s) not recorded; totals cover known amounts only.</small>}
      {order.services.some(service => ["declined", "cancelled"].includes(service.status)) && <small className="qgb-total-note">Includes declined/cancelled services. Check individual payment records for any refund or adjustment.</small>}
      {!isOpenOrder(order) && totals.balance > 0 && <small className="qgb-total-note">Closed order with a recorded balance. Contact support or admin for payment resolution.</small>}
    </div>
  </>;
}
