import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  loadAdminEarnings,
  loadAdminSettlements,
  loadSellerEarnings,
  markSettlementPaid,
  prepareSettlement,
  sendSettlementEmail,
  settlementErrorMessage,
  settlementInvoiceUrl,
  type AdminEarningsSummary,
  type EarningsDetailRecord,
  type EarningsRow,
  type SettlementRecord,
} from "../../../services/settlementEarningsApi";
import "../../../styles/settlement-earnings.css";

const currentMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
};
const money = (value: unknown) => `₹${Number(value || 0).toFixed(2)}`;
const title = (value: unknown) => String(value || "").replace(/_/g, " ").replace(/\b\w/g, character => character.toUpperCase());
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
function redirectOnAuth(error: unknown, next: string, navigate: ReturnType<typeof useNavigate>) {
  if (Number((error as { status?: number }).status || 0) !== 401) return false;
  navigate(`/react/login?next=${encodeURIComponent(next)}`, { replace: true });
  return true;
}
function Stat({ label, value }: { label: string; value: string | number }) {
  return <article className="settlement-stat tone-green"><span>{label}</span><strong>{value}</strong></article>;
}
function ProviderRecords({ rows }: { rows: EarningsDetailRecord[] }) {
  return <div className="settlement-table-wrap"><table className="settlement-table colorful detail-report">
    <thead><tr><th>Service booking</th><th>Completed</th><th>Payment</th><th>Gross</th><th>Commission</th><th>Net earning</th></tr></thead>
    <tbody>{rows.map(row => <tr key={row.record_id}>
      <td><strong>{row.booking_number || row.order_number || row.record_id}</strong></td>
      <td>{formatDate(row.completed_at)}</td>
      <td><span className="settlement-chip purple">{title(row.payment_method || row.payment_status || "Paid")}</span></td>
      <td>{money(row.gross_amount)}</td>
      <td>{money(row.commission_amount)}<small>{Number(row.commission_percent || 0).toFixed(2)}%</small></td>
      <td><strong>{money(row.net_amount)}</strong></td>
    </tr>)}
    {!rows.length && <tr><td colSpan={6} className="settlement-empty-cell">No unsettled completed service records for this month.</td></tr>}</tbody>
  </table></div>;
}
function SettlementHistory({ rows }: { rows: SettlementRecord[] }) {
  if (!rows.length) return <p className="settlement-muted">No provider settlement invoice has been generated in this month.</p>;
  return <div className="settlement-table-wrap"><table className="settlement-table colorful">
    <thead><tr><th>Settlement</th><th>Range</th><th>Gross</th><th>Commission</th><th>Net</th><th>Status</th><th>Invoice</th></tr></thead>
    <tbody>{rows.map(row => <tr key={row.id}>
      <td><strong>{row.settlement_number || row.id}</strong><small>{row.payment_reference || "No payment reference"}</small></td>
      <td>{row.range_start || row.period} → {row.range_end || row.period}</td>
      <td>{money(row.gross_amount)}</td><td>{money(row.commission_amount)}</td><td><strong>{money(row.net_amount)}</strong></td>
      <td><span className={`settlement-status ${row.status}`}>{title(row.status)}</span></td>
      <td><a className="settlement-button mini secondary" href={settlementInvoiceUrl(row.id)} target="_blank" rel="noreferrer">Invoice</a></td>
    </tr>)}</tbody>
  </table></div>;
}

