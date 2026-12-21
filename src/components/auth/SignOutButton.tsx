import { useState } from "react";
import { LogOut } from "lucide-react";
import { notifyJwtAuthChanged } from "../../lib/jwtAuth";

const API_BASE_URL = String(import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

export function SignOutButton({ className = "" }: { className?: string }) {
  const [loggingOut, setLoggingOut] = useState(false);

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      const sessionResponse = await fetch(`${API_BASE_URL}/react/api/auth/session`, {
        credentials: "include",
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      const session = await sessionResponse.json().catch(() => ({}));
      const csrfToken = String(session.csrf_token || "");
      const response = await fetch(`${API_BASE_URL}/react/api/auth/logout`, {
        method: "POST",
        credentials: "include",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
          "X-CSRF-Token": csrfToken,
        },
        body: new URLSearchParams({ csrf_token: csrfToken }).toString(),
      });
      if (!response.ok) throw new Error("Unable to log out.");
      notifyJwtAuthChanged();
      window.location.assign("/react/login");
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Unable to log out.");
      setLoggingOut(false);
    }
  }

  return <button className={`qp-sign-out-button ${className}`.trim()} type="button" onClick={logout} disabled={loggingOut}>
    <LogOut size={17} aria-hidden="true" />
    {loggingOut ? "Signing out…" : "Sign out"}
  </button>;
}
