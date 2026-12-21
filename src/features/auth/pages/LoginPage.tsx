import {
  type FormEvent,
  type KeyboardEvent,
  type ChangeEvent,
  type ClipboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence, type Variants } from "framer-motion";
import { Droplets, Home, Lock, Sparkles, UserRound, Wrench } from "lucide-react";
import { getJwtAuthIdentity, notifyJwtAuthChanged } from "../../../lib/jwtAuth";
import "../../../styles/react-auth.css";
import "../../../styles/quikpro-login-theme.css";
import heroPhoto from "../../../assets/theme/hero-photo-left.jpg";
import heroInset from "../../../assets/theme/hero-inset.jpg";
import quikProLogo from "../../../assets/quikprologo-light.png";
import quikProLogoOnDark from "../../../assets/quikprologo.png";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

const USER_REGISTER_URL = "/register/user";
// const SELLER_REGISTER_URL = "/register/seller";

const OTP_LENGTH = 6;


interface AuthUser {
  id: string;
  full_name: string;
  email: string;
  role: string;
  status: string;
}

interface PendingOtp {
  masked_email: string;
  expiry_minutes: number;
  remaining_attempts: number;
}

interface AuthSessionPayload {
  success: boolean;
  authenticated: boolean;
  user: AuthUser | null;
  pending_otp: PendingOtp | null;
  csrf_token: string;
  dashboard_url: string;
}

interface AuthApiPayload {
  success: boolean;
  message?: string;
  code?: string;
  authenticated?: boolean;
  user?: AuthUser | null;
  masked_email?: string;
  expiry_minutes?: number;
  max_attempts?: number;
  remaining_attempts?: number;
  restart_required?: boolean;
  csrf_token?: string;
  redirect_url?: string;
  access_token?: string;
  token_type?: string;
  expires_in?: number;
}

type LoginStage = "email" | "otp" | "authenticated";
type NoticeKind = "success" | "error" | "info";
type OtpAnimStatus = "idle" | "success";

interface Notice {
  kind: NoticeKind;
  text: string;
}

function apiUrl(path: string): string {
  return `${API_BASE_URL}${path}`;
}

async function readJson<T>(response: Response): Promise<T> {
  const payload = (await response.json().catch(() => ({}))) as T;
  return payload;
}

function cleanNextUrl(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return "/dashboard";
  }
  return value;
}

function normaliseJwtUser(user: { id: string; email: string; full_name?: string; name?: string; role: string; status?: string }): AuthUser {
  return {
    id: user.id,
    email: user.email,
    full_name: user.full_name || user.name || "",
    role: user.role,
    status: user.status || "",
  };
}

function getErrorMessage(payload: AuthApiPayload, fallback: string): string {
  return payload.message?.trim() || fallback;
}

// ---- Animation variants ----

const easeInOut = [0.42, 0, 0.58, 1] as const;
const easeOut = [0.25, 0.46, 0.45, 0.94] as const;

function buildBoxVariants(): Variants {
  return {
    idle: {
      x: 0,
      y: 0,
      scale: 1,
      rotateX: 0,
      opacity: 1,
      transition: { duration: 0.3, ease: easeInOut },
    },
    success: (custom: { index: number }) => {
      const delay = custom.index * 0.07;

      return {
        x: 0,
        y: [0, -9, 12],
        scale: [1, 1.06, 0.84],
        rotateX: [0, 0, 68],
        opacity: [1, 1, 0],
        transition: {
          delay,
          duration: 0.68,
          times: [0, 0.42, 1],
          ease: easeInOut,
        },
      };
    },
  };
}

const containerVariants: Variants = {
  idle: {},
  success: {},
};

const digitTextVariants: Variants = {
  idle: {
    opacity: 1,
    color: "#17171c",
  },
  success: {
    opacity: [1, 1, 0],
    scale: [1, 1, 0.72],
    color: "rgba(23, 23, 28, 0)",
    transition: {
      delay: 0.18,
      duration: 0.42,
      ease: easeOut,
    },
  },
};