export function AdminEarningsPage() {
  const navigate = useNavigate();
  const [period, setPeriod] = useState(currentMonth());
  const [providerId, setProviderId] = useState("all");
  const [summary, setSummary] = useState<AdminEarningsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setLoading(true);
    void loadAdminEarnings(period)
      .then(result => { if (active) setSummary(result.summary); })
      .catch(requestError => {
        if (active && !redirectOnAuth(requestError, "/admin/earnings", navigate)) setError(settlementErrorMessage(requestError, "Unable to load provider earnings."));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [navigate, period]);
  const providerRows = summary?.seller_rows || [];
  const visible = providerId === "all" ? providerRows : providerRows.filter(row => row.payee_id === providerId);
  const totals = useMemo(() => visible.reduce((sum, row) => ({
    gross: sum.gross + Number(row.gross_amount || 0),
    commission: sum.commission + Number(row.commission_amount || 0),
    net: sum.net + Number(row.net_amount || 0),
    records: sum.records + Number(row.record_count || 0),
  }), { gross: 0, commission: 0, net: 0, records: 0 }), [visible]);
  return <main className="settlement-page"><div className="settlement-container">
    <section className="settlement-heading finance-hero"><div><span className="settlement-eyebrow">Admin finance</span><h1>Provider Earnings Report</h1><p>Review generated service value, QuikPro commission, and unsettled provider balances.</p></div><div className="settlement-actions"><Link className="settlement-button primary" to="/admin/payments/sellers">Provider payments</Link><Link className="settlement-button secondary" to="/admin/settlement-schedules">Payment schedules</Link><Link className="settlement-button secondary" to="/admin/seller-commissions">Provider commission</Link></div></section>
    {error && <div className="settlement-notice error">{error}</div>}
    <section className="settlement-card filter-card"><div className="settlement-form-grid"><label className="settlement-field"><span>Month</span><input type="month" value={period} onChange={event => setPeriod(event.target.value)} /></label><label className="settlement-field"><span>Provider</span><select value={providerId} onChange={event => setProviderId(event.target.value)}><option value="all">All providers</option>{providerRows.map(row => <option key={row.payee_id} value={row.payee_id}>{row.payee_name}</option>)}</select></label></div></section>
    {loading || !summary ? <section className="settlement-card">Loading provider earnings…</section> : <>
      <section className="settlement-grid settlement-card report-stats"><Stat label="Service value" value={money(totals.gross)} /><Stat label="QuikPro commission" value={money(totals.commission)} /><Stat label="Provider net payable" value={money(totals.net)} /><Stat label="Completed records" value={totals.records} /></section>
      <section className="settlement-card"><div className="settlement-section-heading"><div><h2>Provider-wise earnings</h2><p>Commission is managed from Provider Commission Management.</p></div></div><div className="settlement-table-wrap"><table className="settlement-table colorful"><thead><tr><th>Provider</th><th>Bookings</th><th>Generated</th><th>Commission %</th><th>QuikPro commission</th><th>Net payable</th><th>Next settlement</th></tr></thead><tbody>
        {visible.map(row => <tr key={row.payee_id}><td><strong>{row.payee_name}</strong><small>{row.payee_email}</small></td><td>{row.record_count}</td><td>{money(row.gross_amount)}</td><td>{Number(row.commission_percent || 0).toFixed(2)}%</td><td>{money(row.commission_amount)}</td><td><strong>{money(row.net_amount)}</strong></td><td>{row.schedule?.next_settlement_date || "—"}<small>{row.schedule?.cadence_label}</small></td></tr>)}
        {!visible.length && <tr><td colSpan={7} className="settlement-empty-cell">No unsettled provider records found.</td></tr>}
      </tbody></table></div></section>
    </>}
  </div></main>;
}

export function AdminSellerSettlementsPage() {
  const navigate = useNavigate();
  const [period, setPeriod] = useState(currentMonth());
  const [rows, setRows] = useState<EarningsRow[]>([]);
  const [csrfToken, setCsrfToken] = useState("");
  const [working, setWorking] = useState("");
  const [references, setReferences] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      const result = await loadAdminSettlements("seller", period);
      setRows(result.rows || []);
      setCsrfToken(result.csrf_token || "");
    } catch (requestError) {
      if (!redirectOnAuth(requestError, "/admin/settlements/sellers", navigate)) setError(settlementErrorMessage(requestError, "Unable to load provider settlements."));
    }
  }, [navigate, period]);
  useEffect(() => { void load(); }, [load]);
  async function prepare(row: EarningsRow) {
    setWorking(`prepare-${row.payee_id}`);
    try { const result = await prepareSettlement("seller", row.payee_id, period, csrfToken); setNotice(result.message); await load(); }
    catch (requestError) { setError(settlementErrorMessage(requestError, "Unable to prepare settlement.")); }
    finally { setWorking(""); }
  }
  async function paid(row: EarningsRow) {
    if (!row.settlement) return;
    const reference = String(references[row.settlement.id] || "").trim();
    if (!reference) { setError("Enter the payment reference before marking paid."); return; }
    setWorking(`paid-${row.settlement.id}`);
    try { const result = await markSettlementPaid(row.settlement.id, reference, csrfToken); setNotice(result.message); await load(); }
    catch (requestError) { setError(settlementErrorMessage(requestError, "Unable to mark settlement paid.")); }
    finally { setWorking(""); }
  }
  async function email(row: EarningsRow) {
    if (!row.settlement) return;
    setWorking(`email-${row.settlement.id}`);
    try { const result = await sendSettlementEmail(row.settlement.id, csrfToken); setNotice(result.message); await load(); }
    catch (requestError) { setError(settlementErrorMessage(requestError, "Unable to email settlement.")); }
    finally { setWorking(""); }
  }
  return <main className="settlement-page"><div className="settlement-container">
    <section className="settlement-heading"><div><span className="settlement-eyebrow">Admin settlement</span><h1>Provider Settlements</h1><p>Prepare new unsettled service records, record payment references, and retain invoice history.</p></div><div className="settlement-actions"><Link className="settlement-button primary" to="/admin/settlement-schedules">Schedules & custom settlement</Link><Link className="settlement-button secondary" to="/admin/earnings">Provider earnings</Link></div></section>
    {notice && <div className="settlement-notice success">{notice}</div>}{error && <div className="settlement-notice error">{error}</div>}
    <section className="settlement-card"><label className="settlement-field"><span>Month</span><input type="month" value={period} onChange={event => setPeriod(event.target.value)} /></label></section>
    <section className="settlement-card"><div className="settlement-table-wrap"><table className="settlement-table colorful"><thead><tr><th>Provider</th><th>Schedule</th><th>Bookings</th><th>Gross</th><th>Commission</th><th>Net</th><th>Settlement action</th></tr></thead><tbody>
      {rows.map(row => <tr key={row.payee_id}><td><strong>{row.payee_name}</strong><small>{row.payee_email}</small></td><td>{row.schedule?.cadence_label || "Monthly"}<small>Next: {row.schedule?.next_settlement_date || "—"}</small></td><td>{row.record_count}</td><td>{money(row.gross_amount)}</td><td>{money(row.commission_amount)}<small>{Number(row.commission_percent || 0).toFixed(2)}%</small></td><td><strong>{money(row.net_amount)}</strong></td><td>
        {row.settlement ? <div className="settlement-row-actions"><span className={`settlement-status ${row.settlement.status}`}>{title(row.settlement.status)}</span><a className="settlement-button mini secondary" href={settlementInvoiceUrl(row.settlement.id)} target="_blank" rel="noreferrer">Invoice</a><button className="settlement-button mini secondary" onClick={() => void email(row)} disabled={Boolean(working)}>Email</button>{row.settlement.status !== "paid" && <><input className="settlement-inline-input" placeholder="Payment reference" value={references[row.settlement.id] || ""} onChange={event => setReferences(current => ({ ...current, [row.settlement!.id]: event.target.value }))} /><button className="settlement-button mini primary" onClick={() => void paid(row)} disabled={Boolean(working)}>Mark paid</button></>}</div>
          : <button className="settlement-button mini primary" onClick={() => void prepare(row)} disabled={Boolean(working) || row.record_count <= 0}>{working === `prepare-${row.payee_id}` ? "Preparing…" : "Prepare"}</button>}
      </td></tr>)}
      {!rows.length && <tr><td colSpan={7} className="settlement-empty-cell">No provider settlements found.</td></tr>}
    </tbody></table></div></section>
  </div></main>;
}

