import { useCallback, useEffect, useState, type FormEvent } from "react";
import { serviceRequest } from "../../services/serviceMarketplaceApi";
import { OpenStreetLocationPicker } from "./OpenStreetLocationPicker";
import "../../styles/service-location-kyc.css";

type LocationData = { complete_address: string; latitude: number; longitude: number; radius_km?: number; maps_url?: string; source?: string; approved_at?: string };
type LocationRequest = { id: string; status: string; proposed: LocationData; reason: string; created_at: string; review_note?: string };
type KycState = { status: string; radius_km?: number | null; approved?: LocationData | null; draft?: LocationData | null;
  pending_request?: LocationRequest | null; history?: Array<{ action: string; at: string; actor_id?: string; reason?: string }> };
type Props = { mode: "admin" | "provider"; providerId?: string; csrf: string; };

function locationMapLink(location: LocationData) {
  const { latitude, longitude } = location;
  return `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=17/${latitude}/${longitude}`;
}
function fromPosition(lat: number, lon: number) {
  return { latitude: String(lat.toFixed(7)), longitude: String(lon.toFixed(7)), location_input: "" };
}
function endpoint(mode: Props["mode"], providerId: string | undefined) {
  return mode === "admin" ? `/react/api/admin/services/providers/${encodeURIComponent(providerId || "")}/location` : "/react/api/seller/services/location";
}

