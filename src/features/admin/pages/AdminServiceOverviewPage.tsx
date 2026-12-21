import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { BellRing, CalendarClock, CheckCircle2, ClipboardList, RefreshCw } from "lucide-react";
import { serviceRequest, type ServiceBooking } from "../../../services/serviceMarketplaceApi";
import type { BookingComplaint } from "../../../components/services/ServiceBookingComplaint";
import { adminServiceApi } from "../../../services/adminServiceCatalogApi";
import "../../../styles/core-admin.css";
import "../../../styles/service-admin-theme.css";
import "../../../styles/service-admin-overview.css";

type TimeRequest = {
  id: string; booking_id: string; service_name: string; requested_at: string;
  reason: string; status: string; created_at?: string; requester_id?: string;
};
const CLOSED = new Set(["completed", "cancelled"]);
const formatTime = (value?: string | null) => {
  if (!value) return "Not specified";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Not specified" : date.toLocaleString("en-IN", {
    dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata",
  });
};

export function AdminServiceOverviewPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [bookings, setBookings] = useState<ServiceBooking[]>([]);
  const [requests, setRequests] = useState<TimeRequest[]>([]);
  const [complaints, setComplaints] = useState<BookingComplaint[]>([]);
  const [csrf, setCsrf] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const reload = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      const [bookingResult, timeResult, reports] = await Promise.all([
        serviceRequest<{ bookings: ServiceBooking[]; csrf_token: string }>("/react/api/services/bookings"),
        serviceRequest<{ requests: TimeRequest[] }>("/react/api/services/booking-time-requests"),
        serviceRequest<{ complaints: BookingComplaint[] }>("/react/api/services/complaints"),
      ]);
      setBookings(bookingResult.bookings || []);
      setRequests(timeResult.requests || []);
      setComplaints(reports.complaints || []);
      setCsrf(bookingResult.csrf_token);
      setError("");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Unable to load service operations.";
      if (/sign in|access denied|unauthori[sz]ed/i.test(message)) {
        navigate(`/react/login?next=${encodeURIComponent(location.pathname)}`, { replace: true });
      } else setError(message);
    } finally { setLoading(false); }
  }, [location.pathname, navigate]);

  useEffect(() => {
    void reload(true);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void reload();
    }, 20_000);
    const focusRefresh = () => { void reload(); };
    window.addEventListener("focus", focusRefresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", focusRefresh); };
  }, [reload]);

  const pending = useMemo(() => requests.filter(item => item.status === "pending"), [requests]);
  const openComplaints = useMemo(() => complaints.filter(item => ["open", "in_progress"].includes(item.status)), [complaints]);
  const current = useMemo(() => bookings.filter(item => !CLOSED.has(item.status)), [bookings]);
  const past = useMemo(() => bookings.filter(item => CLOSED.has(item.status)), [bookings]);
  const needsAttention = current.filter(item => ["requested", "declined"].includes(item.status));

  async function review(requestId: string, decision: "approved" | "rejected") {
    const reason = window.prompt(`Reason for ${decision === "approved" ? "approving" : "rejecting"} this time change (at least 10 characters):`);
    if (!reason || reason.trim().length < 10) return;
    setBusy(requestId); setNotice("");
    try {
      const result = await serviceRequest<{ message: string }>(
        `${adminServiceApi}/booking-time-requests/${encodeURIComponent(requestId)}/review`,
        csrf, { decision, reason: reason.trim() },
      );
      setNotice(result.message || "Appointment request reviewed.");
      await reload();
    } catch (cause) { setNotice(cause instanceof Error ? cause.message : "Unable to review appointment change."); }
    finally { setBusy(""); }
  }

  return <main className="ca-page ca-page-container sa-admin-page sa-ops-dashboard">
      <div className="sa-ops-content">
        <section className="sa-ops-page-heading">
          <div><span className="ca-eyebrow">Overview</span><h1>Admin dashboard</h1><p>Manage customer visits, appointment changes, complaints, and service professionals.</p></div>
          <div className="ca-actions"><button className="ca-button secondary" type="button" onClick={() => void reload(true)} disabled={loading}><RefreshCw size={15}/> Refresh</button>
            <Link className="ca-button primary" to="/admin/services/jobs/current">Current bookings</Link></div>
        </section>
        {error && <div className="ca-alert danger" role="alert">{error}</div>}
        {notice && <div className="ca-alert info" role="status">{notice}</div>}
        {loading ? <div className="ca-loading">Loading service bookings…</div> : <>
          <section className="sa-ops-stats" aria-label="Booking summary">
            <Link to="/admin/services/jobs/current"><ClipboardList/><div><span>Current bookings</span><strong>{current.length}</strong><small>Active visits</small></div></Link>
            <Link to="/admin/services/jobs/past"><CheckCircle2/><div><span>Past bookings</span><strong>{past.length}</strong><small>Completed or cancelled</small></div></Link>
            <Link to="/admin/services/jobs/requests" className={pending.length ? "needs-review" : ""}><BellRing/><div><span>Reschedule alerts</span><strong>{pending.length}</strong><small>Waiting for approval</small></div></Link>
            <Link to="/admin/services/jobs/current"><CalendarClock/><div><span>Jobs requiring action</span><strong>{needsAttention.length}</strong><small>Requested or declined</small></div></Link>
            <Link to="/admin/services/jobs/complaints" className={openComplaints.length ? "needs-review" : ""}><BellRing/><div><span>Open complaints</span><strong>{openComplaints.length}</strong><small>Needs review</small></div></Link>
          </section>

          <div className="sa-ops-panel-grid">
            <section className="ca-catalog-card sa-ops-notifications sa-ops-notifications--priority" aria-live="polite">
              <div className="sa-ops-section-title"><div><span className="ca-eyebrow">Approval notifications</span><h2>Booking time-change requests {pending.length > 0 && <span className="sa-ops-count">{pending.length}</span>}</h2><p>Review appointment changes requested by providers and customers.</p></div>
                <Link className="ca-button secondary small" to="/admin/services/jobs/requests">View all</Link></div>
              {pending.length === 0 ? <p className="sa-ops-empty">No pending appointment-time changes.</p> :
                <div className="sa-ops-request-list">{pending.slice(0, 8).map(item => {
                  const job = bookings.find(booking => booking.id === item.booking_id);
                  return <article key={item.id} className="sa-ops-request"><div><strong>{item.service_name}</strong><p>{job?.provider_id === item.requester_id ? "Professional" : job?.customer_id === item.requester_id ? "Customer" : "Account holder"} · {formatTime(job?.appointment_at)} → {formatTime(item.requested_at)}</p><small>{item.reason}</small></div>
                    <div className="ca-actions"><button className="ca-button primary small" type="button" disabled={Boolean(busy)} onClick={() => void review(item.id, "approved")}>Approve</button><button className="ca-button secondary small" type="button" disabled={Boolean(busy)} onClick={() => void review(item.id, "rejected")}>Reject</button></div></article>;
                })}</div>}
            </section>

            <section className="ca-catalog-card sa-ops-complaints">
              <div className="sa-ops-section-title"><div><span className="ca-eyebrow">Recent activity</span><h2>Open complaints</h2></div><Link className="ca-button secondary small" to="/admin/services/jobs/complaints">View all</Link></div>
              {openComplaints.length ? <div className="sa-ops-complaint-list">{openComplaints.slice(0,5).map(report => <p key={report.id}><span className="sa-ops-activity-avatar">{(report.service_name || "S").charAt(0)}</span><span><strong>{report.service_name || "Service"}</strong><small>{report.subject}</small></span><em>{report.status.replaceAll("_", " ")}</em></p>)}</div> : <p className="sa-ops-empty">No open service complaints.</p>}
            </section>

            <section className="ca-catalog-card sa-ops-orders">
              <div className="sa-ops-section-title"><div><span className="ca-eyebrow">Latest service bookings</span><h2>Current bookings</h2></div><Link className="ca-button secondary small" to="/admin/services/jobs/current">View all current bookings</Link></div>
              {current.length ? <div className="sa-ops-order-list">{current.slice(0, 8).map(job => <article key={job.id}><div><strong>{job.service_name}</strong><small>{formatTime(job.appointment_at)} · {job.provider_name || "Awaiting provider"}</small></div><span className="sa-ops-state">{job.status.replaceAll("_", " ")}{job.pending_time_change ? " · Reschedule requested" : ""}</span></article>)}</div> : <p className="sa-ops-empty">No current bookings.</p>}
            </section>
          </div>
        </>}
      </div>
  </main>;
}