export function SellerEarningsPage() {
  const navigate = useNavigate();
  const [period, setPeriod] = useState(currentMonth());
  const [row, setRow] = useState<EarningsRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setLoading(true);
    void loadSellerEarnings(period)
      .then(result => { if (active) setRow(result.earnings); })
      .catch(requestError => {
        if (active && !redirectOnAuth(requestError, "/seller/earnings", navigate)) setError(settlementErrorMessage(requestError, "Unable to load earnings."));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [navigate, period]);
  return <main className="settlement-page"><div className="settlement-container">
    <section className="settlement-heading seller-report-hero"><div><span className="settlement-eyebrow">Provider finance</span><h1>Service Earnings Report</h1><p>Review completed paid service bookings, QuikPro commission, and your final payable amount.</p></div><div className="settlement-actions"><Link className="settlement-button primary" to="/seller/payment-records">Payment records</Link><Link className="settlement-button secondary" to="/seller/payment-schedule">Payment schedule</Link><Link className="settlement-button secondary" to="/seller/services">Provider workspace</Link></div></section>
    {error && <div className="settlement-notice error">{error}</div>}
    <section className="settlement-card"><label className="settlement-field"><span>Report month</span><input type="month" value={period} onChange={event => setPeriod(event.target.value)} /></label></section>
    {loading || !row ? <section className="settlement-card">Loading…</section> : <>
      <section className="settlement-grid settlement-card report-stats"><Stat label="Generated from services" value={money(row.gross_amount)} /><Stat label={`Commission (${Number(row.commission_percent || 0).toFixed(2)}%)`} value={money(row.commission_amount)} /><Stat label="Current amount payable" value={money(row.net_amount)} /><Stat label="New unsettled records" value={row.record_count} /></section>
      <section className="settlement-card"><div className="settlement-section-heading"><div><h2>Detailed service payment records</h2><p>Settled records remain available below in settlement history.</p></div><span className="settlement-chip green">Next: {row.schedule?.next_settlement_date || "—"}</span></div><ProviderRecords rows={row.records || []} /></section>
      <section className="settlement-card"><h2>Settlement history & invoices</h2><p className="settlement-muted">Invoices are issued by QuikPro.</p><SettlementHistory rows={row.settlement_history || []} /></section>
    </>}
  </div></main>;
}
