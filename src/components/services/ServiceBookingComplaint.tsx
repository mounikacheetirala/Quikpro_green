import { useState, type FormEvent } from "react";
import { AlertCircle, MessageSquareWarning } from "lucide-react";
import { serviceRequest } from "../../services/serviceMarketplaceApi";
import "../../styles/service-booking-complaints.css";

export type BookingComplaint = {
  id: string;
  booking_id: string;
  requester_role: "seller" | "user";
  requester_id: string;
  subject: string;
  description: string;
  status: "open" | "in_progress" | "resolved" | "closed";
  admin_response?: string;
  service_name?: string;
  created_at: string;
};

/** One ticket per requester/booking while an earlier ticket is open. */
export function ServiceBookingComplaint({ bookingId, csrfToken }: { bookingId: string; csrfToken: string }) {
  const [opened, setOpened] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [existing, setExisting] = useState<BookingComplaint[]>([]);
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");

  async function load() {
    try {
      const result = await serviceRequest<{ complaints: BookingComplaint[] }>("/react/api/services/complaints");
      setExisting((result.complaints || []).filter(item => item.booking_id === bookingId));
      setLoaded(true);
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Unable to load complaints.");
    }
  }
  async function raise(event: FormEvent) {
    event.preventDefault();
    if (!csrfToken || subject.trim().length < 5 || description.trim().length < 15) return;
    setBusy(true); setFeedback("");
    try {
      const result = await serviceRequest<{ message: string }>(
        `/react/api/services/bookings/${encodeURIComponent(bookingId)}/complaints`, csrfToken,
        { subject: subject.trim(), description: description.trim() },
      );
      setSubject(""); setDescription("");
      setFeedback(result.message || "Complaint raised.");
      await load();
    } catch (error) { setFeedback(error instanceof Error ? error.message : "Unable to submit complaint."); }
    finally { setBusy(false); }
  }
  const hasOpen = existing.some(c => c.status === "open" || c.status === "in_progress");
  return <div className="service-complaint-widget">
    <button type="button" className="service-complaint-toggle" aria-expanded={opened}
      onClick={() => { setOpened(!opened); if (!opened && !loaded) void load(); }}>
      <MessageSquareWarning size={16}/> {existing.length ? `Complaints (${existing.length})` : "Raise a complaint"}
    </button>
    {opened && <div className="service-complaint-panel">
      {feedback && <p role="status" className="service-complaint-message"><AlertCircle size={15}/>{feedback}</p>}
      {existing.map(item => <article className="service-complaint-history" key={item.id}>
        <strong>{item.subject}</strong><span className="service-complaint-status">{item.status.replaceAll("_", " ")}</span>
        <p>{item.description}</p>
        {item.admin_response && <p><b>Admin / manager:</b> {item.admin_response}</p>}
      </article>)}
      {!hasOpen && <form onSubmit={event => void raise(event)}>
        <label>Complaint subject<input required minLength={5} maxLength={140} value={subject} onChange={e => setSubject(e.target.value)} placeholder="e.g. Provider did not arrive"/></label>
        <label>What happened?<textarea required minLength={15} maxLength={2500} rows={3} value={description} onChange={e => setDescription(e.target.value)} placeholder="Explain the booking problem so the admin can help"/></label>
        <button type="submit" disabled={busy || !csrfToken || subject.trim().length < 5 || description.trim().length < 15}>{busy ? "Submitting…" : "Submit complaint"}</button>
      </form>}
      {hasOpen && <small>An active complaint is already being reviewed. You can submit another after it is resolved.</small>}
    </div>}
  </div>;
}
