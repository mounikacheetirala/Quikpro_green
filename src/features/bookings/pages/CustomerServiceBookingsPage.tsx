import { ServiceBookingPayment } from "../../../components/services/ServiceBookingPayment";
import { groupServiceOrders, groupOrderVisits, isOpenOrder, isCompletedOrder, visitStatus } from "../../../services/serviceBookingGroups";
import { GroupedBookingSummary } from "../../../components/services/GroupedBookingSummary";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowLeft, ArrowRight, CalendarClock, CheckCircle2, ChevronDown, Clock3, Phone,
  History, LifeBuoy, MapPin, Menu, RefreshCw, ShieldCheck, Wrench, X, XCircle,
} from "lucide-react";
import { ServiceBookingComplaint } from "../../../components/services/ServiceBookingComplaint";
import { SignOutButton } from "../../../components/auth/SignOutButton";
import { getJwtAuthIdentity, isCustomerRole } from "../../../lib/jwtAuth";
import { serviceRequest, type ServiceBooking } from "../../../services/serviceMarketplaceApi";
import "../../../styles/service-marketplace.css";
import "../../../styles/service-customer-bookings.css";
import "../../../styles/quikpro-theme.css";
import quikProLogo from "../../../assets/quikprologo.png";

type Filter = "all" | "upcoming" | "completed" | "cancelled";
type BookingEvent = {
  action: string;
  from_status?: string | null;
  to_status?: string | null;
  note?: string;
  created_at: string;
};

