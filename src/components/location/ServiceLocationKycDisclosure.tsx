import { useState } from "react";
import { ServiceLocationKycPanel } from "./ServiceLocationKycPanel";
import "../../styles/service-location-kyc.css";

/** Admin-only location KYC section. Maps and location API load only when expanded. */
export function ServiceLocationKycDisclosure({ providerId, csrf }: { providerId: string; csrf: string }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="slk-disclosure" onToggle={event => setOpen(event.currentTarget.open)}>
      <summary>
        <span><strong>Location KYC &amp; service radius</strong><small>View or edit verified address, map coordinates, coverage radius and pending change requests</small></span>
        <span className="slk-expand-label">{open ? "Close" : "Open review"}</span>
      </summary>
      {open && <ServiceLocationKycPanel mode="admin" providerId={providerId} csrf={csrf} />}
    </details>
  );
}
