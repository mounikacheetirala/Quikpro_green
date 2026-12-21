import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { serviceRequest, type ServiceCategory } from "../../../services/serviceMarketplaceApi";
import { adminServiceApi, loadAdminServiceCatalog } from "../../../services/adminServiceCatalogApi";
import "../../../styles/core-admin.css";
import "../../../styles/service-admin-theme.css";
import { ServiceLocationKycDisclosure } from "../../../components/location/ServiceLocationKycDisclosure";

type KycPolicy = "full" | "aadhaar_only" | "bank_only" | "skip";
interface ProviderSummary {
  id: string; name: string; email: string; status: string;
  verification_status: string; kyc_status: string; kyc_policy: KycPolicy;
  custom_service_request: string; service_item_ids: string[];
  aadhaar_last4?: string; bank_masked?: string;
  service_accepting_bookings?: boolean;
  service_radius_km?: number | null; latitude?: number | null; longitude?: number | null;
  location_kyc_status?: string; location_request_pending?: boolean;
  service_requests?: { id: string; message: string; created_at: string; status: string }[];
}
const POLICY_OPTIONS: { value: KycPolicy; label: string; note: string }[] = [
  { value: "full", label: "Aadhaar + bank", note: "Both steps must pass review" },
  { value: "aadhaar_only", label: "Aadhaar only", note: "Bank KYC is waived" },
  { value: "bank_only", label: "Bank only", note: "Aadhaar KYC is waived" },
  { value: "skip", label: "Skip KYC", note: "Neither step is requested" },
];

