import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { dashboardPathForRole, getJwtAuthIdentity } from "../../../lib/jwtAuth";

export function RoleDashboardPage() {
  const [destination, setDestination] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getJwtAuthIdentity()
      .then(identity => {
        if (active) setDestination(identity.authenticated && identity.user
          ? dashboardPathForRole(identity.user.role)
          : "/react/login");
      })
      .catch(() => { if (active) setDestination("/react/login"); });
    return () => { active = false; };
  }, []);

  if (!destination) {
    return <main style={{ minHeight: "60vh", display: "grid", placeItems: "center" }}>Opening your workspace…</main>;
  }
  return <Navigate to={destination} replace />;
}
