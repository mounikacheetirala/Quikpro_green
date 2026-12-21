import { Link, useLocation } from "react-router-dom";
import { BadgeIndianRupee } from "lucide-react";
import quikProLogo from "../../assets/quikprologo-light.png";
import { SignOutButton } from "../auth/SignOutButton";
import "../../styles/service-provider-ops.css";

function titleForSellerPath(pathname: string): string {
  if (pathname.startsWith("/seller/earnings")) return "Earnings";
  if (pathname.startsWith("/seller/support")) return "Support tickets";
  if (pathname.startsWith("/seller/verification")) return "Verification";
  if (pathname.startsWith("/seller/payment-schedule")) return "Payment schedule";
  return "";
}

export function SellerNav() {
  const { pathname } = useLocation();
  const pageTitle = titleForSellerPath(pathname);

  return (
    <>
      <header className="spo-hero">
        <Link to="/seller/services" aria-label="QuikPro">
          <img
            src={quikProLogo}
            alt="QuikPro"
            style={{
              height: 34,
              width: "auto",
              objectFit: "contain",
            }}
          />
        </Link>
        <div className="spo-hero-actions">
          <Link to="/seller/services">Overview</Link>
          <Link to="/seller/services/orders/current">Current bookings</Link>
          <Link to="/seller/services/orders/past">Past bookings</Link>
          <Link to="/seller/earnings">
            <BadgeIndianRupee size={17} /> Earnings
          </Link>
          <Link to="/seller/support/tickets">Support tickets</Link>
          <Link to="/seller/verification">Verification</Link>
          <SignOutButton />
        </div>
      </header>
      {pageTitle && (
        <div style={{ padding: "20px var(--qp-page-gutter) 0" }}>
          <h1 style={{ fontSize: "clamp(1.5rem, 2vw, 1.9rem)", fontWeight: 700, color: "#02464f", margin: 0 }}>
            {pageTitle}
          </h1>
        </div>
      )}
    </>
  );
}
