import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  loadSellerPaymentRecords,
  settlementErrorMessage,
  settlementInvoiceUrl,
  type PaymentRecordRow,
  type SelfPaymentRecordsSummary,
} from "../../../services/settlementEarningsApi";
import "../../../styles/settlement-earnings.css";

const currentMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
};
const money = (value: unknown) => `₹${Number(value || 0).toFixed(2)}`;
const title = (value: unknown) => String(value || "").replace(/_/g, " ").replace(/\b\w/g, letter => letter.toUpperCase());
const formatDate = (value: unknown) => {
  const text = String(value || "").trim();
  if (!text) return "—";
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? text : new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: text.includes("T") ? "short" : undefined,
    timeZone: "Asia/Kolkata",
  }).format(date);
};

function ProviderPaymentRow({ row }: { row: PaymentRecordRow }) {
  const statusClass = row.payment_record_status === "paid"
    ? "green"
    : row.payment_record_status === "processing" ? "purple" : "amber";
  return <tr>
    <td><strong>{row.booking_number || row.order_number || row.record_id}</strong></td>
    <td>{formatDate(row.completed_at)}</td>
    <td><span className={`settlement-chip ${row.payment_status === "paid" ? "green" : "amber"}`}>{title(row.payment_status || "pending")}</span><small>{title(row.payment_method)}</small></td>
    <td><strong>{money(row.gross_amount)}</strong></td>
    <td><strong>{money(row.commission_amount)}</strong><small>{Number(row.commission_percent || 0).toFixed(2)}%</small></td>
    <td><strong className="payment-record-net">{money(row.net_amount)}</strong></td>
    <td><span className={`settlement-chip ${statusClass}`}>{title(row.payment_record_status)}</span>{row.settlement_number && <small>{row.settlement_number}</small>}</td>
    <td><strong>{row.payment_reference || "—"}</strong></td>
    <td>{formatDate(row.paid_at)}</td>
    <td>{row.settlement_id
      ? <a className="settlement-button mini secondary" href={settlementInvoiceUrl(row.settlement_id)} target="_blank" rel="noreferrer">Invoice</a>
      : <span className="settlement-muted">Not generated</span>}</td>
  </tr>;
}

export function SellerPaymentRecordsPage() {
  const navigate = useNavigate();
  const [period, setPeriod] = useState(currentMonth());
  const [status, setStatus] = useState<"all" | "paid" | "processing" | "pending">("all");
  const [search, setSearch] = useState("");
  const [data, setData] = useState<SelfPaymentRecordsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    void loadSellerPaymentRecords(period)
      .then(result => { if (active) setData(result.payment_records); })
      .catch(requestError => {
        if (!active) return;
        if (Number((requestError as { status?: number }).status || 0) === 401) {
          navigate("/react/login?next=%2Fseller%2Fpayment-records", { replace: true });
          return;
        }
        setError(settlementErrorMessage(requestError, "Unable to load payment records."));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [navigate, period]);

  const rows = useMemo(() => (data?.records || []).filter(row => {
    if (status !== "all" && row.payment_record_status !== status) return false;
    const query = search.trim().toLowerCase();
    if (!query) return true;
    return [row.booking_number, row.order_number, row.payment_reference, row.settlement_number]
      .join(" ").toLowerCase().includes(query);
  }), [data, search, status]);
  const totals = useMemo(() => rows.reduce((sum, row) => ({
    gross: sum.gross + Number(row.gross_amount || 0),
    commission: sum.commission + Number(row.commission_amount || 0),
    net: sum.net + Number(row.net_amount || 0),
    paid: sum.paid + (row.payment_record_status === "paid" ? Number(row.net_amount || 0) : 0),
  }), { gross: 0, commission: 0, net: 0, paid: 0 }), [rows]);

  return <main className="settlement-page self-payment-records-page"><div className="settlement-container">
    <section className="settlement-heading seller-payment-records-hero">
      <div><span className="settlement-eyebrow">Provider finance</span><h1>Provider Payment Records</h1><p>Track completed service bookings, commission deductions, final earnings, settlement status, payment references, and invoices.</p></div>
      <div className="settlement-actions"><Link className="settlement-button primary" to="/seller/earnings">Current earnings</Link><Link className="settlement-button secondary" to="/seller/payment-schedule">Payment schedule</Link><Link className="settlement-button secondary" to="/seller/services">Provider workspace</Link></div>
    </section>
    {error && <div className="settlement-notice error">{error}</div>}
    <section className="settlement-card payment-records-filter-card"><div className="payment-records-filter-grid">
      <label className="settlement-field"><span>Report month</span><input type="month" value={period} onChange={event => setPeriod(event.target.value)} /></label>
      <label className="settlement-field"><span>Payment status</span><select value={status} onChange={event => setStatus(event.target.value as typeof status)}><option value="all">All records</option><option value="paid">Paid</option><option value="processing">Processing</option><option value="pending">Pending</option></select></label>
      <label className="settlement-field payment-record-search"><span>Search</span><input type="search" value={search} placeholder="Booking or payment reference" onChange={event => setSearch(event.target.value)} /></label>
    </div></section>
    {loading || !data ? <section className="settlement-card">Loading payment records…</section> : <>
      <section className="payment-record-kpi-grid">
        <article className="payment-record-kpi gross"><span>Services generated</span><strong>{money(totals.gross)}</strong></article>
        <article className="payment-record-kpi commission"><span>Commission deducted</span><strong>{money(totals.commission)}</strong></article>
        <article className="payment-record-kpi net"><span>Final earnings</span><strong>{money(totals.net)}</strong></article>
        <article className="payment-record-kpi paid"><span>Already paid</span><strong>{money(totals.paid)}</strong></article>
      </section>
      <section className="settlement-card payment-record-table-card"><div className="settlement-section-heading"><div><h2>Booking payment records</h2><p>Paid records remain available for payment-reference and invoice history.</p></div><span className="settlement-chip green">QuikPro</span></div>
        <div className="settlement-table-wrap payment-record-table-wrap"><table className="settlement-table colorful payment-record-table"><thead><tr><th>Service booking</th><th>Completed</th><th>Customer payment</th><th>Generated amount</th><th>Commission</th><th>Final earning</th><th>Settlement</th><th>Payment reference</th><th>Paid at</th><th>Invoice</th></tr></thead><tbody>
          {rows.map(row => <ProviderPaymentRow key={row.record_id} row={row} />)}
          {!rows.length && <tr><td colSpan={10} className="settlement-empty-cell">No provider payment records match the selected filters.</td></tr>}
        </tbody></table></div>
      </section>
    </>}
  </div></main>;
}
