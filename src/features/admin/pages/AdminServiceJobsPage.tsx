import { GroupedBookingSummary } from "../../../components/services/GroupedBookingSummary";
import { groupServiceOrders, groupOrderVisits, adminOrderMatches, visitActions, visitStatus, type BookingGroup } from "../../../services/serviceBookingGroups";
import { ServiceBookingPayment } from "../../../components/services/ServiceBookingPayment";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { serviceRequest, type ServiceBooking } from "../../../services/serviceMarketplaceApi";
import type { BookingComplaint } from "../../../components/services/ServiceBookingComplaint";
import { adminServiceApi } from "../../../services/adminServiceCatalogApi";
import { useInterval } from "../../../hooks";
import { isCustomerRole } from "../../../lib/jwtAuth";
import "../../../styles/core-admin.css";
import "../../../styles/service-admin-theme.css";
import "../../../styles/service-admin-overview.css";

interface TimeRequest { id: string; booking_id: string; service_name: string; status: string; requested_at: string; reason: string; requester_id?: string; }
interface ProviderChoice {
  id: string; name: string; status: string; verification_status: string;
  service_item_ids: string[]; service_accepting_bookings?: boolean;
}
const dateStr = (value?: string | null) => value ? new Date(value).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }) : "Not specified";
const money = (paise?: number | null) => `₹${((paise || 0) / 100).toLocaleString("en-IN")}`;