export function ServiceLocationKycPanel({ mode, providerId, csrf }: Props) {
  const [data, setData] = useState<KycState | null>(null);
  const [address, setAddress] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [radius, setRadius] = useState("");
  const [locationInput, setLocationInput] = useState("");
  const [reason, setReason] = useState("");
  const [reviewReason, setReviewReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const url = endpoint(mode, providerId);

  const refresh = useCallback(async (prefill = false) => {
    const response = await serviceRequest<{ success: boolean; location: KycState }>(url);
    setData(response.location);
    if (prefill) {
      const proposed = response.location.pending_request?.status === "pending" ? response.location.pending_request.proposed : null;
      const old = proposed || response.location.approved || response.location.draft;
      if (old) { setAddress(old.complete_address || ""); setLatitude(String(old.latitude ?? "")); setLongitude(String(old.longitude ?? "")); }
      setRadius(String(response.location.pending_request?.status === "pending" && response.location.pending_request.proposed.radius_km != null
        ? response.location.pending_request.proposed.radius_km : response.location.radius_km ?? ""));
    }
  }, [url]);
  useEffect(() => { let active = true; setLoading(true);
    void refresh(true).catch(err => { if (active) setError(err instanceof Error ? err.message : "Cannot load location KYC."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refresh]);
  async function send(path: string, body: unknown) {
    if (!csrf) { setError("Security token missing. Refresh the page."); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      const result = await serviceRequest<{ success: boolean; message: string }>(path, csrf, body);
      setMessage(result.message || "Saved."); setReason(""); setReviewReason("");
      await refresh();
      if (mode === "provider") setShowRequestForm(false);
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to save location."); }
    finally { setBusy(false); }
  }
  const approved = data?.approved;
  const pending = data?.pending_request?.status === "pending" ? data.pending_request : null;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(mode === "admin" ? url : "/react/api/seller/services/location-request", {
      complete_address: address.trim(), latitude: latitude.trim() || undefined,
      longitude: longitude.trim() || undefined,
      location_input: locationInput.trim(), radius_km: radius.trim() || undefined, reason: reason.trim(),
    });
  }
  function useCurrentLocation() {
    if (locating || busy) return;
    setError(""); setMessage(""); setGpsAccuracy(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError("This browser does not support device location. Select a point on the map or enter coordinates manually.");
      return;
    }
    if (!window.isSecureContext && !["localhost", "127.0.0.1"].includes(window.location.hostname)) {
      setError("Device location requires HTTPS or localhost. Use the map or enter coordinates manually.");
      return;
    }
    setLocating(true);
    try {
      navigator.geolocation.getCurrentPosition(
      position => {
        const lat = position.coords.latitude;
        const lon = position.coords.longitude;
        if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
          setError("The browser returned invalid coordinates. Please try again or select a point on the map.");
          setLocating(false);
          return;
        }
        const point = fromPosition(lat, lon);
        setLatitude(point.latitude);
        setLongitude(point.longitude);
        // A previously pasted map URL must not override freshly detected coordinates.
        setLocationInput("");
        const accuracy = Number.isFinite(position.coords.accuracy) ? Math.max(0, Math.round(position.coords.accuracy)) : null;
        setGpsAccuracy(accuracy);
        setMessage(`Current location captured${accuracy === null ? "" : ` (about ${accuracy} m accuracy)`}. Confirm the full service address and ${mode === "admin" ? "save the verified location" : "submit your change request"}. This does not update active bookings automatically.`);
        setLocating(false);
      },
      geolocationError => {
        const detail = geolocationError.code === 1
          ? "Location permission was denied. Enable location access in browser settings, or use the map."
          : geolocationError.code === 2
            ? "Your current position is unavailable. Enable device location or use the map."
            : geolocationError.code === 3
              ? "Location lookup timed out. Try again or select a point on the map."
              : "Could not detect your location. Select a point on the map or enter coordinates manually.";
        setError(detail);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
      );
    } catch {
      setError("Location access is blocked by your browser or page settings. Use HTTPS/localhost and allow location access, or select a point manually.");
      setLocating(false);
    }
  }
  function parseLink() {
    const link = locationInput.trim();
    if (!link) return;
    let value: string;
    try { value = decodeURIComponent(link); } catch { setError("Invalid percent-encoding in map link."); return; }
    const osm = value.match(/#map=\d+(?:\.\d+)?\/(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)/);
    const at = value.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
    const q = value.match(/[?&](?:q|query|center|mlat)=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
    const osmq = value.match(/[?&]mlat=(-?\d+(?:\.\d+)?).*?[&]mlon=(-?\d+(?:\.\d+)?)/);
    const point = osm || at || q || osmq || value.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (!point) { setError("Paste a full OpenStreetMap/Google map link with coordinates, or enter latitude and longitude."); return; }
    const lat = Number(point[1]), lon = Number(point[2]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) { setError("Invalid map coordinates."); return; }
    setLatitude(String(lat)); setLongitude(String(lon)); setGpsAccuracy(null); setError("");
  }
  return <section className="slk-panel">
    <header><span className="slk-eyebrow">LOCATION KYC</span><h2>{mode === "admin" ? "Verify service partner location" : "My verified service location"}</h2>
      <p>{mode === "admin" ? "Address and GPS location are reviewed separately from Aadhaar and bank KYC. Only an admin can approve a dispatch location." : "Request a location change. Your existing service area remains active until the admin approves the new address."}</p></header>
    {loading ? <p>Loading location details…</p> : null}
    {error && <p className="slk-error" role="alert">{error}</p>}
    {message && <p className="slk-success" role="status">{message}</p>}
    {data && <>
      <div className="slk-summary"><strong>Verification status: {data.status.toUpperCase()}</strong>
        {approved ? <><div>{approved.complete_address}</div><div>{approved.latitude}, {approved.longitude}</div>
          <div><strong>Service booking radius:</strong> {data.radius_km != null ? `${data.radius_km} km` : "Not configured — no radius-based assignments"}</div>
          <a href={locationMapLink(approved)} target="_blank" rel="noreferrer">View approved location on OpenStreetMap</a>
          <small>Verified {approved.approved_at ? new Date(approved.approved_at).toLocaleString("en-IN") : "by admin"}</small></>
          : <p>No approved service location yet. New bookings within a radius require admin verification.</p>}
      </div>
      {pending && <div className="slk-pending"><strong>Awaiting admin approval</strong>
        <p>{pending.proposed.complete_address} ({pending.proposed.latitude}, {pending.proposed.longitude})</p>
        {pending.proposed.radius_km != null && <p>Requested service radius: {pending.proposed.radius_km} km</p>}
        <p>Provider reason: {pending.reason}</p>
        {mode === "admin" && <><label>Decision note<input value={reviewReason} onChange={e => setReviewReason(e.target.value)} placeholder="Reason for approving or rejecting" minLength={5}/></label>
          <div className="slk-actions"><button disabled={busy || reviewReason.trim().length < 5 || !radius || Number(radius) < 1 || Number(radius) > 500} onClick={() => void send(`${url}-review`, { decision: "approve", reason: reviewReason, radius_km: Number(radius) })}>Approve requested location and radius</button>
            <button className="slk-danger" disabled={busy || reviewReason.trim().length < 5} onClick={() => void send(`${url}-review`, { decision: "reject", reason: reviewReason })}>Reject request</button></div></>}
      </div>}
      {data.pending_request?.status === "rejected" && <p className="slk-error">Previous request was rejected: {data.pending_request.review_note || "Contact admin for details."}</p>}
      {mode === "provider" && !pending && (
        <div className="slk-change-toggle">
          <button type="button" className="slk-primary" aria-expanded={showRequestForm}
            onClick={() => setShowRequestForm(value => !value)}>
            {showRequestForm ? "Cancel location change" : approved ? "Request change to location or radius" : "Submit service location for approval"}
          </button>
          {approved && <p>Your verified location and radius remain active until an admin approves your request.</p>}
        </div>
      )}
      {(mode === "admin" || (showRequestForm && !pending)) && <form className="slk-form" onSubmit={submit}>
        <h3>{mode === "admin" ? "Admin-entered location / correction" : "Request new or corrected location"}</h3>
        <label>Full service address<textarea rows={3} required minLength={10} maxLength={500} value={address} onChange={e => setAddress(e.target.value)} placeholder="House/shop number, building, street, landmark, city, state, PIN" /></label>
        <label>Paste OpenStreetMap / Google Maps URL or coordinates
          <div className="slk-line"><input value={locationInput} onChange={e => { setLocationInput(e.target.value); setGpsAccuracy(null); }} placeholder="https://www.openstreetmap.org/#map=17/17.385/78.486" />
            <button type="button" onClick={parseLink}>Use map link</button></div></label>
        <div className="slk-current-location">
          <button className="slk-gps-button" type="button" onClick={useCurrentLocation} disabled={locating || busy} aria-busy={locating}>
            <span aria-hidden="true">⌖</span> {locating ? "Detecting current location…" : "Use current location"}
          </button>
          <span>{mode === "admin"
            ? "Uses this admin device's GPS, not the provider's device. Verify the address before approving."
            : "Uses your device's GPS. Verify the full address before sending it to admin for approval."}</span>
        </div>
        {gpsAccuracy !== null && <small className="slk-gps-accuracy">GPS accuracy: approximately {gpsAccuracy} metres. The map marker follows the coordinates below.</small>}
        <div className="slk-line"><label>Latitude<input type="number" step="any" min={-90} max={90} value={latitude} onChange={e => { setLatitude(e.target.value); setLocationInput(""); setGpsAccuracy(null); }} required /></label>
          <label>Longitude<input type="number" step="any" min={-180} max={180} value={longitude} onChange={e => { setLongitude(e.target.value); setLocationInput(""); setGpsAccuracy(null); }} required /></label></div>
        <OpenStreetLocationPicker latitude={latitude} longitude={longitude} onSelect={({latitude: lat, longitude: lon}) => { const point = fromPosition(lat, lon); setLatitude(point.latitude); setLongitude(point.longitude); setLocationInput(""); setGpsAccuracy(null); }} />
        <label>Service booking coverage radius (km)
          <input type="number" min="1" max="500" step="0.01" value={radius}
            onChange={event => setRadius(event.target.value)} required={mode === "admin"}
            placeholder="Admin must set a radius between 1 and 500" />
          <small>{mode === "admin" ? "Distance from the verified location to the customer's saved address. Save address, coordinates and radius together." : "Optional: request a new radius. Only admin approval changes active coverage."}</small>
        </label>
        <label>{mode === "admin" ? "Reason / evidence of admin verification" : "Why do you need to change location?"}
          <textarea rows={2} value={reason} minLength={mode === "admin" ? 5 : 10} maxLength={500} onChange={e => setReason(e.target.value)} required placeholder="Provide the location change or review reason" /></label>
        <button className="slk-primary" type="submit" disabled={busy || locating || !csrf || (mode === "admin" && (!radius || Number(radius) < 1 || Number(radius) > 500)) || reason.trim().length < (mode === "admin" ? 5 : 10)}>
          {busy ? "Saving…" : mode === "admin" ? "Save verified location and radius" : "Request location / radius change"}</button>
        {mode === "admin" && <small>Admin edits change coverage for future bookings immediately. Existing confirmed bookings keep their stored customer address and appointment.</small>}
      </form>}
      {mode === "admin" && (data.history || []).length > 0 && <details><summary>Location audit history</summary><ul>{(data.history || []).map((entry, i) => <li key={i}>{entry.action} · {entry.at} · {entry.reason || ""}</li>)}</ul></details>}
    </>}
  </section>;
}