const progress = ["requested", "accepted", "on_the_way", "arrived", "in_progress", "completed"];
const labels: Record<string, string> = {
  requested: "Booking placed", accepted: "Professional accepted", on_the_way: "On the way",
  arrived: "Arrived at address", in_progress: "Service in progress", completed: "Completed",
  declined: "Provider declined", cancelled: "Cancelled",
};
const formatDate = (value?: string | null) => {
  if (!value) return "Not yet scheduled";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Not yet scheduled" : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
};
const formatMoney = (paise: number | null | undefined) =>
  paise == null ? "Not recorded" : `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

export function CustomerServiceBookingsPage() {
  const [params] = useSearchParams();
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [notCustomer, setNotCustomer] = useState(false);
  const [bookings, setBookings] = useState<ServiceBooking[]>([]);
  const [csrf, setCsrf] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [historyById, setHistoryById] = useState<Record<string, BookingEvent[]>>({});
  const [openHistory, setOpenHistory] = useState<Record<string, boolean>>({});
  const [historyLoadingId, setHistoryLoadingId] = useState("");
  const [timeRequest, setTimeRequest] = useState<Record<string, { when: string; reason: string }>>({});
  const [completionCodes, setCompletionCodes] = useState<Record<string,{otp:string; expires_at:string}>>({});
  const [otpBusy, setOtpBusy] = useState("");
  const [savingId, setSavingId] = useState("");

  async function requestCompletionCode(booking: ServiceBooking) {
    const due = booking.balance_paise || 0;
    if (!window.confirm(`Confirm that this service is finished${due ? ` and you have paid the remaining ${formatMoney(due)} at the location` : ""}. Share the OTP only after completion.`)) return;
    setOtpBusy(booking.id); setError("");
    try {
      const result = await serviceRequest<{otp:string;expires_at:string}>(`/react/api/services/bookings/${encodeURIComponent(booking.id)}/completion-otp`,csrf,{confirm_completed:true,confirm_balance_paid:true});
      setCompletionCodes(old => ({...old,[booking.id]:result}));
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to generate completion code."); }
    finally { setOtpBusy(""); }
  }
  const refresh = useCallback(async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    try {
      const result = await serviceRequest<{ bookings: ServiceBooking[]; csrf_token: string }>("/react/api/services/bookings");
      setBookings(result.bookings || []);
      setCsrf(result.csrf_token || "");
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load your service bookings.");
    } finally {
      if (showSpinner) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const identity = await getJwtAuthIdentity();
        if (!active) return;
        setAuthenticated(identity.authenticated);
        const customer = isCustomerRole(identity.user?.role);
        setNotCustomer(Boolean(identity.authenticated && !customer));
        if (identity.authenticated && customer) await refresh();
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Unable to check your login.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [refresh]);

  useEffect(() => {
    if (!authenticated || notCustomer) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [authenticated, notCustomer, refresh]);

  const orders = useMemo(() => groupServiceOrders(bookings), [bookings]);
  const counts = useMemo(() => ({
    all: orders.length,
    upcoming: orders.filter(isOpenOrder).length,
    completed: orders.filter(isCompletedOrder).length,
    cancelled: orders.filter(order => !isOpenOrder(order) && !isCompletedOrder(order)).length,
  }), [orders]);
  const visible = useMemo(() => orders.filter(order => filter === "all" ||
    (filter === "upcoming" ? isOpenOrder(order) : filter === "completed" ? isCompletedOrder(order) : !isOpenOrder(order) && !isCompletedOrder(order))), [orders, filter]);

  async function toggleHistory(id: string) {
    if (openHistory[id]) { setOpenHistory(current => ({ ...current, [id]: false })); return; }
    setOpenHistory(current => ({ ...current, [id]: true }));
    if (Object.prototype.hasOwnProperty.call(historyById, id)) return;
    setHistoryLoadingId(id);
    try {
      const result = await serviceRequest<{ events: BookingEvent[] }>(`/react/api/services/bookings/${encodeURIComponent(id)}/history`);
      setHistoryById(current => ({ ...current, [id]: result.events || [] }));
    } catch (e) {
      setOpenHistory(current => ({ ...current, [id]: false }));
      setError(e instanceof Error ? e.message : "Unable to load booking updates.");
    } finally {
      setHistoryLoadingId("");
    }
  }

  async function requestNewTime(booking: ServiceBooking) {
    const data = timeRequest[booking.id];
    if (!data?.when || data.reason.trim().length < 10) return;
    const date = new Date(data.when);
    if (Number.isNaN(date.getTime()) || date.getTime() < Date.now() + 10 * 60_000) {
      setError("Select an appointment at least 10 minutes in the future.");
      return;
    }
    setSavingId(booking.id);
    setError("");
    setNotice("");
    try {
      const result = await serviceRequest<{ message: string }>(
        `/react/api/services/bookings/${encodeURIComponent(booking.id)}/request-time`, csrf,
        { appointment_at: date.toISOString(), reason: data.reason.trim() },
      );
      setNotice(result.message || "Time-change request sent for admin review.");
      setTimeRequest(current => ({ ...current, [booking.id]: { when: "", reason: "" } }));
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to request a new appointment time.");
    } finally { setSavingId(""); }
  }

  const filterOptions: { id: Filter; name: string }[] = [
    { id: "all", name: "All" }, { id: "upcoming", name: "Upcoming" },
    { id: "completed", name: "Completed" }, { id: "cancelled", name: "Closed / cancelled" },
  ];

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return <div className="uc-home uc-customer-bookings">
    <header className="uc-nav">
      <Link to="/home-services" className="uc-brand" aria-label="QuikPro home services"><img src={quikProLogo} alt="QuikPro" /></Link>
      <button
        type="button"
        className="uc-menu-button uc-bookings-menu-toggle"
        aria-label="Toggle bookings menu"
        aria-expanded={mobileMenuOpen}
        onClick={() => setMobileMenuOpen((v) => !v)}
      >
        {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
      </button>
      <nav className={`uc-my-bookings-nav${mobileMenuOpen ? " is-open" : ""}`} aria-label="Bookings navigation" onClick={() => setMobileMenuOpen(false)}>
        <Link to="/home-services"><ArrowLeft size={17}/> Explore services</Link>
        <Link to="/dashboard">My account</Link>
        <Link to="/addresses"><MapPin size={17}/> Saved addresses</Link>
        <Link to="/support/tickets"><LifeBuoy size={17}/> Support tickets</Link>
        <SignOutButton />
      </nav>
    </header>
    <main className="uc-container uc-booking-page-content">
      <div className="uc-booking-heading"><div>
        <div className="uc-eyebrow"><CalendarClock size={16}/> YOUR APPOINTMENTS</div>
        <h1>My Bookings</h1><p>View all services in each order together, including separate professional visits and payments.</p>
      </div>{authenticated && !notCustomer && <button className="uc-booking-refresh" type="button" disabled={refreshing} onClick={() => void refresh(true)}><RefreshCw size={17} className={refreshing ? "uc-spinning" : ""}/> Refresh</button>}</div>
      {params.get("booking") === "success" && <div role="status" className="uc-success-banner"><CheckCircle2 size={20}/> Your booking history is below. Payment and visit statuses are verified against your account.</div>}
      {notice && <div role="status" className="uc-success-banner"><CheckCircle2 size={19}/>{notice}<button aria-label="Dismiss message" type="button" onClick={() => setNotice("")}>×</button></div>}
      {error && <div role="alert" className="uc-error-banner">{error}<button aria-label="Dismiss error" type="button" onClick={() => setError("")}>×</button></div>}
      {loading ? <div className="uc-booking-state">Loading your bookings…</div>
      : !authenticated ? <section className="uc-booking-state"><ShieldCheck size={42}/><h2>Sign in to see your bookings</h2><p>Your service bookings are linked to your verified customer account.</p><Link className="uc-primary-button" to="/react/login?next=%2Fmy-bookings">Log in to view bookings <ArrowRight size={17}/></Link></section>
      : notCustomer ? <section className="uc-booking-state"><h2>Customer bookings</h2><p>This page is for customers. Professionals can manage assigned visits from their dashboard.</p><Link className="uc-primary-button" to="/seller/services">Provider dashboard</Link></section>
      : <>
        <div className="uc-booking-filter-row" role="group" aria-label="Filter bookings">
          {filterOptions.map(option => <button key={option.id} type="button" className={filter === option.id ? "active" : ""} aria-pressed={filter === option.id} onClick={() => setFilter(option.id)}>{option.name}<span>{counts[option.id]}</span></button>)}
        </div>
        {visible.length === 0 ? <section className="uc-booking-state"><Wrench size={39}/><h2>{bookings.length ? "No bookings in this category" : "No service bookings yet"}</h2><p>{bookings.length ? "Choose another filter to see your bookings." : "Your confirmed service visits will appear here after checkout."}</p><div className="uc-booking-state-actions"><Link className="uc-primary-button" to="/home-services">Explore home services <ArrowRight size={17}/></Link><Link className="uc-secondary-button" to="/support/tickets"><LifeBuoy size={17}/> View support tickets</Link></div></section>
        : <div className="qgb-orders">{visible.map(order => <article className={`qgb-order${order.services.every(s => s.status === "completed") ? " status-completed" : order.services.every(s => ["cancelled", "closed", "rejected", "expired", "no_show", "failed"].includes(s.status)) ? " status-cancelled" : ""}`} key={order.id}>
          <GroupedBookingSummary order={order}/>
          <small>Placed {formatDate(order.services[0].created_at)}</small>
          {groupOrderVisits(order.services).map((visit, index) => {
            const first = visit.services[0];
            const contact = visit.services.find(service => service.contact_available && service.provider_phone);
            return <section className="qgb-visit" key={visit.id}>
              <header className="qgb-visit-header"><h3>Visit {index + 1} · {first.provider_name || "Awaiting assignment"}</h3>
                <small>{visit.services.length} {visit.services.length === 1 ? "service" : "services"} · First appointment: {formatDate(first.appointment_at)}</small>
                <p><MapPin size={16}/>{first.address || "Address not available"}</p>
                {contact && <p><Phone size={16}/><a href={`tel:${contact.provider_phone}`}>{contact.provider_phone}</a> · During active visit only</p>}
                <span className="qgb-visit-status">Visit: {visitStatus(visit)}</span>
              </header>
              <div className="qgb-service-list">{visit.services.map(booking => {
          const currentStep = progress.indexOf(booking.status);
          const request = timeRequest[booking.id] || { when: "", reason: "" };
          const canReschedule = ["requested", "accepted", "on_the_way"].includes(booking.status);
          return <div key={booking.id} className="qgb-service-row">
            <div className={`qgb-service-line status-${booking.status}`}><div><h4>{booking.service_name || "Home service"}</h4><small>{formatDate(booking.appointment_at)}</small><small>Service #{booking.id.slice(0, 8).toUpperCase()}</small></div><div className="qgb-service-end"><strong>{formatMoney(booking.amount_paise)}</strong><span className={`uc-booking-status status-${booking.status}`}>{labels[booking.status] || booking.status_label || booking.status.replaceAll("_", " ")}</span></div></div>
            <details className="qgb-detail"><summary>{booking.status === "in_progress" ? "Service details · Completion OTP" : "Service details, payment and support"}</summary><div className="qgb-detail-body">
            <ServiceBookingPayment booking={booking}/>
            {booking.status === "in_progress" && <div className="uc-booking-fee-note"><strong>Complete this service with OTP</strong><p>Generate a code only after the work is finished and the displayed balance has been paid. Share it with your assigned professional.</p><button type="button" className="uc-secondary-button" disabled={Boolean(otpBusy)} onClick={() => void requestCompletionCode(booking)}>{otpBusy === booking.id ? "Generating…" : "Get completion OTP"}</button>{completionCodes[booking.id] && <p><strong style={{fontSize:22,letterSpacing:3}}>{completionCodes[booking.id].otp}</strong> · expires {formatDate(completionCodes[booking.id].expires_at)}</p>}</div>}
            {booking.pricing_mode && booking.pricing_mode !== "fixed" && <div className="uc-booking-fee-note">Only the {booking.pricing_mode === "consultation" ? "consultation" : "visit / inspection"} fee is included. Additional work and materials are quoted separately.</div>}
            {currentStep >= 0 ? <div className="uc-booking-progress" aria-label="Booking progress">{progress.map((step, index) => <span key={step} className={index <= currentStep ? "reached" : ""} title={labels[step]}><span/>{index === currentStep && <small>{labels[step]}</small>}</span>)}</div> : <div className="uc-booking-interrupted"><XCircle size={17}/> This visit was {booking.status === "declined" ? "declined by the professional" : "cancelled"}. Contact support for assistance.</div>}
            <div className="uc-booking-card-footer"><button type="button" onClick={() => void toggleHistory(booking.id)} aria-expanded={Boolean(openHistory[booking.id])}><History size={17}/> Visit updates <ChevronDown size={16}/></button><Link to="/support/tickets">Need help? <ArrowRight size={15}/></Link></div>
            {openHistory[booking.id] && <div className="uc-booking-history" aria-label="Visit updates">{historyLoadingId === booking.id ? "Loading updates…" : !(historyById[booking.id] || []).length ? <p>No status updates recorded yet.</p> : (historyById[booking.id] || []).map((entry, index) => <div key={`${index}-${entry.created_at}`}><span className="uc-history-dot"/><div><strong>{labels[entry.to_status || ""] || (entry.to_status || entry.action || "Update").replaceAll("_", " ")}</strong><small>{formatDate(entry.created_at)}</small>{entry.note && <p>{entry.note}</p>}</div></div>)}</div>}
            {booking.pending_time_change && <p className="uc-booking-pending"><Clock3 size={15}/> An appointment-time change is awaiting admin/manager review. The original booking time remains active.</p>}
            <ServiceBookingComplaint bookingId={booking.id} csrfToken={csrf}/>
            {canReschedule && <details className="uc-booking-time-change"><summary>Request a different appointment time</summary><div className="uc-booking-time-fields"><label>Preferred date and time<input type="datetime-local" value={request.when} onChange={event => setTimeRequest(prev => ({ ...prev, [booking.id]: { ...request, when: event.target.value } }))}/></label><label>Reason for requesting a change<input maxLength={500} minLength={10} placeholder="Explain the reason (at least 10 characters)" value={request.reason} onChange={event => setTimeRequest(prev => ({ ...prev, [booking.id]: { ...request, reason: event.target.value } }))}/></label><button type="button" disabled={Boolean(booking.pending_time_change) || savingId === booking.id || !request.when || request.reason.trim().length < 10} onClick={() => void requestNewTime(booking)}>{savingId === booking.id ? "Sending request…" : "Request approval"}</button></div><small>Only an admin or manager can approve appointment changes. Your existing time stays booked until approval.</small></details>}
            </div></details>
          </div>;
        })}</div></section>;
          })}</article>)}</div>}
      </>}
    </main>
  </div>;
}