function ProviderEditor({ provider, categories, csrf, refresh }: {
  provider: ProviderSummary; categories: ServiceCategory[]; csrf: string; refresh: () => Promise<void>;
}) {
  const [selected, setSelected] = useState<string[]>(provider.service_item_ids || []);
  const [custom, setCustom] = useState(provider.custom_service_request || "");
  const [policy, setPolicy] = useState<KycPolicy>(provider.kyc_policy || "full");
  const [reason, setReason] = useState("");
  const [reviewSection, setReviewSection] = useState<"aadhaar" | "bank">("aadhaar");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const endpoint = `${adminServiceApi}/providers/${encodeURIComponent(provider.id)}`;
  const isApproved = provider.status === "approved";
  const manualSection = policy === "bank_only" ? "bank" : policy === "aadhaar_only" ? "aadhaar" : reviewSection;

  async function submit(endpointSuffix: string, body: unknown, success: string) {
    setBusy(endpointSuffix); setNotice("");
    try {
      const result = await serviceRequest<{ success: true; message: string }>(`${endpoint}/${endpointSuffix}`, csrf, body);
      setNotice(result.message || success);
      await refresh();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Unable to save provider changes.");
    } finally { setBusy(""); }
  }
  function toggle(id: string) {
    setSelected(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id]);
  }
  function recordManualKyc(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body = {
      section: manualSection,
      holder_name: String(data.get("holder_name") || "").trim(),
      last4: String(data.get("last4") || "").trim(),
      ifsc: String(data.get("ifsc") || "").trim(),
      bank_name: String(data.get("bank_name") || "").trim(),
      bank_branch: String(data.get("bank_branch") || "").trim(),
      bank_imps_reference: String(data.get("bank_imps_reference") || "").trim(),
      aadhaar_dob: String(data.get("aadhaar_dob") || "").trim(),
      aadhaar_gender: String(data.get("aadhaar_gender") || "").trim(),
      aadhaar_care_of: String(data.get("aadhaar_care_of") || "").trim(),
      aadhaar_address_line1: String(data.get("aadhaar_address_line1") || "").trim(),
      aadhaar_address_line2: String(data.get("aadhaar_address_line2") || "").trim(),
      aadhaar_city: String(data.get("aadhaar_city") || "").trim(),
      aadhaar_district: String(data.get("aadhaar_district") || "").trim(),
      aadhaar_state: String(data.get("aadhaar_state") || "").trim(),
      aadhaar_pincode: String(data.get("aadhaar_pincode") || "").trim(),
      reason: String(data.get("review_reason") || "").trim(),
    };
    void submit("kyc-record", body, "Manually reviewed KYC saved.");
  }

  return <article className="ca-catalog-card" key={provider.id}>
    <div className="ca-catalog-header">
      <div className="ca-catalog-title"><div className="ca-category-thumb placeholder">{provider.name?.charAt(0) || "S"}</div>
        <div><h2>{provider.name || "Service partner"}</h2><p>{provider.email}</p>
          <div className="ca-meta-row"><span>Account: {provider.status}</span><span>KYC: {provider.kyc_status || provider.verification_status}</span>
            <span>Services assigned: {provider.service_item_ids.length}</span></div></div></div>
      <div className="ca-actions"><Link className="ca-button secondary small" to={`/admin/accounts/${encodeURIComponent(provider.id)}`}>Account approval</Link>
        <Link className="ca-button secondary small" to={`/admin/seller-verifications/${encodeURIComponent(provider.id)}`}>KYC audit</Link></div>
    </div>
    <details className="sa-provider-section"><summary>Assign / edit this provider's services</summary>
      <p>Only the administrator can assign services; applicants cannot choose them at registration or later.</p>
      <fieldset className="sa-select-services"><legend>Service catalogue</legend>
        {categories.map(group => <details key={group.id}><summary>{group.name}</summary><div className="sa-service-options">
          {group.items.map(item => <label className="sa-service-option" key={item.id}>
            <input type="checkbox" checked={selected.includes(item.id)} onChange={() => toggle(item.id)} disabled={(!item.is_active || !group.is_active) && !selected.includes(item.id) || Boolean(busy)} />{item.name}</label>)}</div></details>)}
      </fieldset>
      <label className="sa-provider-field">Unlisted service request (admin-only)<input value={custom} maxLength={300} onChange={e => setCustom(e.target.value)} /></label>
      <button className="ca-button primary" disabled={Boolean(busy)} onClick={() => void submit("assign", { service_item_ids: selected.filter(id => categories.some(c => c.is_active && c.items.some(i => i.id === id && i.is_active))), custom_service_request: custom }, "Assigned services updated.")}>
        {busy === "assign" ? "Saving…" : "Save assigned services"}</button>
    </details>
    <ServiceLocationKycDisclosure providerId={provider.id} csrf={csrf} />
    <details className="sa-provider-section"><summary>Configure KYC requirements</summary>
      <label className="sa-provider-field">Required verification
        <select value={policy} onChange={e => setPolicy(e.target.value as KycPolicy)} disabled={Boolean(busy)}>
          {POLICY_OPTIONS.map(p => <option value={p.value} key={p.value}>{p.label}</option>)}
        </select></label>
      <p>{POLICY_OPTIONS.find(p => p.value === policy)?.note}. Changing policy resets any earlier onboarding approvals for these steps.</p>
      <label className="sa-provider-field">Reason for change (audit required)
        <textarea required minLength={10} maxLength={500} rows={3} value={reason} onChange={e => setReason(e.target.value)}
          placeholder="Explain why this provider requires these checks or why they are waived" /></label>
      <button className="ca-button primary" disabled={Boolean(busy) || reason.trim().length < 10} onClick={() => void submit("kyc-policy", { policy, reason }, "KYC policy saved.")}>
        {busy === "kyc-policy" ? "Saving…" : "Save KYC requirements"}</button>
      {!isApproved && <p>Saved requirements apply once the provider's account is approved.</p>}
      {policy === "skip" && <p>Skipped KYC permits service-booking eligibility after account approval and assignment, but does not verify the payout account.</p>}
    </details>
    {isApproved && policy !== "skip" && <details className="sa-provider-section"><summary>Manually update reviewed Aadhaar / bank details</summary>
      <p>Only use this after checking documentation. For Aadhaar, store the last four digits only. Manual review is not external bank account verification.</p>
      <form className="sa-provider-manual" onSubmit={recordManualKyc} autoComplete="off">
        <label>Document type<select value={manualSection} onChange={e => setReviewSection(e.target.value as "aadhaar" | "bank")}>
          {policy !== "bank_only" && <option value="aadhaar">Aadhaar</option>}
          {policy !== "aadhaar_only" && <option value="bank">Bank</option>}
        </select></label>
        <label>{manualSection === "aadhaar" ? "Aadhaar holder name" : "Bank account holder name"}
          <input name="holder_name" minLength={2} maxLength={160} required placeholder="Holder name, not ID/phone number" /></label>
        <label>{manualSection === "aadhaar" ? "Aadhaar last 4 digits" : "Bank account last 4 digits"}
          <input name="last4" pattern="[0-9]{4}" inputMode="numeric" maxLength={4} required placeholder="1234" /></label>
        {manualSection === "aadhaar" && <>
          <label>Date of birth<input name="aadhaar_dob" type="date" max={new Date().toISOString().slice(0, 10)} required /></label>
          <label>Gender<select name="aadhaar_gender" defaultValue="" required>
            <option value="">Select gender</option><option value="Male">Male</option><option value="Female">Female</option>
            <option value="Other">Other</option><option value="Prefer not to say">Prefer not to say</option>
          </select></label>
          <label>Care of (optional)<input name="aadhaar_care_of" maxLength={160} /></label>
          <label>Address line 1<input name="aadhaar_address_line1" maxLength={200} required /></label>
          <label>Address line 2 (optional)<input name="aadhaar_address_line2" maxLength={200} /></label>
          <label>City or town<input name="aadhaar_city" maxLength={100} required /></label>
          <label>District (optional)<input name="aadhaar_district" maxLength={100} /></label>
          <label>State<input name="aadhaar_state" maxLength={100} required /></label>
          <label>PIN code<input name="aadhaar_pincode" pattern="[0-9]{6}" inputMode="numeric" maxLength={6} required /></label>
        </>}
        {manualSection === "bank" && <>
          <label>IFSC<input name="ifsc" pattern="[A-Za-z]{4}0[A-Za-z0-9]{6}" maxLength={11} required /></label>
          <label>Bank name<input name="bank_name" maxLength={160} required /></label>
          <label>Bank branch<input name="bank_branch" maxLength={160} required /></label>
          <label>IMPS reference (optional)<input name="bank_imps_reference" maxLength={80} placeholder="Only if a transfer occurred" /></label>
        </>}
        <label>Review reason<textarea name="review_reason" required minLength={10} maxLength={500} rows={3} /></label>
        <button className="ca-button success" type="submit" disabled={Boolean(busy)}>{busy === "kyc-record" ? "Saving…" : "Save reviewed details"}</button>
      </form>
      {(provider.aadhaar_last4 || provider.bank_masked) && <p>Existing review: Aadhaar ••••{provider.aadhaar_last4 || "—"}; bank {provider.bank_masked || "—"}</p>}
    </details>}
    {provider.service_requests?.length ? <div className="ca-alert info"><strong>Requests for additional services</strong>
      {provider.service_requests.map(request => <p key={request.id}>• {request.message}</p>)}</div> : null}
    {notice && <p className="ca-alert info" role="status">{notice}</p>}
  </article>;
}

