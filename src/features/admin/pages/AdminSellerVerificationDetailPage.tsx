import { type FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import {
  getAdminSellerVerificationDetail,
  isAuthenticationError,
  isCsrfError,
  submitAdminBankDecision,
  submitAdminKycDecision,
  submitAdminServiceKyc,
  getAdminServiceKycDocuments,
  uploadAdminServiceKycDocument,
  deleteAdminServiceKycDocument,
  adminServiceKycDocumentDownloadUrl,
  type AdminKycDocument,
  type AdminKycDocumentCategory,
  verificationArtifactUrl,
  type SellerVerificationUser,
  type VerificationState,
} from "../../../services/sellerVerificationApi";
import "../../../styles/seller-verification.css";
import { ServiceLocationKycDisclosure } from "../../../components/location/ServiceLocationKycDisclosure";

function formatValue(value: unknown): string {
  const text = String(value ?? "").trim();
  return text || "—";
}

function formatAddress(address: Record<string, unknown>): string {
  return [
    address.co,
    address.house,
    address.street,
    address.lm,
    address.loc,
    address.vtc,
    address.dist,
    address.state,
    address.pc,
    address.country,
  ]
    .map((part) => String(part || "").trim())
    .filter(Boolean)
    .join(", ");
}

interface DecisionPanelProps {
  title: string;
  description: string;
  disabled: boolean;
  busy: boolean;
  onSubmit: (action: "approve" | "reject", reason: string) => Promise<void>;
}

function DecisionPanel({
  title,
  description,
  disabled,
  busy,
  onSubmit,
}: DecisionPanelProps) {
  const [action, setAction] = useState<"approve" | "reject">("approve");
  const [reason, setReason] = useState("");
  const [localError, setLocalError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError("");

    if (action === "reject" && !reason.trim()) {
      setLocalError("A rejection reason is required.");
      return;
    }

    await onSubmit(action, reason.trim());
    setReason("");
  }

  return (
    <form className="verification-decision-panel" onSubmit={handleSubmit}>
      <h3>{title}</h3>
      <p>{description}</p>

      {localError && (
        <div className="verification-alert danger" role="alert">
          {localError}
        </div>
      )}

      <div className="verification-decision-options">
        <label>
          <input
            type="radio"
            name={`${title}-decision`}
            value="approve"
            checked={action === "approve"}
            onChange={() => setAction("approve")}
            disabled={disabled || busy}
          />
          Approve
        </label>
        <label>
          <input
            type="radio"
            name={`${title}-decision`}
            value="reject"
            checked={action === "reject"}
            onChange={() => setAction("reject")}
            disabled={disabled || busy}
          />
          Reject
        </label>
      </div>

      {action === "reject" && (
        <label className="verification-field">
          <span>Rejection reason</span>
          <textarea
            rows={4}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Explain what the provider must correct…"
            disabled={disabled || busy}
            required
          />
        </label>
      )}

      <button
        className={`verification-button ${action === "approve" ? "primary" : "danger"}`}
        type="submit"
        disabled={disabled || busy}
      >
        {busy
          ? "Saving…"
          : action === "approve"
            ? `Approve ${title}`
            : `Reject ${title}`}
      </button>

      {disabled && (
        <small>This decision is unavailable in the current verification status.</small>
      )}
    </form>
  );
}

export function AdminSellerVerificationDetailPage() {
  const { sellerId = "" } = useParams();
  const navigate = useNavigate();
  const [seller, setSeller] = useState<SellerVerificationUser | null>(null);
  const [verification, setVerification] = useState<VerificationState | null>(null);
  const [csrfToken, setCsrfToken] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<"kyc" | "bank" | "service" | "">("");
  const [serviceMode, setServiceMode] = useState<"skip" | "manual">("manual");
  const [serviceReason, setServiceReason] = useState("");
  const [kycDocuments, setKycDocuments] = useState<AdminKycDocument[]>([]);
  const [documentCategory, setDocumentCategory] = useState<AdminKycDocumentCategory>("aadhaar_front");
  const [selectedDocuments, setSelectedDocuments] = useState<File[]>([]);
  const [documentMessage, setDocumentMessage] = useState("");
  const [documentError, setDocumentError] = useState("");
  const [documentBusy, setDocumentBusy] = useState(false);
  const [skipDocumentsForNow, setSkipDocumentsForNow] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadDetail() {
    if (!sellerId) {
      setError("Provider ID is missing.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const payload = await getAdminSellerVerificationDetail(sellerId);
      setSeller(payload.seller || null);
      setVerification(payload.verification || null);
      setCsrfToken(payload.csrf_token || "");
      if (payload.seller?.account_type === "service") {
        try {
          const docs = await getAdminServiceKycDocuments(sellerId);
          setKycDocuments(docs.documents || []);
        } catch (docsError) {
          setDocumentError(docsError instanceof Error ? docsError.message : "Unable to load attached documents.");
        }
      }
    } catch (requestError) {
      if (isAuthenticationError(requestError)) {
        navigate(
          `/react/login?next=${encodeURIComponent(
            `/admin/seller-verifications/${sellerId}`,
          )}`,
          { replace: true },
        );
        return;
      }

      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load provider verification.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadDetail();
    // sellerId is the only route input; loadDetail intentionally stays local.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sellerId]);

  async function handleDecision(
    kind: "kyc" | "bank",
    action: "approve" | "reject",
    reason: string,
  ) {
    if (!sellerId || !csrfToken) {
      setError("Security token unavailable. Refresh the page and try again.");
      return;
    }

    setBusyAction(kind);
    setError("");
    setMessage("");

    try {
      const payload =
        kind === "kyc"
          ? await submitAdminKycDecision(
            sellerId,
            csrfToken,
            action,
            reason,
          )
          : await submitAdminBankDecision(
            sellerId,
            csrfToken,
            action,
            reason,
          );

      setSeller(payload.seller || seller);
      setVerification(payload.verification || verification);
      setCsrfToken(payload.csrf_token || csrfToken);
      setMessage(payload.message || "Verification decision saved.");
    } catch (requestError) {
      if (isCsrfError(requestError)) {
        window.location.reload();
        return;
      }

      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to save verification decision.",
      );
    } finally {
      setBusyAction("");
    }
  }

  async function handleDocumentUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!sellerId || !csrfToken || selectedDocuments.length === 0) return;
    setDocumentBusy(true);
    setDocumentError("");
    setDocumentMessage("");
    const formElement = event.currentTarget;
    let completed = 0;
    try {
      for (const file of selectedDocuments) {
        if (file.size > 15 * 1024 * 1024 || file.size < 1) {
          throw new Error(`${file.name}: choose a non-empty file no larger than 15 MB.`);
        }
        await uploadAdminServiceKycDocument(sellerId, csrfToken, documentCategory, file);
        completed++;
      }
      const payload = await getAdminServiceKycDocuments(sellerId);
      setKycDocuments(payload.documents || []);
      setSelectedDocuments([]);
      formElement.reset();
      setSkipDocumentsForNow(false);
      setDocumentMessage(`${completed} document(s) saved privately. You can add more at any time.`);
    } catch (uploadError) {
      const latest = await getAdminServiceKycDocuments(sellerId).catch(() => null);
      if (latest) setKycDocuments(latest.documents || []);
      if (isCsrfError(uploadError)) {
        window.location.reload();
        return;
      }
      setDocumentError(`${completed} uploaded. ${uploadError instanceof Error ? uploadError.message : "Unable to upload documents."}`);
    } finally {
      setDocumentBusy(false);
    }
  }

  async function removeDocument(doc: AdminKycDocument) {
    if (!sellerId || !csrfToken) return;
    if (!window.confirm(`Permanently delete ${doc.filename} from the private KYC document folder?`)) return;
    setDocumentBusy(true);
    setDocumentError("");
    try {
      await deleteAdminServiceKycDocument(sellerId, doc.id, csrfToken);
      setKycDocuments((old) => old.filter((row) => row.id !== doc.id));
      setDocumentMessage("Document deleted from OneDrive and the provider record.");
    } catch (deleteError) {
      if (isCsrfError(deleteError)) { window.location.reload(); return; }
      setDocumentError(deleteError instanceof Error ? deleteError.message : "Unable to delete document.");
    } finally {
      setDocumentBusy(false);
    }
  }

  async function handleServiceKyc(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    if (!sellerId || !csrfToken) {
      setError("Refresh this page to restore the security token.");
      return;
    }
    setError("");
    setMessage("");
    setBusyAction("service");
    const form = new FormData(formElement);
    try {
      const payload = await submitAdminServiceKyc(sellerId, csrfToken, {
        mode: serviceMode,
        reason: serviceReason.trim(),
        ...(serviceMode === "manual" ? {
          aadhaar_name: String(form.get("aadhaar_name") || "").trim(),
          aadhaar_last4: String(form.get("aadhaar_last4") || "").trim(),
          aadhaar_dob: String(form.get("aadhaar_dob") || "").trim(),
          aadhaar_gender: String(form.get("aadhaar_gender") || "").trim(),
          aadhaar_care_of: String(form.get("aadhaar_care_of") || "").trim(),
          aadhaar_address_line1: String(form.get("aadhaar_address_line1") || "").trim(),
          aadhaar_address_line2: String(form.get("aadhaar_address_line2") || "").trim(),
          aadhaar_city: String(form.get("aadhaar_city") || "").trim(),
          aadhaar_district: String(form.get("aadhaar_district") || "").trim(),
          aadhaar_state: String(form.get("aadhaar_state") || "").trim(),
          aadhaar_pincode: String(form.get("aadhaar_pincode") || "").trim(),
          bank_holder: String(form.get("bank_holder") || "").trim(),
          bank_account: String(form.get("bank_account") || "").trim(),
          bank_ifsc: String(form.get("bank_ifsc") || "").trim(),
          bank_name: String(form.get("bank_name") || "").trim(),
          bank_branch: String(form.get("bank_branch") || "").trim(),
          bank_imps_reference: String(form.get("bank_imps_reference") || "").trim(),
        } : {}),
      });
      setSeller(payload.seller || seller);
      setVerification(payload.verification || verification);
      setCsrfToken(payload.csrf_token || csrfToken);
      setMessage(payload.message || "KYC decision saved.");
      setServiceReason("");
      // Keep entered details visible for subsequent corrections instead of
      // wiping the form. Account identifiers remain last-four-only.
    } catch (requestError) {
      if (isCsrfError(requestError)) {
        window.location.reload();
        return;
      }
      setError(requestError instanceof Error ? requestError.message : "Unable to save KYC.");
    } finally {
      setBusyAction("");
    }
  }

  if (loading) {
    return (
      <main className="verification-page wide">
        <div className="verification-container">
          <section className="verification-loading" aria-busy="true">
            <div className="verification-spinner" />
            <p>Loading provider verification…</p>
          </section>
        </div>
      </main>
    );
  }

  if (error && !verification) {
    return (
      <main className="verification-page">
        <div className="verification-container">
          <section className="verification-error" role="alert">
            <h1>Provider verification unavailable</h1>
            <p>{error}</p>
            <Link
              className="verification-button secondary"
              to="/admin/seller-verifications"
            >
              Back to Reviews
            </Link>
          </section>
        </div>
      </main>
    );
  }

  if (!seller || !verification) return null;

  const identity = verification.kyc?.aadhaar_preview?.identity || {};
  const address = verification.kyc?.aadhaar_preview?.address || {};
  const artifactUrls = verification.artifact_urls || {};

  return (
    <main className="verification-page wide">
      <div className="verification-container">
        <section className="verification-heading">
          <div>
            <span className="verification-eyebrow">Administrator review</span>
            <h1>{seller.full_name || "Provider verification"}</h1>
            <p>
              Review identity, bank details and the complete onboarding history.
            </p>
          </div>

          <Link
            className="verification-button secondary"
            to="/admin/seller-verifications"
          >
            Back to Reviews
          </Link>
        </section>

        {message && <div className="verification-alert success">{message}</div>}
        {error && <div className="verification-alert danger">{error}</div>}

        <section className="verification-detail-hero">
          <div>
            <span className="verification-eyebrow">Service partner</span>
            <h2>{seller.business_name || seller.full_name}</h2>
            <p>{seller.email} · {seller.phone || "No phone"}</p>
          </div>
          <span className={`verification-status ${verification.status === "COMPLETED"
              ? "completed"
              : ["KYC_SUBMITTED", "BANK_SUBMITTED"].includes(verification.status)
                ? "review"
                : ["KYC_REJECTED", "BANK_REJECTED"].includes(verification.status)
                  ? "rejected"
                  : "neutral"
            }`}>
            {verification.status.replace(/_/g, " ")}
          </span>
        </section>

        <section className="verification-detail-grid">
          <article className="verification-card">
            <span className="verification-eyebrow">Provider profile</span>
            <h2>Account details</h2>
            <dl className="verification-detail-list">
              <div><dt>Name</dt><dd>{formatValue(seller.full_name)}</dd></div>
              <div><dt>Email</dt><dd>{formatValue(seller.email)}</dd></div>
              <div><dt>Phone</dt><dd>{formatValue(seller.phone)}</dd></div>
              <div><dt>Business</dt><dd>{formatValue(seller.business_name)}</dd></div>
              <div><dt>Service address</dt><dd>{formatValue(seller.pickup_address)}</dd></div>
            </dl>
          </article>

          <article className="verification-card">
            <span className="verification-eyebrow">Aadhaar KYC</span>
            <h2>Identity record</h2>
            <dl className="verification-detail-list">
              <div><dt>KYC status</dt><dd>{formatValue(verification.kyc?.status).replace(/_/g, " ")}</dd></div>
              <div><dt>Name</dt><dd>{formatValue(identity.name)}</dd></div>
              <div><dt>Date of birth</dt><dd>{formatValue(identity.dob)}</dd></div>
              <div><dt>Gender</dt><dd>{formatValue(identity.gender)}</dd></div>
              <div><dt>Aadhaar</dt><dd className="sensitive-value">{formatValue(identity.uid_number || identity.uid_masked)}</dd></div>
              <div><dt>Address</dt><dd>{formatAddress(address as Record<string, unknown>) || "—"}</dd></div>
            </dl>

            <div className="verification-artifact-actions">
              {artifactUrls.photo && (
                <a
                  className="verification-button secondary small"
                  href={verificationArtifactUrl(artifactUrls.photo)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open Aadhaar Photo
                </a>
              )}
              {artifactUrls.xml && (
                <a
                  className="verification-button secondary small"
                  href={verificationArtifactUrl(artifactUrls.xml)}
                >
                  Download Protected XML
                </a>
              )}
            </div>
          </article>

          <article className="verification-card">
            <span className="verification-eyebrow">Settlement account</span>
            <h2>Bank record</h2>
            <dl className="verification-detail-list">
              <div><dt>Bank status</dt><dd>{formatValue(verification.bank?.status).replace(/_/g, " ")}</dd></div>
              <div><dt>Account holder</dt><dd>{formatValue(verification.bank?.holder_name)}</dd></div>
              <div><dt>Account number</dt><dd className="sensitive-value">{formatValue(verification.bank?.account_number || verification.bank?.account_number_masked)}</dd></div>
              <div><dt>IFSC</dt><dd>{formatValue(verification.bank?.ifsc)}</dd></div>
              <div><dt>Bank</dt><dd>{formatValue(verification.bank?.bank_name)}</dd></div>
              <div><dt>Branch</dt><dd>{formatValue(verification.bank?.branch_name)}</dd></div>
              <div><dt>IMPS reference</dt><dd>{formatValue(verification.bank?.imps_reference)}</dd></div>
            </dl>
          </article>
        </section>

        {seller.account_type === "service" && <ServiceLocationKycDisclosure providerId={sellerId} csrf={csrfToken} />}

        <section className="verification-decision-grid">
          <DecisionPanel
            title="KYC"
            description="Approve the submitted Aadhaar KYC or reject it with a correction reason."
            disabled={verification.status !== "KYC_SUBMITTED"}
            busy={busyAction === "kyc"}
            onSubmit={(action, reason) =>
              handleDecision("kyc", action, reason)
            }
          />

          <DecisionPanel
            title="Bank"
            description="Approve the submitted settlement account or return it to the provider."
            disabled={verification.status !== "BANK_SUBMITTED"}
            busy={busyAction === "bank"}
            onSubmit={(action, reason) =>
              handleDecision("bank", action, reason)
            }
          />
        </section>

        {seller.account_type === "service" && (
          <section className="verification-card verification-admin-resolution">
            <span className="verification-eyebrow">Service partner</span>
            <h2>Admin KYC options</h2>
            <p>Approve the provider account first. You can waive KYC with a reason or enter manually reviewed Aadhaar and bank details. Supporting photos/documents are optional now and can be uploaded later, even after KYC is completed or waived.</p>
            {verification.admin_resolution && (
              <p className="verification-alert success">
                Current decision: {verification.admin_resolution.mode === "skip" ? "KYC waived" : "Manual KYC"} · {verification.admin_resolution.reason}
              </p>
            )}
            <form onSubmit={handleServiceKyc} autoComplete="off">
              <div className="verification-decision-options">
                <label><input type="radio" name="service-mode" checked={serviceMode === "manual"}
                  onChange={() => setServiceMode("manual")} disabled={busyAction !== ""}/>Enter KYC manually</label>
                <label><input type="radio" name="service-mode" checked={serviceMode === "skip"}
                  onChange={() => setServiceMode("skip")} disabled={busyAction !== ""}/>Skip KYC</label>
              </div>
              {serviceMode === "manual" && (
                <div className="verification-manual-section-stack">
                  <fieldset className="verification-manual-section">
                    <legend>Aadhaar identity details</legend>
                    <p>Enter information reviewed by the administrator. Store only the last 4 Aadhaar digits, never the complete number.</p>
                    <div className="verification-manual-fields">
                      <label>Aadhaar holder name<input name="aadhaar_name" required maxLength={160} defaultValue={identity.name || ""} placeholder="Name as shown on document" /></label>
                      <label>Aadhaar last 4 digits<input name="aadhaar_last4" required inputMode="numeric" pattern="[0-9]{4}" maxLength={4} defaultValue={identity.uid_last4 || ""} placeholder="1234" /></label>
                      <label>Date of birth<input name="aadhaar_dob" type="date" required max={new Date().toISOString().slice(0, 10)} defaultValue={identity.dob || ""} /></label>
                      <label>Gender<select name="aadhaar_gender" required defaultValue={identity.gender || ""}>
                        <option value="">Select gender</option>
                        <option value="Male">Male</option><option value="Female">Female</option>
                        <option value="Other">Other</option><option value="Prefer not to say">Prefer not to say</option>
                      </select></label>
                    </div>
                    <h4>Aadhaar address</h4>
                    <div className="verification-manual-fields">
                      <label>Care of (optional)<input name="aadhaar_care_of" maxLength={160} defaultValue={String(address.co || "")} /></label>
                      <label>Address line 1<input name="aadhaar_address_line1" maxLength={200} required defaultValue={String(address.house || "")} placeholder="House number / building" /></label>
                      <label>Address line 2 (optional)<input name="aadhaar_address_line2" maxLength={200} defaultValue={String(address.street || "")} placeholder="Street, landmark" /></label>
                      <label>City / town<input name="aadhaar_city" maxLength={100} required defaultValue={String(address.vtc || "")} /></label>
                      <label>District (optional)<input name="aadhaar_district" maxLength={100} defaultValue={String(address.dist || "")} /></label>
                      <label>State<input name="aadhaar_state" maxLength={100} required defaultValue={String(address.state || "")} /></label>
                      <label>PIN code<input name="aadhaar_pincode" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} defaultValue={String(address.pc || "")} placeholder="500001" /></label>
                    </div>
                  </fieldset>
                  <fieldset className="verification-manual-section">
                    <legend>Bank settlement account details</legend>
                    <p>Manual entry records what the admin reviewed; it does not validate the account or enable payouts.</p>
                    <div className="verification-manual-fields">
                      <label>Bank account holder<input name="bank_holder" required maxLength={160} defaultValue={verification.bank?.holder_name || ""} /></label>
                      <label>Bank account last 4 digits<input name="bank_account" required inputMode="numeric" pattern="[0-9]{4}" maxLength={4} defaultValue={String(verification.bank?.account_number_masked || "").slice(-4).replace(/\D/g, "")} placeholder="1234" /></label>
                      <label>IFSC<input name="bank_ifsc" required pattern="[A-Za-z]{4}0[A-Za-z0-9]{6}" maxLength={11} defaultValue={verification.bank?.ifsc || ""} /></label>
                      <label>Bank name<input name="bank_name" required maxLength={160} defaultValue={verification.bank?.bank_name || ""} /></label>
                      <label>Bank branch<input name="bank_branch" required maxLength={160} defaultValue={verification.bank?.branch_name || ""} /></label>
                      <label>IMPS reference (optional)<input name="bank_imps_reference" maxLength={80} defaultValue={String(verification.bank?.imps_reference || "")} placeholder="Only if a transfer actually occurred" /></label>
                    </div>
                  </fieldset>
                </div>
              )}
              <label className="verification-field">Reason for admin decision
                <textarea required minLength={10} maxLength={500} rows={3} value={serviceReason}
                  onChange={(event) => setServiceReason(event.target.value)}
                  placeholder="Explain the reviewed documents or why KYC is waived"/>
              </label>
              <button className="verification-button primary" type="submit"
                disabled={busyAction !== "" || seller.status !== "approved" || verification.status === "COMPLETED" && !["admin_waiver", "admin_manual"].includes(verification.verification_mode || "") || verification.status === "COMPLETED" && serviceMode === "skip"}>
                {busyAction === "service" ? "Saving…" : serviceMode === "skip" ? "Waive provider KYC" : "Save manual KYC"}
              </button>
              {seller.status !== "approved" && <small>Approve this provider account in Accounts before recording KYC.</small>}
            </form>
            <div className="verification-kyc-docs-panel">
              <div className="verification-kyc-docs-heading">
                <div>
                  <h3>KYC images and documents</h3>
                  <p>Upload masked Aadhaar front/back photos, a bank passbook image, PDF, or supporting documents. Files stay private in OneDrive and only admins can download them.</p>
                  <small>Documents are optional. You can skip this step and return later, even if the KYC decision has already been saved.</small>
                </div>
                <span className="verification-kyc-docs-count">{kycDocuments.length} / 25 files</span>
              </div>
              {documentError && <div className="verification-alert danger" role="alert">{documentError}</div>}
              {documentMessage && <div className="verification-alert success" role="status">{documentMessage}</div>}
              {skipDocumentsForNow ? (
                <div className="verification-kyc-skip-notice">
                  Document upload postponed. No files are required right now.
                  <button className="verification-button secondary small" type="button" onClick={() => setSkipDocumentsForNow(false)}>Add documents</button>
                </div>
              ) : (
                <form className="verification-kyc-document-form" onSubmit={handleDocumentUpload}>
                  <label>Document type
                    <select value={documentCategory} onChange={(event) => setDocumentCategory(event.target.value as AdminKycDocumentCategory)} disabled={documentBusy}>
                      <option value="aadhaar_front">Aadhaar front (masked)</option>
                      <option value="aadhaar_back">Aadhaar back (masked)</option>
                      <option value="bank_passbook">Bank passbook / statement</option>
                      <option value="supporting">Other supporting documents</option>
                    </select>
                  </label>
                  <label>Images or documents
                    <input type="file" multiple accept=".jpg,.jpeg,.jfif,.png,.bmp,.gif,.tif,.tiff,.webp,.heic,.heif,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.rtf,.txt,.csv" disabled={documentBusy || kycDocuments.length >= 25}
                      onChange={(event) => setSelectedDocuments(Array.from(event.target.files || []))}/>
                    <small>Maximum 15 MB per file. Select multiple files of one document type, or upload other types afterward. No executable or unverified archive uploads.</small>
                  </label>
                  <div className="verification-kyc-doc-actions">
                    <button className="verification-button primary" type="submit" disabled={documentBusy || !selectedDocuments.length || kycDocuments.length + selectedDocuments.length > 25}>
                      {documentBusy ? "Uploading to OneDrive…" : `Upload ${selectedDocuments.length ? selectedDocuments.length : ""} file(s)`}
                    </button>
                    <button className="verification-button secondary" type="button" disabled={documentBusy} onClick={() => { setSkipDocumentsForNow(true); setSelectedDocuments([]); }}>Skip files for now</button>
                  </div>
                </form>
              )}
              {kycDocuments.length ? (
                <div className="verification-kyc-documents-list">
                  {kycDocuments.map((doc) => (
                    <article className="verification-kyc-document-card" key={doc.id}>
                      <div className="verification-kyc-document-icon">{doc.mime.startsWith("image/") ? "▧" : "▤"}</div>
                      <div className="verification-kyc-document-details">
                        <strong>{doc.filename}</strong>
                        <small>{doc.category.replaceAll("_", " ")} · {(doc.size / 1024 / 1024).toFixed(2)} MB · {doc.uploaded_at ? new Date(doc.uploaded_at).toLocaleString() : ""}</small>
                      </div>
                      {doc.mime.startsWith("image/") && (
                        <a className="verification-button secondary small" target="_blank" rel="noopener noreferrer" href={`${adminServiceKycDocumentDownloadUrl(sellerId, doc.id)}?preview=1`}>View image</a>
                      )}
                      <a className="verification-button secondary small" href={adminServiceKycDocumentDownloadUrl(sellerId, doc.id)}>Download</a>
                      <button className="verification-button danger small" type="button" disabled={documentBusy} onClick={() => void removeDocument(doc)}>Delete</button>
                    </article>
                  ))}
                </div>
              ) : <p className="verification-kyc-doc-empty">No KYC files uploaded. You can attach them whenever needed.</p>}
              <p className="verification-kyc-security-note">For Aadhaar, upload a masked copy whenever possible. Adding documents does not automatically verify identity or a bank account.</p>
            </div>
          </section>
        )}

        <section className="verification-card verification-history-card">
          <span className="verification-eyebrow">Audit trail</span>
          <h2>Verification history</h2>
          <div className="verification-history">
            {[...(verification.history || [])].reverse().map((entry, index) => (
              <article key={`${entry.at || "entry"}-${index}`}>
                <div>
                  <strong>{formatValue(entry.status).replace(/_/g, " ")}</strong>
                  <p>{formatValue(entry.note)}</p>
                </div>
                <time>{entry.at ? new Date(entry.at).toLocaleString() : ""}</time>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