const verifiedCardVariants: Variants = {
  idle: {
    opacity: 0,
    scaleX: 0.18,
    scaleY: 0.78,
    x: "-50%",
    y: "-40%",
  },
  success: {
    opacity: 1,
    scaleX: [0.18, 1.06, 1],
    scaleY: [0.78, 1.04, 1],
    x: "-50%",
    y: "-50%",
    transition: {
      delay: 0.72,
      duration: 0.64,
      times: [0, 0.74, 1],
      ease: easeOut,
    },
  },
};

const shieldPathVariants: Variants = {
  idle: {
    pathLength: 0,
    opacity: 0,
  },
  success: {
    pathLength: 1,
    opacity: 1,
    transition: {
      delay: 0.94,
      duration: 0.48,
      ease: easeOut,
    },
  },
};

const verifiedTickVariants: Variants = {
  idle: {
    pathLength: 0,
    opacity: 0,
  },
  success: {
    pathLength: 1,
    opacity: 1,
    transition: {
      delay: 1.12,
      duration: 0.38,
      ease: easeOut,
    },
  },
};

const verifiedSweepVariants: Variants = {
  idle: {
    opacity: 0,
    x: "-160%",
  },
  success: {
    opacity: [0, 0.86, 0],
    x: ["-160%", "160%"],
    transition: { delay: 1.12, duration: 0.72, ease: easeInOut },
  },
};

const VERIFIED_ANIMATION_MS = 3900;