/** Management is admin-only; catalog creation is in the separate service catalogue page. */
export function AdminServicesPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [providers, setProviders] = useState<ProviderSummary[]>([]);
  const [csrf, setCsrf] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [working, setWorking] = useState(false);

  const reload = useCallback(async () => {
    try {
      const [catalog, result] = await Promise.all([
        loadAdminServiceCatalog(),
        serviceRequest<{ success: boolean; providers: ProviderSummary[] }>(`${adminServiceApi}/providers`),
      ]);
      setCategories(catalog.categories); setCsrf(catalog.csrf_token); setProviders(result.providers);
    } catch (err) {
      const text = err instanceof Error ? err.message : "Unable to load providers.";
      if (/sign in|access denied/i.test(text)) navigate(`/react/login?next=${encodeURIComponent(location.pathname)}`, { replace: true });
      else setMessage(text);
    }
  }, [location.pathname, navigate]);
  useEffect(() => { void reload(); }, [reload]);

  async function createProvider(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!csrf) return;
    const formElement = event.currentTarget;
    const body = { ...Object.fromEntries(new FormData(formElement)), service_item_ids: selected };
    setWorking(true); setMessage("");
    try {
      const response = await serviceRequest<{ success: boolean; message: string }>(`${adminServiceApi}/providers`, csrf, body);
      setMessage(response.message || "Service partner created.");
      formElement.reset(); setSelected([]); await reload();
    } catch (err) { setMessage(err instanceof Error ? err.message : "Unable to create provider."); }
    finally { setWorking(false); }
  }
  function toggle(id: string) { setSelected(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id]); }

  return <main className="ca-page ca-page-container sa-admin-page">
    <section className="ca-heading"><div><span className="ca-eyebrow">Home-services operations</span><h1>Service Partners &amp; KYC</h1>
      <p>Only admins assign services and control required Aadhaar or bank checks for each provider.</p></div>
      <div className="ca-actions"><Link className="ca-button secondary" to="/admin/services">Service Catalogue</Link><Link className="ca-button secondary" to="/admin/accounts">Account Approvals</Link><Link className="ca-button primary" to="/admin/services/jobs">Service bookings &amp; assignments</Link></div>
    </section>
    {message && <div className="ca-alert info" role="status">{message}</div>}
    <section className="ca-catalog-list"><h2>Registered service partners</h2>
      {providers.length ? providers.map(row => <ProviderEditor key={row.id} provider={row} categories={categories} csrf={csrf} refresh={reload} />)
      : <p>No service partners have registered.</p>}
    </section>
    <section className="ca-form-shell"><form className="ca-form-card" onSubmit={event => void createProvider(event)}>
      <div className="ca-section-heading"><div><span className="ca-eyebrow">Admin registration</span><h2>Create Service Partner</h2>
        <p>Admin can assign offerings now or later. Provider will complete only the required KYC steps after approval.</p></div></div>
      <div className="ca-two-column"><label>Full name<input name="full_name" required /></label><label>Email<input name="email" type="email" required /></label></div>
      <div className="ca-two-column"><label>Contact number<input name="phone" type="tel" required /></label><label>Business name<input name="business_name" required /></label></div>
      <p>Location verification happens separately from account registration. Create the provider now, then use Location KYC above to enter or verify the address and map coordinates.</p>
      <fieldset className="sa-select-services"><legend>Assign services (admin-only)</legend>
        {categories.filter(c => c.is_active).map(category => <details key={category.id}><summary>{category.name}</summary><div className="sa-service-options">{category.items.filter(item => item.is_active).map(item =>
          <label key={item.id} className="sa-service-option"><input type="checkbox" checked={selected.includes(item.id)} onChange={() => toggle(item.id)} />{item.name}</label>
        )}</div></details>)}
      </fieldset>
      <div className="ca-actions end"><button className="ca-button primary" type="submit" disabled={working || !csrf}>{working ? "Creating…" : "Create Provider"}</button></div>
    </form></section>
  </main>;
}