/** Admin-owned job allocation. Reassignment preserves customer and payment records. */
export function AdminServiceJobsPage({ initialView = "current" }: { initialView?: "current" | "past" | "requests" | "complaints" }) {
  const navigate = useNavigate();
  const [validationBaseline] = useState(Date.now);
  const [bookings, setBookings] = useState<ServiceBooking[]>([]);
  const [providers, setProviders] = useState<ProviderChoice[]>([]);
  const [csrf, setCsrf] = useState("");
  const [canAdminClose, setCanAdminClose] = useState(false);
  const [history, setHistory] = useState<Record<string,{action:string;to_status?:string;note?:string;created_at:string}[]>>({});
  const [timeRequests, setTimeRequests] = useState<TimeRequest[]>([]);
  const [complaints, setComplaints] = useState<BookingComplaint[]>([]);
  const [adminStatuses, setAdminStatuses] = useState<Record<string, string>>({});
  const [status, setStatus] = useState("all");
  const [providerFilter, setProviderFilter] = useState("all");
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [newTimes, setNewTimes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    try {
      const [jobs, people, changes, reports] = await Promise.all([
        serviceRequest<{ bookings: ServiceBooking[]; csrf_token: string; can_admin_close?: boolean }>("/react/api/services/bookings"),
        serviceRequest<{ providers: ProviderChoice[] }>(`${adminServiceApi}/providers`),
        serviceRequest<{ requests: TimeRequest[] }>("/react/api/services/booking-time-requests"),
        serviceRequest<{ complaints: BookingComplaint[] }>("/react/api/services/complaints"),
      ]);
      setBookings(jobs.bookings); setCanAdminClose(Boolean(jobs.can_admin_close)); setProviders(people.providers); setTimeRequests(changes.requests); setComplaints(reports.complaints || []); setCsrf(jobs.csrf_token);
    } catch (error) {
      const text = error instanceof Error ? error.message : "Unable to load service bookings.";
      if (/sign in|access denied/i.test(text)) navigate("/react/login?next=%2Fadmin%2Fservices%2Fjobs", { replace: true });
      else setNotice(text);
    } finally { setLoading(false); }
  }, [navigate]);
  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => { setStatus("all"); }, [initialView]);
  useInterval(() => {
    if (document.visibilityState === "visible") void reload();
  }, 20_000);
  const pendingRequests = useMemo(() => timeRequests.filter(req => req.status === "pending"), [timeRequests]);
  const openComplaints = useMemo(() => complaints.filter(c => c.status === "open" || c.status === "in_progress"), [complaints]);
  // Filter whole orders, not individual services: mixed completed/declined/open
  // rows remain together. A declined service still needs admin attention.
  const list = useMemo(() => {
    const requestIds = new Set(pendingRequests.map(req => req.booking_id));
    const complaintIds = new Set(complaints.map(report => report.booking_id));
    return groupServiceOrders(bookings).filter(order => adminOrderMatches(order, initialView, status, providerFilter, requestIds, complaintIds));
  }, [bookings, complaints, initialView, pendingRequests, providerFilter, status]);
  const providerOptions = useMemo(() => [...new Map(bookings.map(job => [job.provider_id, job.provider_name || job.provider_id])).entries()].sort((a,b) => a[1].localeCompare(b[1])), [bookings]);
  async function updateVisit(visit: BookingGroup, action: ReturnType<typeof visitActions>[number]) {
    const reason = window.prompt(`Reason for ${action.label.toLowerCase()} for ${action.ids.length} service(s) (minimum 10 characters):`) || "";
    if (reason.trim().length < 10) return;
    const anchor = visit.services.find(job => job.id === action.ids[0]);
    if (!anchor) return;
    setBusy(`visit:${visit.id}`); setNotice("");
    try {
      const result = await serviceRequest<{message:string}>(`${adminServiceApi}/visits/status`, csrf, {
        booking_id: anchor.id, booking_ids: action.ids, provider_id: anchor.provider_id,
        ...(anchor.visit_group == null ? {} : {visit_group: anchor.visit_group}),
        status: action.status, reason: reason.trim(),
      });
      setNotice(result.message); await reload();
    } catch (e) { setNotice(e instanceof Error ? e.message : "Unable to update visit status."); await reload(); }
    finally { setBusy(""); }
  }
  async function reviewComplaint(id: string, status: "in_progress" | "resolved" | "closed") {
    const response = window.prompt(`Response for complaint (${status.replaceAll("_", " ")}), visible to the requester (minimum 10 characters):`) || "";
    if (response.trim().length < 10) return;
    setBusy(id); setNotice("");
    try {
      const result = await serviceRequest<{ message: string }>(`${adminServiceApi}/complaints/${encodeURIComponent(id)}/review`, csrf, { status, response: response.trim() });
      setNotice(result.message); await reload();
    } catch (error) { setNotice(error instanceof Error ? error.message : "Unable to update complaint."); }
    finally { setBusy(""); }
  }
  async function reassign(event: FormEvent<HTMLFormElement>, booking: ServiceBooking) {
    event.preventDefault();
    const providerId = selected[booking.id];
    const reason = reasons[booking.id]?.trim() || "";
    const onSite = ["arrived", "in_progress"].includes(booking.status);
    const needsNewTime = onSite || (booking.status === "declined" && (!booking.appointment_at || new Date(booking.appointment_at).getTime() <= Date.now()));
    const replacementTime = newTimes[booking.id];
    if (needsNewTime && (!replacementTime || new Date(replacementTime).getTime() < Date.now() + 10 * 60_000)) {
      setNotice("Choose a new future appointment for on-site reassignment."); return;
    }
    if (!providerId || reason.length < 10 || !window.confirm("Reassign this booking to a different professional? The new professional will need to accept it.")) return;
    setBusy(booking.id); setNotice("");
    try {
      const result = await serviceRequest<{ message: string }>(`${adminServiceApi}/bookings/${encodeURIComponent(booking.id)}/reassign`, csrf, { provider_id: providerId, reason, ...(replacementTime ? { appointment_at: new Date(replacementTime).toISOString() } : {}) });
      setNotice(result.message); await reload();
    } catch (error) { setNotice(error instanceof Error ? error.message : "Unable to reassign booking."); }
    finally { setBusy(""); }
  }
  async function reviewTime(requestId: string, decision: "approved" | "rejected") {
    const reason = window.prompt(`Reason for ${decision === "approved" ? "approving" : "rejecting"} this appointment change:`) || "";
    if (reason.trim().length < 10) return;
    setBusy(requestId); setNotice("");
    try {
      const result = await serviceRequest<{ message: string }>(`${adminServiceApi}/booking-time-requests/${encodeURIComponent(requestId)}/review`, csrf, { decision, reason });
      setNotice(result.message); await reload();
    } catch (e) { setNotice(e instanceof Error ? e.message : "Unable to review request."); }
    finally { setBusy(""); }
  }
  async function overrideStatus(bookingId: string, explicitStatus?: string) {
    const status = explicitStatus || adminStatuses[bookingId];
    const reason = window.prompt("Explain this visit status correction to the customer (minimum 10 characters):") || "";
    if (!status || reason.trim().length < 10) return;
    const job = bookings.find(b => b.id === bookingId);
    let payment = {};
    if (status === "completed") {
      if (!window.confirm("Close this booking without customer OTP as an administrator? This is audited.")) return;
      if (job?.balance_paise) {
        const received = window.confirm(`Has the outstanding ${money(job.balance_paise)} been received? OK = received; Cancel = not received.`);
        if (!received && !window.confirm("Close the service but leave the payment balance outstanding?")) return;
        payment = received ? {confirm_balance_received:true} : {leave_balance_due:true};
      }
    }
    setBusy(bookingId);
    try {
      const result = await serviceRequest<{ message: string }>(`${adminServiceApi}/bookings/${encodeURIComponent(bookingId)}/status`, csrf, { status, reason, ...payment });
      setNotice(result.message); await reload();
    } catch (e) { setNotice(e instanceof Error ? e.message : "Unable to update job status."); }
    finally { setBusy(""); }
  }
  async function showHistory(job: ServiceBooking) {
    try { const result = await serviceRequest<{events:{action:string;to_status?:string;note?:string;created_at:string}[]}>(`/react/api/services/bookings/${encodeURIComponent(job.id)}/history`); setHistory(old=>({...old,[job.id]:result.events})); }
    catch (e) { setNotice(e instanceof Error ? e.message : "Unable to load visit history."); }
  }
  async function recordLocationPayment(job: ServiceBooking) {
    if (!window.confirm(`Confirm receipt of ${money(job.balance_paise)} at the service location.`)) return;
    const reason = window.prompt("Payment receipt reference or reason (minimum 10 characters):") || "";
    if (reason.trim().length < 10) return;
    setBusy(job.id);
    try { const result = await serviceRequest<{message:string}>(`${adminServiceApi}/bookings/${encodeURIComponent(job.id)}/record-location-payment`,csrf,{confirm_balance_received:true,reason}); setNotice(result.message); await reload(); }
    catch (e) { setNotice(e instanceof Error ? e.message : "Unable to record payment."); }
    finally { setBusy(""); }
  }
  return <main className="ca-page ca-page-container sa-admin-page">
    <section className="ca-heading"><div><span className="ca-eyebrow">Home service operations</span><h1>{initialView === "past" ? "Past service orders" : initialView === "requests" ? "Appointment-change requests" : initialView === "complaints" ? "Booking complaints" : "Current service orders"}</h1>
      <p>Manage grouped orders by professional and scheduled visit. Update shared visit stages together; complete, decline or reassign individual services independently. Providers manage their own normal working hours.</p></div>
      <div className="ca-actions"><Link className="ca-button secondary" to="/admin">Dashboard</Link><Link className="ca-button secondary" to="/admin/services/providers">Providers</Link><Link className="ca-button secondary" to="/admin/services">Catalogue</Link></div></section>
    <nav className="sa-ops-tabs" aria-label="Service order views">
      <Link className={initialView === "current" ? "selected" : ""} to="/admin/services/jobs/current">Current bookings</Link>
      <Link className={initialView === "past" ? "selected" : ""} to="/admin/services/jobs/past">Past bookings</Link>
      <Link className={initialView === "requests" ? "selected" : ""} to="/admin/services/jobs/requests">Reschedule requests {pendingRequests.length > 0 && <span>{pendingRequests.length}</span>}</Link>
      <Link className={initialView === "complaints" ? "selected" : ""} to="/admin/services/jobs/complaints">Complaints {openComplaints.length > 0 && <span>{openComplaints.length}</span>}</Link>
    </nav>
    {notice && <p className="ca-alert info" role="status">{notice}</p>}
    <section className="ca-form-card" style={{marginBottom: 17}}><label>Filter by professional<select value={providerFilter} onChange={e => setProviderFilter(e.target.value)}><option value="all">All professionals</option>{providerOptions.map(([id,name]) => <option key={id} value={id}>{name}</option>)}</select><small>Matching orders are displayed in full, including services assigned to other professionals.</small></label></section>
    {initialView !== "requests" && initialView !== "complaints" && <section className="ca-form-card" style={{ marginBottom: 17 }}><label>Filter booking status <select value={status} onChange={e => setStatus(e.target.value)}>
      <option value="all">All statuses</option><option value="requested">Requested</option><option value="accepted">Accepted</option><option value="on_the_way">On the way</option><option value="arrived">Arrived</option><option value="in_progress">Work started</option><option value="completed">Completed</option><option value="declined">Declined</option><option value="cancelled">Cancelled</option>
    </select></label></section>}
    {(initialView === "requests" || initialView === "current") && pendingRequests.length > 0 && <section className="ca-catalog-card" style={{marginBottom: 18}}>
      <h2>Appointment change requests</h2>
      {pendingRequests.map(req => <div key={req.id} className="ca-form-card">
        <strong>{req.service_name}</strong><p>Current time: {dateStr(bookings.find(job => job.id === req.booking_id)?.appointment_at)} · Requested time: {dateStr(req.requested_at)}</p><p>Reason: {req.reason}</p>
        <div className="ca-actions"><button type="button" className="ca-button primary small" disabled={Boolean(busy)} onClick={() => void reviewTime(req.id, "approved")}>Approve time change</button>
          <button type="button" className="ca-button secondary small" disabled={Boolean(busy)} onClick={() => void reviewTime(req.id, "rejected")}>Reject</button></div></div>)}
    </section>}
    {loading ? <section className="ca-loading">Loading jobs…</section> : list.length === 0 ? <section className="ca-empty">No matching orders.</section> : <section className="qgb-orders">
      {list.map(order => <article className="qgb-order" key={order.id}>
        <GroupedBookingSummary order={order} statusOverride={order.services.some(job => job.status === "declined") ? "Declined service — review assignment" : undefined}/>
        <div><strong>Customer:</strong> {order.services[0].customer_name || "Customer"} <small>· Order ID: {order.id}</small></div>
        {groupOrderVisits(order.services).map((visit, index) => {
          const first = visit.services[0];
          const active = visit.services.find(job => job.contact_available);
          const directions = visit.services.find(job => job.directions_available);
          const actions = visitActions(visit);
          return <section key={visit.id} className="qgb-visit">
            <header className="qgb-visit-header">
              <h3>Visit {index + 1} · {first.provider_name || first.provider_id} · {visit.services.length} service(s)</h3>
              <p><strong>Address:</strong> {first.address}</p>
              <p><strong>First appointment:</strong> {dateStr(first.appointment_at)}</p>
              {active?.customer_phone && <p>Customer: <a href={`tel:${active.customer_phone}`}>{active.customer_phone}</a></p>}
              {active?.provider_phone && <p>Professional: <a href={`tel:${active.provider_phone}`}>{active.provider_phone}</a></p>}
              {directions && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(directions.address)}`} target="_blank" rel="noopener noreferrer">Get directions</a>}
            </header>
            <div className="qgb-visit-actions"><span className="qgb-visit-status">{visit.services.every(job => job.status === "declined") ? "Awaiting reassignment" : visitStatus(visit)}</span>
              {actions.length > 0 && <><strong>Common visit actions</strong><small>Applies only to eligible services in this provider visit. A reason is recorded in each service history.</small><div className="qgb-service-actions">{actions.map(action => <button key={action.status} type="button" className="ca-button primary small" disabled={Boolean(busy)} onClick={() => void updateVisit(visit, action)}>{busy === `visit:${visit.id}` ? "Updating…" : `${action.label} (${action.ids.length})`}</button>)}</div></>}
            </div>
            <div className="qgb-service-list">{visit.services.map(job => {
        const candidates = providers.filter(p => p.id !== job.provider_id && p.status === "approved"
          && p.verification_status === "COMPLETED" && p.service_accepting_bookings !== false
          && p.service_item_ids.includes(job.item_id));
        const hasOpenIssue = complaints.some(c => c.booking_id === job.id && ["open", "in_progress"].includes(c.status));
        const mayReassign = ["requested", "accepted", "on_the_way", "declined"].includes(job.status) ||
          (["arrived", "in_progress"].includes(job.status) && hasOpenIssue);
        return <div className="qgb-service-row" key={job.id}><div className="qgb-service-line"><div>
          <h4>{job.service_name}</h4><small>Service #{job.id.slice(0,8).toUpperCase()} · {dateStr(job.appointment_at)}</small>
          </div><div className="qgb-service-end"><strong>{money(job.amount_paise)}</strong><span className="qgb-visit-status">{job.status.replaceAll("_", " ")}</span></div></div>
          <div className="qgb-service-actions">
            {canAdminClose && !["completed", "cancelled"].includes(job.status) && <button type="button" className="ca-button primary small" disabled={Boolean(busy)} onClick={() => void overrideStatus(job.id,"completed")}>Close service as admin</button>}
            {!["completed", "cancelled", "declined"].includes(job.status) && <button type="button" className="ca-button secondary small" disabled={Boolean(busy)} onClick={() => void overrideStatus(job.id,"declined")}>Mark service declined</button>}
          </div>
          {job.status === "declined" && <p role="status"><strong>Needs reassignment.</strong> Other services in this order are unchanged.</p>}
          <details className="qgb-detail"><summary>Service payment, history and status correction</summary><div className="qgb-detail-body">
        <ServiceBookingPayment booking={job}/>
        {canAdminClose && job.status === "completed" && Boolean(job.balance_paise) && <button type="button" className="ca-button secondary small" disabled={Boolean(busy)} onClick={() => void recordLocationPayment(job)}>Record outstanding payment received</button>}
        <details className="ca-form-card" onToggle={event => { if(event.currentTarget.open) void showHistory(job); }}><summary>Booking status and reassignment history</summary>{history[job.id] ? (history[job.id].length ? history[job.id].map((event,index)=><p key={index}><strong>{event.action.replaceAll("_"," ")} · {event.to_status?.replaceAll("_"," ")}</strong> · {dateStr(event.created_at)} {event.note}</p>) : <p>No recorded events.</p>) : <p>Loading history…</p>}</details>
        {complaints.filter(report => report.booking_id === job.id).map(report => <section key={report.id} className="ca-form-card" style={{marginTop: 14}}>
          <p><strong>Complaint from {isCustomerRole(report.requester_role) ? "customer" : "service partner"}:</strong> {report.subject} · <b>{report.status.replaceAll("_", " ")}</b></p>
          <p>{report.description}</p>
          {report.admin_response && <p><strong>Admin response:</strong> {report.admin_response}</p>}
          {!["resolved", "closed"].includes(report.status) && <div className="ca-actions">
            <button type="button" className="ca-button secondary small" disabled={Boolean(busy)} onClick={() => void reviewComplaint(report.id, "in_progress")}>Mark in progress / Reply</button>
            <button type="button" className="ca-button primary small" disabled={Boolean(busy)} onClick={() => void reviewComplaint(report.id, "resolved")}>Resolve complaint</button>
            <button type="button" className="ca-button secondary small" disabled={Boolean(busy)} onClick={() => void reviewComplaint(report.id, "closed")}>Close</button>
          </div>}
        </section>)}
        {!["completed", "cancelled"].includes(job.status) && <div className="ca-form-card" style={{marginTop: 14}}>
          <label>Correct this individual service status<select value={adminStatuses[job.id] || ""} onChange={e => setAdminStatuses(old => ({...old, [job.id]: e.target.value}))}>
            <option value="">Choose new visit status</option>{(job.status === "declined" ? ["declined"] : ["requested", "accepted", "on_the_way", "arrived", "in_progress", "declined"]).map(value => <option key={value} value={value}>{value.replaceAll("_", " ")}</option>)}
          </select></label><button className="ca-button secondary small" type="button" disabled={!adminStatuses[job.id] || Boolean(busy)} onClick={() => void overrideStatus(job.id)}>Apply with reason</button>
        </div>}
        </div></details>
        {mayReassign && <details className="qgb-detail" open={job.status === "declined" ? true : undefined}><summary>Reassign this service to another professional</summary><form className="ca-form-card" onSubmit={e => void reassign(e, job)} style={{ marginTop: 16 }}>
          <div className="ca-two-column"><label>Reassign to
            <select required value={selected[job.id] || ""} onChange={e => setSelected(prev => ({ ...prev, [job.id]: e.target.value }))}>
              <option value="">Select an approved professional</option>{candidates.map(p => <option value={p.id} key={p.id}>{p.name}</option>)}
            </select></label><label>Reassignment reason<input required minLength={10} maxLength={500} value={reasons[job.id] || ""} onChange={e => setReasons(prev => ({ ...prev, [job.id]: e.target.value }))} placeholder="Reason for moving this customer booking"/></label></div>
          {mayReassign && <label>New appointment for replacement provider {(["arrived", "in_progress"].includes(job.status) || (job.status === "declined" && (!job.appointment_at || new Date(job.appointment_at).getTime() <= validationBaseline))) ? "(required)" : "(optional)"}
            <input type="datetime-local" required={["arrived", "in_progress"].includes(job.status) || (job.status === "declined" && (!job.appointment_at || new Date(job.appointment_at).getTime() <= validationBaseline))} value={newTimes[job.id] || ""} onChange={e => setNewTimes(old => ({ ...old, [job.id]: e.target.value }))}/>
            <small>Replacement visits reset to Requested. Existing payment records remain unchanged; resolve partial work charges or refunds separately.</small>
          </label>}
          <div className="ca-actions"><button type="submit" disabled={Boolean(busy) || !candidates.length || !selected[job.id] || (reasons[job.id] || "").trim().length < 10 || (["arrived", "in_progress"].includes(job.status) && (!newTimes[job.id] || new Date(newTimes[job.id]).getTime() <= validationBaseline + 10 * 60_000))} className="ca-button primary">{busy === job.id ? "Transferring…" : "Reassign booking"}</button>
            {!candidates.length && <small>No other verified professional is assigned this service. Assign one first.</small>}</div>
        </form></details>}
      </div>;
      })}</div></section>;
      })}</article>)}
    </section>}
  </main>;
}