export function LoginPage() {
  const [searchParams] = useSearchParams();
  const otpInputRef = useRef<HTMLInputElement>(null);
  const digitRefs = useRef<Array<HTMLInputElement | null>>(Array(OTP_LENGTH).fill(null));

  const boxVariants = useMemo(() => buildBoxVariants(), []);

  const nextUrl = useMemo(
    () => cleanNextUrl(searchParams.get("next")),
    [searchParams],
  );

  const [stage, setStage] = useState<LoginStage>("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [csrfToken, setCsrfToken] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [expiryMinutes, setExpiryMinutes] = useState(0);
  const [remainingAttempts, setRemainingAttempts] = useState<number | null>(null);
  const [dashboardUrl, setDashboardUrl] = useState("/dashboard");
  const [authenticatedUser, setAuthenticatedUser] = useState<AuthUser | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  const [otpAnimStatus, setOtpAnimStatus] = useState<OtpAnimStatus>("idle");
  const [showVerifiedText, setShowVerifiedText] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadSession() {
      setLoading(true);

      try {
        const response = await fetch(apiUrl("/react/api/auth/session"), {
          credentials: "include",
          headers: { Accept: "application/json" },
        });
        const payload = await readJson<AuthSessionPayload>(response);

        if (cancelled) return;

        if (!response.ok || !payload.success) {
          throw new Error("Unable to load login session.");
        }

        setCsrfToken(payload.csrf_token);
        setDashboardUrl(payload.dashboard_url || "/dashboard");

        // Validate JWT cookie against /auth/me, not a cached browser session.
        const identity = await getJwtAuthIdentity();
        if (cancelled) return;
        if (identity.authenticated && identity.user) {
          setAuthenticatedUser(normaliseJwtUser(identity.user));
          setStage("authenticated");
          return;
        }

        if (payload.pending_otp) {
          setMaskedEmail(payload.pending_otp.masked_email);
          setExpiryMinutes(payload.pending_otp.expiry_minutes);
          setRemainingAttempts(payload.pending_otp.remaining_attempts);
          setStage("otp");
        }
      } catch (error) {
        if (!cancelled) {
          setNotice({
            kind: "error",
            text:
              error instanceof Error
                ? error.message
                : "Unable to load login session.",
          });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadSession();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (stage !== "otp") return;

    const focusTimer = window.setTimeout(() => {
      digitRefs.current[0]?.focus();
    }, 80);

    return () => window.clearTimeout(focusTimer);
  }, [stage]);

  useEffect(() => {
    if (otp === "") {
      setOtpAnimStatus("idle");
      setShowVerifiedText(false);
    }
  }, [otp]);

  async function requestOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setNotice({ kind: "error", text: "Enter your registered email address." });
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch(apiUrl("/react/api/auth/request-otp"), {
        method: "POST",
        credentials: "include",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          email: normalizedEmail,
          next: nextUrl,
        }),
      });
      const payload = await readJson<AuthApiPayload>(response);

      if (!response.ok || !payload.success) {
        if (payload.code === "csrf_failed") {
          window.location.reload();
          return;
        }
        throw new Error(getErrorMessage(payload, "Unable to send the OTP."));
      }

      if (payload.authenticated && payload.redirect_url) {
        window.location.assign(cleanNextUrl(payload.redirect_url));
        return;
      }

      if (payload.csrf_token) setCsrfToken(payload.csrf_token);
      setMaskedEmail(payload.masked_email || normalizedEmail);
      setExpiryMinutes(payload.expiry_minutes || 0);
      setRemainingAttempts(payload.max_attempts ?? null);
      setOtp("");
      setStage("otp");
      setNotice({
        kind: "success",
        text: payload.message || "OTP sent successfully.",
      });
    } catch (error) {
      setNotice({
        kind: "error",
        text: error instanceof Error ? error.message : "Unable to send the OTP.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function verifyOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);

    if (!/^\d{6}$/.test(otp)) {
      setNotice({ kind: "error", text: "Enter the complete six-digit OTP." });
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch(apiUrl("/react/api/auth/verify-otp"), {
        method: "POST",
        credentials: "include",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({ otp }),
      });
      const payload = await readJson<AuthApiPayload>(response);

      if (payload.csrf_token) setCsrfToken(payload.csrf_token);

      if (!response.ok || !payload.success) {
        if (payload.code === "csrf_failed") {
          window.location.reload();
          return;
        }

        if (typeof payload.remaining_attempts === "number") {
          setRemainingAttempts(payload.remaining_attempts);
        }

        if (payload.restart_required) {
          setStage("email");
          setOtp("");
          setMaskedEmail("");
        }

        throw new Error(getErrorMessage(payload, "Unable to verify the OTP."));
      }

      // The access JWT is held in the HttpOnly cookie. Confirm the cookie by
      // resolving the authenticated identity instead of requiring the token
      // to be duplicated in the JSON response.
      const identity = await getJwtAuthIdentity();
      if (!identity.authenticated || !identity.user) {
        throw new Error(
          "JWT login could not be confirmed. Check HTTPS, cookie settings, and the API proxy.",
        );
      }
      notifyJwtAuthChanged();
      setAuthenticatedUser(normaliseJwtUser(identity.user));
      setNotice({
        kind: "success",
        text: payload.message || "Login successful.",
      });

      setOtpAnimStatus("success");
      window.setTimeout(() => setShowVerifiedText(true), 2450);
      window.setTimeout(() => {
        setStage("authenticated");
        window.location.assign(cleanNextUrl(payload.redirect_url || nextUrl || dashboardUrl));
      }, VERIFIED_ANIMATION_MS);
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
      const response = await fetch(apiUrl("/react/api/auth/resend-otp"), {
        method: "POST",
        credentials: "include",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({}),
      });
      const payload = await readJson<AuthApiPayload>(response);

      if (payload.csrf_token) setCsrfToken(payload.csrf_token);

      if (!response.ok || !payload.success) {
        if (payload.code === "csrf_failed") {
          window.location.reload();
          return;
        }
        if (payload.restart_required) {
          setStage("email");
          setOtp("");
        }
        throw new Error(getErrorMessage(payload, "Unable to resend the OTP."));
      }

      setMaskedEmail(payload.masked_email || maskedEmail);
      setExpiryMinutes(payload.expiry_minutes || expiryMinutes);
      setOtp("");
      setNotice({
        kind: "success",
        text: payload.message || "A new OTP was sent.",
      });
      digitRefs.current[0]?.focus();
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

  function changeEmail() {
    setStage("email");
    setOtp("");
    setMaskedEmail("");
    setRemainingAttempts(null);
    setNotice(null);
  }

  const otpDigits = useMemo(() => {
    const chars = otp.split("");
    while (chars.length < OTP_LENGTH) chars.push("");
    return chars.slice(0, OTP_LENGTH);
  }, [otp]);

  function setDigitAt(index: number, char: string) {
    const chars = otpDigits.slice();
    chars[index] = char;
    handleOtpChange(chars.join(""));
  }

  function handleDigitChange(index: number, e: ChangeEvent<HTMLInputElement>) {
    if (otpAnimStatus !== "idle") return;
    const value = e.target.value;
    const lastChar = value.slice(-1);
    if (lastChar && !/^\d$/.test(lastChar)) return;

    setDigitAt(index, lastChar);
    if (lastChar && index < OTP_LENGTH - 1) {
      digitRefs.current[index + 1]?.focus();
    }
  }

  function handleDigitKeyDown(index: number, e: KeyboardEvent<HTMLInputElement>) {
    if (otpAnimStatus !== "idle") return;

    if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      digitRefs.current[index - 1]?.focus();
      return;
    }

    if (e.key === "ArrowRight" && index < OTP_LENGTH - 1) {
      e.preventDefault();
      digitRefs.current[index + 1]?.focus();
      return;
    }

    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      e.preventDefault();
      setDigitAt(index - 1, "");
      digitRefs.current[index - 1]?.focus();
      return;
    }

    handleOtpKeyDown(e);
  }

  function handleDigitPaste(e: ClipboardEvent<HTMLDivElement>) {
    if (otpAnimStatus !== "idle") return;
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, OTP_LENGTH);
    if (!pasted) return;
    handleOtpChange(pasted);
    const nextEmptyIndex = pasted.length < OTP_LENGTH ? pasted.length : OTP_LENGTH - 1;
    digitRefs.current[nextEmptyIndex]?.focus();
  }

  if (loading) {
    return <main className="qp-route-pending" aria-busy="true" aria-label="Loading login" />;
  }

  return (
    <>
      <header className="qp-login-header">
        <div className="qp-login-header-inner">
          <Link className="qp-login-brand" to="/" aria-label="QuikPro home">
            <img src={quikProLogoOnDark} alt="QuikPro" />
          </Link>

          <nav className="qp-login-nav" aria-label="Login page navigation">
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
        className="react-auth-shell react-auth-login-page login-size-only-page"
      >
      <div className="react-auth-container">
        <div className="react-auth-split-layout">

          {/* === LEFT SIDE: FORM === */}
          <div className="react-auth-form-column">
            <section className="react-auth-card">
              {stage !== "otp" && (
                <Link className="qp-login-card-brand" to="/" aria-label="QuikPro home">
                  <img src={quikProLogo} alt="QuikPro" />
                </Link>
              )}

              {notice && (
                <div
                  className={`react-auth-notice ${notice.kind}`}
                  role={notice.kind === "error" ? "alert" : "status"}
                >
                  {notice.text}
                </div>
              )}

              {stage === "authenticated" ? (
                <div className="react-auth-content react-auth-authenticated-content">
                  <span className="react-auth-eyebrow">Account active</span>
                  <h1>You are already logged in</h1>
                  <p>
                    Continue as <strong>{authenticatedUser?.full_name || "User"}</strong>.
                  </p>
                  <a className="react-auth-primary-button" href={dashboardUrl}>
                    <span>Open Dashboard</span>
                    <span aria-hidden="true">→</span>
                  </a>
                </div>
              ) : stage === "email" ? (
                <form className="react-auth-content react-auth-email-content" onSubmit={requestOtp} noValidate>
                  <span className="react-auth-eyebrow">Passwordless access</span>

                  <div className="react-auth-mobile-image">
                    <img
                      src={heroPhoto}
                      alt="QuikPro home service professional"
                      className="react-auth-side-image"
                    />
                  </div>

                  <h1>Login with Email OTP</h1>
                  <p>
                    Enter your registered email address. We will send a six-digit
                    login OTP.
                  </p>

                  <label className="react-auth-field">
                    <span>Registered email</span>
                    <input
                      type="email"
                      name="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      required
                      autoComplete="email"
                      autoFocus
                      placeholder="name@example.com"
                    />
                  </label>

                  <button
                    className="react-auth-primary-button"
                    type="submit"
                    disabled={submitting || !csrfToken}
                  >
                    {submitting ? "Sending OTP…" : "Send Login OTP"}
                  </button>

                  <div className="react-auth-register-links">
                    <Link to={USER_REGISTER_URL}>User registration</Link>
                    <Link to="/register/service-provider">Service partner registration</Link>
                  </div>

                  <div className="react-auth-register-links">
                    <Link to="/">Back to Home</Link>
                  </div>
                </form>
              ) : (
                <form
                  className="react-auth-content react-auth-otp-content"
                  onSubmit={verifyOtp}
                  noValidate
                >
                  <span className="react-auth-eyebrow">Email verification</span>

                  <img
                    src={quikProLogo}
                    alt="QuikPro"
                    className="react-auth-logo react-auth-otp-logo"
                  />

                  <AnimatePresence mode="wait">
                    <motion.div
                      key={showVerifiedText ? "verified" : "unverified"}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.3, ease: "easeInOut" }}
                    >
                      {showVerifiedText ? (
                        <>
                          <h1>Verified successfully</h1>
                          <p>Your email has been verified.</p>
                        </>
                      ) : (
                        <>
                          <h1>Enter your six-digit OTP</h1>
                          <p>
                            The code was sent to <strong>{maskedEmail}</strong>
                            {expiryMinutes > 0 ? ` and expires in ${expiryMinutes} minutes.` : "."}
                          </p>
                        </>
                      )}
                    </motion.div>
                  </AnimatePresence>

                  <input
                    ref={otpInputRef}
                    type="text"
                    value={otp}
                    readOnly
                    aria-hidden="true"
                    tabIndex={-1}
                    style={{ position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none" }}
                  />

                  <motion.div
                    className={`otp-anim-inputs ${otpAnimStatus === "success" ? "is-complete" : ""}`}
                    onPaste={handleDigitPaste}
                    variants={containerVariants}
                    initial="idle"
                    animate={otpAnimStatus}
                  >
                    {otpDigits.map((digit, index) => (
                      <motion.div
                        key={index}
                        className="otp-anim-wrapper"
                        custom={{ index }}
                        variants={boxVariants}
                        initial="idle"
                        animate={otpAnimStatus}
                      >
                        <motion.input
                          type="text"
                          inputMode="numeric"
                          autoComplete={index === 0 ? "one-time-code" : "off"}
                          maxLength={1}
                          ref={(el) => {
                            digitRefs.current[index] = el;
                          }}
                          value={digit}
                          onChange={(e) => handleDigitChange(index, e)}
                          onKeyDown={(e) => handleDigitKeyDown(index, e)}
                          className="otp-anim-input"
                          readOnly={otpAnimStatus !== "idle"}
                          variants={digitTextVariants}
                          initial="idle"
                          animate={otpAnimStatus}
                          aria-label={`OTP digit ${index + 1}`}
                        />
                      </motion.div>
                    ))}

                    <AnimatePresence>
                      {otpAnimStatus === "success" && (
                        <motion.div
                          className="otp-verified-card"
                          variants={verifiedCardVariants}
                          initial="idle"
                          animate="success"
                          exit="idle"
                          aria-hidden="true"
                        >
                          <span className="otp-verified-icon">
                            <svg viewBox="0 0 24 24" fill="none">
                              <motion.path
                                d="M12 2.8 19 5.7v5.7c0 4.7-3 8.7-7 9.8-4-1.1-7-5.1-7-9.8V5.7L12 2.8Z"
                                stroke="currentColor"
                                strokeWidth="1.7"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                variants={shieldPathVariants}
                                initial="idle"
                                animate="success"
                              />
                              <motion.path
                                d="m8.2 12.2 2.4 2.4 5.4-5.5"
                                stroke="currentColor"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                variants={verifiedTickVariants}
                                initial="idle"
                                animate="success"
                              />
                            </svg>
                          </span>

                          <span className="otp-verified-copy">
                            <strong>OTP verified</strong>
                            <small>Secure login approved</small>
                          </span>

                          <motion.span
                            className="otp-verified-sweep"
                            variants={verifiedSweepVariants}
                            initial="idle"
                            animate="success"
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>

                  {remainingAttempts !== null && otpAnimStatus === "idle" && (
                    <small className="react-auth-attempts">
                      {remainingAttempts} attempt{remainingAttempts === 1 ? "" : "s"} remaining
                    </small>
                  )}

                  <button
                    className="react-auth-primary-button"
                    type="submit"
                    disabled={submitting || otp.length !== 6 || otpAnimStatus !== "idle"}
                  >
                    {submitting ? "Verifying…" : "Verify and Login"}
                  </button>

                  <div className="otp-anim-footer">
                    {otpAnimStatus === "idle" && (
                      <div className="react-auth-secondary-actions">
                        <button
                          type="button"
                          className="react-auth-text-button"
                          onClick={resendOtp}
                          disabled={resending}
                        >
                          {resending ? "Sending…" : "Resend OTP"}
                        </button>
                        <button
                          type="button"
                          className="react-auth-text-button"
                          onClick={changeEmail}
                          disabled={submitting || resending}
                        >
                          Change email
                        </button>
                      </div>
                    )}

                    <AnimatePresence>
                      {showVerifiedText && (
                        <motion.div
                          className="otp-anim-success-text"
                          initial={{ opacity: 0, y: 15, scale: 0.9 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          transition={{ duration: 0.5, type: "spring", stiffness: 300, damping: 20 }}
                        >
                          Verified & Secured <Lock size={14} strokeWidth={2.5} color="coral" />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </form>
              )}
            </section>
          </div>

          {/* === RIGHT SIDE: BRAND PANEL === */}
          <div className="react-auth-image-column">
            <div className="qp-login-panel">
              <svg
                className="qp-login-panel-swirl"
                viewBox="0 0 600 900"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="qp-login-orange" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#ff7a00" />
                    <stop offset="1" stopColor="#ffb21a" />
                  </linearGradient>
                </defs>
                <path
                  d="M180 0 C 300 40, 430 40, 520 0 L 600 0 L 600 120 C 520 90, 400 110, 300 170 C 330 90, 270 30, 180 0 Z"
                  fill="url(#qp-login-orange)"
                />
                <path d="M0 780 C 70 830, 120 870, 190 900 L 0 900 Z" fill="#028d8a" />
                <path d="M0 830 C 50 860, 90 880, 130 900 L 0 900 Z" fill="url(#qp-login-orange)" />
              </svg>

              <div className="qp-login-panel-copy">
                <span className="qp-login-panel-pill">
                  <Home size={18} />
                  Trusted Home Services
                </span>
                <h2>
                  Home services at your{" "}
                  <span className="qp-login-panel-accent">Doorstep</span>
                </h2>
                <p>
                  Trusted professionals. Quality home services,
                  delivered to your doorstep.
                </p>
              </div>

              <div className="qp-login-panel-photo">
                <img
                  src={heroPhoto}
                  alt="QuikPro home service professional carrying a toolbox"
                  className="qp-login-panel-photo-img"
                />
              </div>

              <div className="qp-login-panel-inset">
                <img src={heroInset} alt="QuikPro professional cleaning a table" />
              </div>

              <span className="qp-login-service-icon qp-login-service-icon-cleaning" aria-hidden="true">
                <Sparkles size={24} />
              </span>
              <span className="qp-login-service-icon qp-login-service-icon-repair" aria-hidden="true">
                <Wrench size={24} />
              </span>
              <span className="qp-login-service-icon qp-login-service-icon-plumbing" aria-hidden="true">
                <Droplets size={24} />
              </span>
            </div>
          </div>

        </div>
      </div>
      </main>
    </>
  );
}
