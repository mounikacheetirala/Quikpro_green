import { readServiceLocation, saveServiceLocation } from "../../../services/serviceLocation";
import "../../../styles/home-service-location.css";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CalendarDays, CheckCircle2, CreditCard, LockKeyhole, MapPin, ShieldCheck, ShoppingBag, Trash2 } from "lucide-react";
import { getAddresses } from "../../../services/serviceAddressApi";
import type { SavedAddress } from "../../../types/serviceAddress";
import { getJwtAuthIdentity, isCustomerRole } from "../../../lib/jwtAuth";
import { serviceRequest, type ServiceCategory, type Provider, type ServiceItem } from "../../../services/serviceMarketplaceApi";
import { readServiceCart, saveServiceCart, SERVICE_CART_EVENT } from "../../../services/serviceCart";
import "../../../styles/service-marketplace.css";
import "../../../styles/service-customer-bookings.css";
import "../../../styles/quikpro-theme.css";
import quikProLogo from "../../../assets/quikprologo.png";

interface PlannedBatch { batch_id: string; provider_id: string; provider_name: string; amount_paise: number; items: { item_id: string; name: string; appointment_at: string; duration_minutes: number; price_paise: number }[] }
interface CheckoutOrder {
  batches: PlannedBatch[];
  checkout_id: string;
  booking_ids?: string[];
  message?: string;
  order_id: string;
  amount: number;
  currency: string;
  key_id: string;
  name: string;
}
interface RazorpayResult { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }
interface RazorpayInstance { open(): void; on(event: string, handler: (response: unknown) => void): void }
type RazorpayConstructor = new (options: {
  key: string; amount: number; currency: string; name: string; description: string; order_id: string;
  handler: (payment: RazorpayResult) => void; theme: { color: string }; modal?: { ondismiss: () => void };
}) => RazorpayInstance;

