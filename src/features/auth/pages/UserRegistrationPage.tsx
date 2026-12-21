import {
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { Link, useNavigate } from "react-router-dom";
import { UserRound } from "lucide-react";
import "../../../styles/react-auth.css";
import loginPageImage from "../../../assets/quikpro-hero-optimized.jpg";
import quikProLogo from "../../../assets/quikprologo.png";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
const LOGIN_URL = import.meta.env.VITE_LOGIN_URL || "/react/login";


import "../styles/user-registration.css";


interface PendingOtp {
  masked_email: string;
  expiry_minutes: number;
  remaining_attempts: number;
  expired?: boolean;
}

interface RegistrationSessionPayload {
  success: boolean;
  authenticated: boolean;
  csrf_token: string;
  pending_otp: PendingOtp | null;
  login_url?: string;
}

interface RegistrationApiPayload {
  success: boolean;
  authenticated?: boolean;
  message?: string;
  code?: string;
  errors?: string[];
  masked_email?: string;
  expiry_minutes?: number;
  max_attempts?: number;
  remaining_attempts?: number;
  restart_required?: boolean;
  csrf_token?: string;
  redirect_url?: string;
  status?: string;
}

type RegistrationStage = "form" | "otp";
type NoticeKind = "success" | "error" | "info";

interface Notice {
  kind: NoticeKind;
  text: string;
}

interface UserRegistrationForm {
  full_name: string;
  email: string;
  phone: string;
  address: string;
}

const INITIAL_FORM: UserRegistrationForm = {
  full_name: "",
  email: "",
  phone: "",
  address: "",
};

function apiUrl(path: string): string {
  return `${API_BASE_URL}${path}`;
}

async function readJson<T>(response: Response): Promise<T> {
  return (await response.json().catch(() => ({}))) as T;
}

function apiMessage(payload: RegistrationApiPayload, fallback: string): string {
  return payload.message?.trim() || fallback;
}

export function UserRegistrationPage() {
  const navigate = useNavigate();
  const otpInputRef = useRef<HTMLInputElement>(null);

  const [stage, setStage] = useState<RegistrationStage>("form");
  const [form, setForm] = useState<UserRegistrationForm>(INITIAL_FORM);
  const [otp, setOtp] = useState("");
  const [csrfToken, setCsrfToken] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [expiryMinutes, setExpiryMinutes] = useState(0);
  const [remainingAttempts, setRemainingAttempts] = useState<number | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadRegistrationSession() {
      try {
        const response = await fetch(apiUrl("/react/api/register/user/session"), {
          credentials: "include",
          headers: { Accept: "application/json" },
        });
        const payload = await readJson<RegistrationSessionPayload>(response);

        if (cancelled) return;

        if (!response.ok || !payload.success) {
          throw new Error("Unable to load the registration session.");
        }

        setCsrfToken(payload.csrf_token);

        if (payload.authenticated) {
          navigate("/dashboard", { replace: true });
          return;
        }

        if (payload.pending_otp) {
          setMaskedEmail(payload.pending_otp.masked_email);
          setExpiryMinutes(payload.pending_otp.expiry_minutes);
          setRemainingAttempts(payload.pending_otp.remaining_attempts);
          setStage("otp");

          if (payload.pending_otp.expired) {
            setNotice({
              kind: "info",
              text: "The previous OTP expired. Use Resend OTP to continue.",
            });
          }
        }
      } catch (error) {
        if (!cancelled) {
          setNotice({
            kind: "error",
            text:
              error instanceof Error
                ? error.message
                : "Unable to load the registration session.",
          });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadRegistrationSession();

    return () => {
      cancelled = true;
    };
  }, [navigate]);

  useEffect(() => {
    if (stage === "otp") {
      window.setTimeout(() => otpInputRef.current?.focus(), 50);
    }
  }, [stage]);

  function updateField<K extends keyof UserRegistrationForm>(
    key: K,
    value: UserRegistrationForm[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function requestRegistrationOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);

    if (!form.full_name.trim()) {
      setNotice({ kind: "error", text: "Enter your full name." });
      return;
    }
    if (!form.email.trim()) {
      setNotice({ kind: "error", text: "Enter your email address." });
      return;
    }
    if (!form.phone.trim()) {
      setNotice({ kind: "error", text: "Enter your contact number." });
      return;
    }
    if (!form.address.trim()) {
      setNotice({ kind: "error", text: "Enter your home-service address." });
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch(
        apiUrl("/react/api/register/user/request-otp"),
        {
          method: "POST",
          credentials: "include",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            "X-CSRF-Token": csrfToken,
          },
          body: JSON.stringify({
            full_name: form.full_name.trim(),
            email: form.email.trim().toLowerCase(),
            phone: form.phone.trim(),
            address: form.address.trim(),
          }),
        },
      );
      const payload = await readJson<RegistrationApiPayload>(response);

      if (payload.csrf_token) setCsrfToken(payload.csrf_token);

      if (!response.ok || !payload.success) {
        if (payload.code === "csrf_failed") {
          window.location.reload();
          return;
        }
        if (payload.redirect_url) {
          if (
            payload.redirect_url.startsWith("/") &&
            !payload.redirect_url.startsWith("//")
          ) {
            navigate(payload.redirect_url, { replace: true });
          } else {
            window.location.assign(payload.redirect_url);
          }
          return;
        }
        throw new Error(apiMessage(payload, "Unable to send the registration OTP."));
      }

      setMaskedEmail(payload.masked_email || form.email.trim().toLowerCase());
      setExpiryMinutes(payload.expiry_minutes || 0);
      setRemainingAttempts(payload.max_attempts ?? null);
      setOtp("");
      setStage("otp");
      setNotice({
        kind: "success",
        text: payload.message || "Registration OTP sent successfully.",
      });
    } catch (error) {
      setNotice({
        kind: "error",
        text:
          error instanceof Error
            ? error.message
            : "Unable to send the registration OTP.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function verifyRegistrationOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);

    if (!/^\d{6}$/.test(otp)) {
      setNotice({ kind: "error", text: "Enter the complete six-digit OTP." });
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch(
        apiUrl("/react/api/register/user/verify-otp"),
        {
          method: "POST",
          credentials: "include",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            "X-CSRF-Token": csrfToken,
          },
          body: JSON.stringify({ otp }),
        },
      );
      const payload = await readJson<RegistrationApiPayload>(response);

      if (payload.csrf_token) setCsrfToken(payload.csrf_token);
      if (typeof payload.remaining_attempts === "number") {
        setRemainingAttempts(payload.remaining_attempts);
      }

      if (!response.ok || !payload.success) {
        if (payload.code === "csrf_failed") {
          window.location.reload();
          return;
        }
        if (payload.restart_required) {
          setStage("form");
          setOtp("");
        }
        throw new Error(apiMessage(payload, "Unable to verify the OTP."));
      }

      if (!payload.authenticated) {
        throw new Error(
          "Registration was verified, but the login session was not created. Please try again.",
        );
      }

      // The register API now creates the authenticated session immediately.
      // Use a full navigation so app-level auth/session state is refreshed cleanly.
      const redirectUrl = payload.redirect_url || "/dashboard";
      if (redirectUrl.startsWith("/") && !redirectUrl.startsWith("//")) {
        window.location.assign(redirectUrl);
      } else {
        window.location.assign("/dashboard");
      }
      return;
    } catch (error) {
      setNotice({
        kind: "error",
        text: error instanceof Error ? error.message : "Unable to verify the OTP.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function resendOtp() {
    setNotice(null);
    setResending(true);

    try {
      const response = await fetch(
        apiUrl("/react/api/register/user/resend-otp"),
        {
          method: "POST",
          credentials: "include",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            "X-CSRF-Token": csrfToken,
          },
          body: JSON.stringify({}),
        },
      );
      const payload = await readJson<RegistrationApiPayload>(response);

      if (!response.ok || !payload.success) {
        if (payload.code === "csrf_failed") {
          window.location.reload();
          return;
        }
        if (payload.restart_required) {
          setStage("form");
          setOtp("");
        }
        throw new Error(apiMessage(payload, "Unable to resend the OTP."));
      }

      setMaskedEmail(payload.masked_email || maskedEmail);
      setExpiryMinutes(payload.expiry_minutes || expiryMinutes);
      setRemainingAttempts(payload.max_attempts ?? null);
      setOtp("");
      setNotice({
        kind: "success",
        text: payload.message || "A new registration OTP was sent.",
      });
      otpInputRef.current?.focus();
    } catch (error) {
      setNotice({
        kind: "error",
        text: error instanceof Error ? error.message : "Unable to resend the OTP.",
      });
    } finally {
      setResending(false);
    }
  }

  function handleOtpChange(value: string) {
    setOtp(value.replace(/\D/g, "").slice(0, 6));
  }

  function handleOtpKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" && otp.length !== 6) {
      event.preventDefault();
      setNotice({ kind: "error", text: "Enter the complete six-digit OTP." });
    }
  }

  function editDetails() {
    setStage("form");
    setOtp("");
    setNotice(null);
  }

  if (loading) {
    return <main className="qp-route-pending" aria-busy="true" aria-label="Loading user registration" />;
  }

  return (
    <>
<header className="qp-login-header">
        <div className="qp-login-header-inner">
          <Link className="qp-login-brand" to="/" aria-label="QuikPro home">
            <img src={quikProLogo} alt="QuikPro" />
          </Link>
          <nav className="qp-login-nav" aria-label="Registration page navigation">
            <Link to="/">Home Services</Link>
            <Link to="/admin">Admin</Link>
            <Link to="/support/tickets">Support Inbox</Link>
            <Link to="/register/service-provider">Join as a Professional</Link>
          </nav>
          <Link className="qp-login-account" to="/dashboard" aria-label="Open account dashboard">
            <UserRound size={22} strokeWidth={1.8} />
          </Link>
        </div>
      </header>

      <main
        className="react-auth-shell react-auth-login-page user-register-page"
        style={{ backgroundColor: "#02464f" }}
      >
      <div className="react-auth-container">

        <div className="react-auth-split-layout">

          {/* LEFT SIDE: REGISTRATION IMAGE */}
          <div className="react-auth-image-column">
            <div className="react-auth-image-container">
              <img
                src={loginPageImage}
                alt="QuikPro service professional"
                className="react-auth-side-image"
              />
            </div>
          </div>

          {/* RIGHT SIDE: FORM */}
          <div className="react-auth-form-column">

            <section className="react-auth-card">

              {notice && (
                <div
                  className={`react-auth-notice ${notice.kind}`}
                  role={notice.kind === "error" ? "alert" : "status"}
                >
                  {notice.text}
                </div>
              )}

              {stage === "form" ? (
                <form
                  className="react-auth-content user-register-form"
                  onSubmit={requestRegistrationOtp}
                  noValidate
                >
                  <span className="react-auth-eyebrow">
                    User Registration Form
                  </span>

                  <div className="react-auth-mobile-image">
                    <img
                      src={loginPageImage}
                      alt="QuikPro service professional"
                      className="react-auth-side-image"
                    />
                  </div>

                  <h1>Create your account</h1>
                  <p className="user-register-intro">
                    Register once to book trusted QuikPro home services and manage your visits.
                  </p>

                  <label className="react-auth-field">
                    <span>Full name</span>
                    <input
                      type="text"
                      value={form.full_name}
                      onChange={(e) =>
                        updateField("full_name", e.target.value)
                      }
                      autoComplete="name"
                      required
                      autoFocus
                    />
                  </label>

                  <label className="react-auth-field">
                    <span>Email address</span>
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) =>
                        updateField("email", e.target.value)
                      }
                      autoComplete="email"
                      placeholder="name@example.com"
                      required
                    />
                  </label>

                  <label className="react-auth-field">
                    <span>Contact number</span>
                    <input
                      type="tel"
                      value={form.phone}
                      onChange={(e) =>
                        updateField("phone", e.target.value)
                      }
                      autoComplete="tel"
                      required
                    />
                  </label>

                  <label className="react-auth-field">
                    <span>Home-service address</span>
                    <textarea
                      rows={4}
                      value={form.address}
                      onChange={(e) =>
                        updateField("address", e.target.value)
                      }
                      required
                    />
                  </label>

                  <button
                    className="user-register-button"
                    type="submit"
                    disabled={submitting || !csrfToken}
                  >
                    {submitting
                      ? "Sending OTP..."
                      : "Continue with Email OTP"}
                  </button>

                  <div className="user-register-actions">
                    <Link
                      className="user-register-link-button"
                      to={LOGIN_URL}
                    >
                      Already registered? Login
                    </Link>

                    <Link
                      className="user-register-link-button"
                      to="/"
                    >
                      Back to Home
                    </Link>
                  </div>
                </form>
              ) : stage === "otp" ? (
                <form
                  className="react-auth-content user-register-form"
                  onSubmit={verifyRegistrationOtp}
                  noValidate
                >
                  <span className="react-auth-eyebrow">Email verification</span>

                  <img
                    src={quikProLogo}
                    alt="QuikPro logo"
                    className="react-auth-logo react-auth-otp-logo"
                  />

                  <h1>Verify User Registration</h1>
                  <p>
                    Enter the code sent to <strong>{maskedEmail}</strong>
                    {expiryMinutes > 0
                      ? ` within ${expiryMinutes} minutes.`
                      : "."}
                  </p>

                  <label className="react-auth-field react-auth-otp-field">
                    <span>Registration OTP</span>
                    <input
                      ref={otpInputRef}
                      type="text"
                      value={otp}
                      onChange={(event) => handleOtpChange(event.target.value)}
                      onKeyDown={handleOtpKeyDown}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={6}
                      autoComplete="one-time-code"
                      placeholder="000000"
                      aria-label="Six-digit user registration OTP"
                    />
                  </label>

                  {remainingAttempts !== null && (
                    <small className="react-auth-attempts">
                      {remainingAttempts} attempt
                      {remainingAttempts === 1 ? "" : "s"} remaining
                    </small>
                  )}

                  <button
                    className="user-register-button"
                    type="submit"
                    disabled={submitting || otp.length !== 6}
                  >
                    {submitting ? "Verifying…" : "Verify & Continue"}
                  </button>

                  <div className="user-register-secondary-actions">
                    <button
                      type="button"
                      className="user-register-button"
                      onClick={resendOtp}
                      disabled={resending}
                    >
                      {resending ? "Sending…" : "Resend OTP"}
                    </button>

                    <button
                      type="button"
                      className="user-register-button"
                      onClick={editDetails}
                      disabled={submitting || resending}
                    >
                      Edit details
                    </button>
                  </div>
                </form>
              ) : null}

            </section>

          </div>

        </div>

        </div>
      </main>
    </>
  );
}

export default UserRegistrationPage;