function loadRazorpay(): Promise<RazorpayConstructor> {
  const existing = (window as Window & { Razorpay?: RazorpayConstructor }).Razorpay;
  if (existing) return Promise.resolve(existing);
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => {
      const constructor = (window as Window & { Razorpay?: RazorpayConstructor }).Razorpay;
      if (constructor) resolve(constructor);
      else reject(new Error("Payment checkout could not be loaded."));
    };
    script.onerror = () => reject(new Error("Payment checkout could not be loaded. Check your connection."));
    document.head.appendChild(script);
  });
}
function dateLocalValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}
const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export function ServiceCheckoutPage() {
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [cartIds, setCartIds] = useState<string[]>(readServiceCart().map(entry => entry.item_id));
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [csrf, setCsrf] = useState("");
  const [providers, setProviders] = useState<Record<string, Provider[]>>({});
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [addressId, setAddressId] = useState("");
  const [homeLocation] = useState(readServiceLocation);
  const [mode, setMode] = useState<"group" | "separate">("group");
  const [customize, setCustomize] = useState(false);
  const [customTimes, setCustomTimes] = useState<Record<string, string>>({});
  const [plan, setPlan] = useState<{ key: string; batches: PlannedBatch[] } | null>(null);
  const [planError, setPlanError] = useState("");
  const [planRefresh, setPlanRefresh] = useState(0);
  const [addressesLoaded, setAddressesLoaded] = useState(false);
  const [appointment, setAppointment] = useState(() => dateLocalValue(new Date(Date.now() + 86400000)));
  const [minimumAppointment] = useState(() => dateLocalValue(new Date(Date.now() + 15 * 60000)));
  const [busy, setBusy] = useState(false);
  const [paymentMode, setPaymentMode] = useState<"partial" | "location" | "full">("full");
  const [partialPercent, setPartialPercent] = useState(20);
  const [gatewayEnabled, setGatewayEnabled] = useState<boolean | null>(null);
  const [gatewayMode, setGatewayMode] = useState<"test" | "live" | "unconfigured">("unconfigured");
  const [message, setMessage] = useState("");
  const [receipt, setReceipt] = useState<string[]>([]);

  useEffect(() => {
    const sync = () => setCartIds(readServiceCart().map(entry => entry.item_id));
    window.addEventListener(SERVICE_CART_EVENT, sync);
    Promise.all([
      serviceRequest<{ categories: ServiceCategory[]; csrf_token: string }>("/react/api/services/catalog"),
      getJwtAuthIdentity(),
    ]).then(([catalog, identity]) => {
      setCategories(catalog.categories);
      setCsrf(catalog.csrf_token);
      const isCustomer = Boolean(identity.authenticated && isCustomerRole(identity.user?.role));
      setAuthenticated(isCustomer);
      if (isCustomer) {
        void getAddresses().then(result => {
          setAddresses(result.addresses);
          const chosen = readServiceLocation();
          const match = result.addresses.find(a => a.id === chosen?.addressId && a.latitude != null && a.longitude != null);
          setAddressId(current => current || match?.id || (chosen ? "" : result.addresses.find(a => a.is_default && a.latitude != null && a.longitude != null)?.id || result.addresses.find(a => a.latitude != null && a.longitude != null)?.id || ""));
        }).catch(error => setMessage(error instanceof Error ? error.message : "Unable to load saved addresses."))
          .finally(() => setAddressesLoaded(true));
      } else setAddressesLoaded(true);
    }).catch(err => setMessage(err instanceof Error ? err.message : "Unable to load checkout."));
    return () => window.removeEventListener(SERVICE_CART_EVENT, sync);
  }, []);

  useEffect(() => {
    let active = true;
    void serviceRequest<{ success: boolean; enabled: boolean; partial_percent: number; mode: "test" | "live" | "unconfigured" }>(
      "/react/api/services/payment-config",
    ).then(config => {
      if (!active) return;
      setGatewayEnabled(config.enabled);
      setPartialPercent(config.partial_percent || 20);
      setGatewayMode(config.mode);
    }).catch(() => {
      // Never proceed blindly if payment configuration could not be checked.
      if (active) setGatewayEnabled(false);
    });
    return () => { active = false; };
  }, []);

  const catalog = useMemo(() => categories.flatMap(cat => cat.items), [categories]);
  const cart = useMemo(
    () => cartIds.map(id => catalog.find(item => item.id === id)).filter((item): item is ServiceItem => Boolean(item)),
    [cartIds, catalog],
  );
  const total = cart.reduce((value, item) => value + (item.price_paise || 0), 0);
  const payNow = paymentMode === "location" ? 0 : paymentMode === "partial" ? Math.max(100, Math.ceil(total * partialPercent / 100)) : total;
  const paymentValid = paymentMode !== "partial" || payNow < total;
  const priced = cart.every(item => typeof item.price_paise === "number" && item.price_paise >= 100);
  const validTime = (value: string) => Boolean(value) && Number.isFinite(new Date(value).getTime()) && value >= minimumAppointment;
  const schedulesValid = validTime(appointment) && (!customize || cart.every(item => !(item.id in customTimes) || validTime(customTimes[item.id])));
  const requestItems = cart.map(item => ({ item_id: item.id,
    ...(customize && selected[item.id] ? { provider_id: selected[item.id], require_provider: true } : {}),
    ...(customize && item.id in customTimes && validTime(customTimes[item.id]) ? { appointment_at: new Date(customTimes[item.id]).toISOString() } : {}),
  }));
  const planKey = JSON.stringify({ addressId, appointment, mode, items: requestItems });
  const allProvidersAvailable = schedulesValid && plan?.key === planKey && plan.batches.length > 0;
  const hasVisitCharge = cart.some(item => item.pricing_mode !== "fixed");

  useEffect(() => {
    let cancelled = false;
    setProviders({});
    if (!addressId || !appointment || Number.isNaN(new Date(appointment).getTime())) return;
    if (!customize) return;
    void Promise.all(cart.map(async item => {
      const time = customTimes[item.id] ?? appointment;
      if (!time || Number.isNaN(new Date(time).getTime())) return;
      const appointmentISO = new Date(time).toISOString();
      const response = await serviceRequest<{ providers: Provider[] }>(`/react/api/services/providers?item_id=${encodeURIComponent(item.id)}&appointment_at=${encodeURIComponent(appointmentISO)}&address_id=${encodeURIComponent(addressId)}`);
      if (!cancelled) setProviders(existing => ({ ...existing, [item.id]: response.providers }));
    })).catch(error => { if (!cancelled) setMessage(error instanceof Error ? error.message : "Unable to check provider availability."); });
    return () => { cancelled = true; };
  }, [addressId, appointment, cart, customize, customTimes]);

  useEffect(() => {
    let cancelled = false;
    setPlan(null); setPlanError("");
    if (!authenticated || !addressId || !cart.length || !priced || !schedulesValid) return;
    const timer = window.setTimeout(() => {
      void serviceRequest<{ batches: PlannedBatch[] }>("/react/api/services/checkout/preview", csrf, {
        items: requestItems,
        address_id: addressId, appointment_at: new Date(appointment).toISOString(), assignment_mode: mode,
      }).then(result => { if (!cancelled) setPlan({ key: planKey, batches: result.batches }); })
        .catch(err => { if (!cancelled) setPlanError(err instanceof Error ? err.message : "Cannot check batch availability."); });
    }, 250);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [authenticated, addressId, cart, priced, appointment, csrf, mode, planKey, planRefresh, schedulesValid]);

  const remove = (id: string) => saveServiceCart(readServiceCart().filter(item => item.item_id !== id));
  async function pay(event: FormEvent) {
    event.preventDefault();
    if (!authenticated || !addressId || !cart.length || !priced || !allProvidersAvailable || !schedulesValid || !paymentValid || (paymentMode !== "location" && gatewayEnabled !== true) || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const Razorpay = paymentMode === "location" ? null : await loadRazorpay();
      const order = await serviceRequest<CheckoutOrder>("/react/api/services/checkout/create", csrf, {
        items: requestItems,
        address_id: addressId,
        appointment_at: new Date(appointment).toISOString(),
        assignment_mode: mode,
        expected_batches: plan?.batches,
        payment_mode: paymentMode, expected_online_amount_paise: payNow,
      });
      if (paymentMode === "location") {
        if (!order.booking_ids?.length) throw new Error("Booking confirmation was not received. Check My Bookings before retrying.");
        setReceipt(order.booking_ids); saveServiceCart([]); setMessage(order.message || "Booking confirmed. Pay at the service location.");
        setBusy(false); window.scrollTo({ top: 0, behavior: "smooth" }); return;
      }
      if (!Razorpay) throw new Error("Online payment is unavailable.");
      const instance = new Razorpay({
        key: order.key_id, amount: order.amount, currency: order.currency,
        name: order.name, description: `${cart.length} home service booking(s)`, order_id: order.order_id,
        theme: { color: "#02464f" },
        modal: { ondismiss: () => { setBusy(false); setPlanRefresh(v => v + 1); } },
        handler: (payment) => {
          setBusy(true);
          void serviceRequest<{ booking_ids: string[]; message: string }>("/react/api/services/checkout/verify", csrf, {
            checkout_id: order.checkout_id,
            razorpay_order_id: payment.razorpay_order_id,
            razorpay_payment_id: payment.razorpay_payment_id,
            razorpay_signature: payment.razorpay_signature,
          }).then(result => {
            setReceipt(result.booking_ids);
            saveServiceCart([]);
            setMessage(result.message);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }).catch(err => setMessage(`${err instanceof Error ? err.message : "Payment verification failed."} If you were charged, contact support with your payment ID: ${payment.razorpay_payment_id}`))
            .finally(() => setBusy(false));
        },
      });
      instance.on("payment.failed", () => setMessage("Payment failed or was declined. No booking was created."));
      instance.open();
    } catch (err) { setMessage(err instanceof Error ? err.message : "Unable to start service payment."); setPlanRefresh(v => v + 1); setBusy(false); }
  }

  return <div className="uc-home uc-checkout-page">
    <header className="uc-nav"><Link to="/" className="uc-brand" aria-label="QuikPro home"><img src={quikProLogo} alt="QuikPro" /></Link><nav className="uc-my-bookings-nav"><Link to="/my-bookings">My Bookings</Link><Link to="/home-services" className="uc-return"><ArrowLeft size={17}/> Continue exploring</Link></nav></header>
    <main className="uc-container uc-checkout-container">
      <div className="uc-checkout-title"><div className="uc-eyebrow"><LockKeyhole size={15}/> SECURE CHECKOUT</div><h1>Book your home services</h1><p>Review full service prices and any inspection-only charges before paying.</p></div>
      {message && <div className={receipt.length ? "uc-success-banner" : "uc-error-banner"} role="status">{message}</div>}
      {receipt.length > 0 ? <section className="uc-checkout-success"><CheckCircle2 size={60}/><h2>Booking confirmed!</h2><p>{paymentMode === "location" ? "Pay at the service location." : paymentMode === "partial" ? "Your advance payment was verified. Pay the balance at the service location." : "Payment was verified with Razorpay."} Your {receipt.length} service {receipt.length === 1 ? "booking is" : "bookings are"} placed.</p>{hasVisitCharge && <p className="uc-pricing-notice uc-pricing-visit">For site visits or civil consultations, only the visit/consultation charge is included. Any further work or materials require a separate quotation and agreement.</p>}<Link className="uc-primary-button" to="/my-bookings">View your service bookings</Link></section>
      : <div className="uc-checkout-grid"><section className="uc-checkout-details">
        {!cart.length && <div className="uc-checkout-card"><ShoppingBag size={34}/><h2>Your service cart is empty</h2><p>Choose services before heading to checkout.</p><Link to="/home-services" className="uc-primary-button">Browse services</Link></div>}
        {cart.length > 0 && <><div className="uc-checkout-card"><div className="uc-checkout-card-head"><h2>Selected services</h2><span>{cart.length} selected</span></div><div className="uc-group-default"><strong>Grouped booking by default</strong><small>All compatible services are assigned together. Different professionals are assigned only when necessary, unless you customize.</small><button type="button" className="uc-customize-button" onClick={() => { setCustomize(!customize); if (customize) { setCustomTimes({}); setSelected({}); setMode("group"); } }}>{customize ? "Reset to default grouped booking" : "Customize schedule or professional"}</button></div>{cart.map((item, index) => <div className="uc-checkout-line" key={item.id}><div className="uc-checkout-number">{index + 1}</div><div className="uc-checkout-line-detail"><h3>{item.name}</h3><small>{item.duration_minutes || 60} min estimated · {item.price_paise ? rupees(item.price_paise) : "Price not set"}</small>
          <div className={item.pricing_mode !== "fixed" ? "uc-pricing-notice uc-pricing-visit" : "uc-pricing-notice"}>
            <strong>{item.pricing_mode === "consultation" ? "Civil consultation fee only" : item.pricing_mode === "visit" ? "Visit charge only" : "Fixed service price"}</strong>
            <span>{item.pricing_mode === "consultation" ? "Only the consultation is paid for today. Actual construction, other work and materials require a separate quote." : item.pricing_mode === "visit" ? "This payment is for the site inspection. Work and materials are quoted separately after the visit." : "The displayed amount is the listed service price."}</span>
            {item.pricing_note && <span>{item.pricing_note}</span>}
          </div>
          {customize && <div className="uc-custom-service-options">
            <label className="uc-custom-toggle"><input type="checkbox" checked={item.id in customTimes} onChange={event => setCustomTimes(previous => { const next = {...previous}; if (event.target.checked) next[item.id] = appointment; else delete next[item.id]; return next; })}/> Schedule this service separately</label>
            {item.id in customTimes && <label>Separate date and time<input type="datetime-local" min={minimumAppointment} value={customTimes[item.id]} onChange={event => setCustomTimes(previous => ({...previous, [item.id]: event.target.value}))}/></label>}
            <label>Professional (optional)<select value={selected[item.id] || ""} onChange={event => setSelected(v => ({ ...v, [item.id]: event.target.value }))}><option value="">Auto-assign (group where possible)</option>{selected[item.id] && !(providers[item.id] || []).some(row => row.id === selected[item.id]) && <option value={selected[item.id]}>Previously selected professional</option>}{(providers[item.id] || []).map(row => <option key={row.id} value={row.id}>{row.name}{row.location ? ` — ${row.location}` : ""}</option>)}</select></label>
            {providers[item.id]?.length === 0 && <small>No professional starts this service at the selected time. Try another time or automatic assignment.</small>}
          </div>}</div><button className="uc-remove-button" type="button" onClick={() => remove(item.id)} aria-label={`Remove ${item.name}`}><Trash2 size={18}/></button></div>)}</div>
        <form id="service-payment-form" onSubmit={pay}><div className="uc-checkout-card"><h2><MapPin size={21}/> Service address</h2>
          <p>Select an address already saved in your account. The map coordinates determine which verified professionals can serve you.</p>
          {addressesLoaded && !addresses.length && <p className="uc-red-text">No address found. Add an address with a valid map location before booking.</p>}
          <div className="uc-service-address-options" role="radiogroup" aria-label="Saved service addresses">
            {addresses.map(saved => <label key={saved.id} className={`uc-service-address-card ${addressId === saved.id ? "selected" : ""}`}>
              <input type="radio" checked={addressId === saved.id} disabled={saved.latitude == null || saved.longitude == null}
                onChange={() => { setAddressId(saved.id); if (saved.latitude != null && saved.longitude != null) saveServiceLocation({ addressId: saved.id, latitude: saved.latitude, longitude: saved.longitude, label: `${saved.address_line1}, ${saved.city}` }); }}/>
              <span><strong>{saved.address_type.toUpperCase()}{saved.is_default ? " · Default" : ""}</strong>
                <small>{[saved.address_line1, saved.address_line2, saved.landmark, saved.city, saved.state, saved.postal_code].filter(Boolean).join(", ")}</small>
                {(saved.latitude == null || saved.longitude == null) && <em>Map location required — edit to add coordinates</em>}
              </span><Link to={`/addresses/${encodeURIComponent(saved.id)}/edit?return=service-checkout`} onClick={event => event.stopPropagation()}>Edit</Link>
            </label>)}
          </div>
          {homeLocation && !addressId && <p className="uc-pricing-notice">Selected on home page: {homeLocation.label}. Save and confirm your full address to continue.</p>}
          <Link className="uc-primary-button" to={`/addresses/new?return=service-checkout${homeLocation && !homeLocation.addressId ? "&from-location=1" : ""}`}>+ {homeLocation && !addressId ? "Confirm and save selected location" : "Add another address"}</Link>
        </div>
        <div className="uc-checkout-card"><h2><CalendarDays size={21}/> Appointment date & time</h2><label>Grouped visit start date and time<input required type="datetime-local" min={minimumAppointment} value={appointment} onChange={event => setAppointment(event.target.value)}/></label><small>One shared start time for all default groups. Each professional completes their assigned services sequentially; different professionals may work in parallel. Customized visits use their own selected time.</small></div>
        <div className="uc-checkout-card"><h2>Service groups &amp; assignment</h2>{customize ? <div className="uc-plan-mode">
          <label><input type="radio" checked={mode === "group"} onChange={() => setMode("group")}/> Group compatible services with the same professional (recommended)</label>
          <label><input type="radio" checked={mode === "separate"} onChange={() => setMode("separate")}/> Assign a different professional to every service</label>
        </div> : <p>Automatic grouping — use the fewest feasible professionals for your services.</p>}<small>{customize ? "Choose a separate time or a specific professional for any service above. Your choices must be available before payment." : "Review your provider-wise groups before paying. Individual services retain their own tracking and acceptance."}</small>
        {!schedulesValid && <p className="uc-red-text">Choose valid future dates and times for all appointments.</p>}
        {planError && <p className="uc-red-text" role="alert">{planError} <button type="button" onClick={() => setPlanRefresh(v => v + 1)}>Retry availability</button></p>}
        {addressId && schedulesValid && !planError && !allProvidersAvailable && <p>Checking compatible service batches…</p>}
        {allProvidersAvailable && plan?.batches.map((batch, index) => <div key={batch.batch_id || batch.provider_id} className="uc-batch-preview"><strong>{batch.batch_id?.includes(":custom:") ? "Separate visit" : "Grouped visit"} {index + 1} · {batch.provider_name}</strong><small> Visit starts {new Date(batch.items[0].appointment_at).toLocaleString("en-IN")}</small><ul>{batch.items.map(item => <li key={item.item_id}>{item.name} · {item.duration_minutes} min</li>)}</ul><strong>{rupees(batch.amount_paise)}</strong></div>)}
        </div></form></>}
      </section><aside className="uc-checkout-summary"><h2>Payment summary</h2>{cart.map(item => <div key={item.id}><span>{item.name}{item.pricing_mode === "consultation" ? " (consultation only)" : item.pricing_mode === "visit" ? " (visit only)" : ""}</span><strong>{item.price_paise ? rupees(item.price_paise) : "—"}</strong></div>)}<hr/><div className="uc-grand-total"><span>Total service charge</span><strong>{priced ? rupees(total) : "Pending pricing"}</strong></div>
          <fieldset disabled={busy} style={{border: "1px solid #ddd", borderRadius: 10, padding: 12, margin: "12px 0"}}><legend>Choose payment option</legend>
            {([{value:"partial",label:`Partial payment (${partialPercent}% advance)`},{value:"location",label:"Pay at location"},{value:"full",label:"Full pay online"}] as const).map(option => <label key={option.value} style={{display:"flex",alignItems:"center",gap:8,margin:"9px 0"}}><input type="radio" name="service-payment-mode" checked={paymentMode === option.value} onChange={() => setPaymentMode(option.value)}/>{option.label}</label>)}
          </fieldset><div><span>Pay now</span><strong>{rupees(payNow)}</strong></div><div><span>Pay at location</span><strong>{rupees(Math.max(0,total-payNow))}</strong></div>{!paymentValid && <p>Choose full pay or pay at location for this small total.</p>}{hasVisitCharge && <p className="uc-pricing-notice uc-pricing-visit"><strong>Important: site visits and civil consultation fees do not cover construction or repair work.</strong> Final work, material and project costs are quoted after inspection and are not included in this payment.</p>}
          <p className="uc-payment-note"><ShieldCheck size={17}/> {paymentMode === "location" ? "No online payment needed. Pay the assigned professional at the visit." : "Secure Razorpay payment. Bookings are confirmed after captured payment is verified."}</p>
          {paymentMode !== "location" && gatewayEnabled === null && <p className="uc-pricing-notice">Checking secure payment availability…</p>}
          {paymentMode !== "location" && gatewayEnabled === false && <p className="uc-login-alert">Online payments are currently unavailable. Ask the administrator to configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in the backend.</p>}
          {paymentMode !== "location" && gatewayEnabled === true && gatewayMode === "test" && <p className="uc-pricing-notice">Razorpay test mode is active. Payments here are simulated and no real money will be collected.</p>}
          {authenticated === false && <div className="uc-login-alert">Please <Link to="/react/login?next=%2Fservice-checkout">log in via email OTP</Link> as a customer to pay.</div>}{!priced && cart.length > 0 && <div className="uc-login-alert">The administrator must set a price for every service before online payment becomes available.</div>}<button type="submit" form="service-payment-form" className="uc-primary-button uc-checkout-pay" disabled={!cart.length || !authenticated || !addressId || !priced || !allProvidersAvailable || !schedulesValid || !paymentValid || (paymentMode !== "location" && gatewayEnabled !== true) || busy}><CreditCard size={19}/>{busy ? "Processing…" : paymentMode === "location" ? "Confirm booking · Pay at location" : `Pay securely ${priced ? rupees(payNow) : ""}`}</button><small className="uc-payment-fineprint">{paymentMode === "location" ? "No online charge will be made." : "No charge is made until you confirm the Razorpay payment."}</small></aside></div>}
    </main>
  </div>;
}
