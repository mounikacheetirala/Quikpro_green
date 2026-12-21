import { useEffect, useMemo, useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  BadgeIndianRupee,
  Boxes,
  CalendarClock,
  ClipboardCheck,
  ClipboardList,
  LayoutDashboard,
  Menu,
  ShieldCheck,
  Users,
  Wrench,
  X,
} from "lucide-react";
import quikProLogo from "../../assets/quikprologo.png";
import { SignOutButton } from "../auth/SignOutButton";

interface AdminShellProps {
  active: boolean;
  children: ReactNode;
}

const pageTitles: Array<[string, string]> = [
  ["/admin/services/jobs/requests", "Reschedule requests"],
  ["/admin/services/jobs/complaints", "Service complaints"],
  ["/admin/services/jobs/past", "Past service bookings"],
  ["/admin/services/jobs", "Service bookings"],
  ["/admin/services/providers", "Service partners"],
  ["/admin/services/categories", "Service catalogue"],
  ["/admin/services", "Service catalogue"],
  ["/admin/seller-verifications", "Provider verification"],
  ["/admin/seller-commissions", "Provider commissions"],
  ["/admin/payment-transactions", "Payment transactions"],
  ["/admin/earnings", "Earnings"],
  ["/admin/settlement-schedules", "Settlement schedules"],
  ["/admin/settlements", "Settlements"],
  ["/admin/payments", "Payments"],
  ["/admin/accounts", "Account approvals"],
  ["/admin", "Dashboard"],
];

function MenuLink({ to, icon, children, end = false }: { to: string; icon?: ReactNode; children: ReactNode; end?: boolean }) {
  return <NavLink to={to} end={end} className={({ isActive }) => isActive ? "qp-admin-link is-active" : "qp-admin-link"}>
    {icon}<span>{children}</span>
  </NavLink>;
}

export default function AdminShell({ active, children }: AdminShellProps) {
  const location = useLocation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const pageTitle = useMemo(() => {
    const match = pageTitles.find(([path]) => location.pathname === path || location.pathname.startsWith(`${path}/`));
    return match?.[1] || "Admin workspace";
  }, [location.pathname]);

  if (!active) return <>{children}</>;

  return <div className="qp-admin-shell">
    <aside className={`qp-admin-sidebar${mobileMenuOpen ? " is-open" : ""}`} aria-label="Admin navigation">
      <NavLink className="qp-admin-brand" to="/admin" aria-label="QuikPro admin dashboard">
        <img src={quikProLogo} alt="QuikPro" />
      </NavLink>

      <nav className="qp-admin-navigation" onClick={() => setMobileMenuOpen(false)}>
        <section className="qp-admin-nav-group">
          <p>Overview</p>
          <MenuLink to="/admin" end icon={<LayoutDashboard />}>Dashboard</MenuLink>
          <MenuLink to="/admin/accounts" icon={<Users />}>Account approvals</MenuLink>
        </section>

        <section className="qp-admin-nav-group">
          <p>Bookings</p>
          <MenuLink to="/admin/services/jobs/current" icon={<CalendarClock />}>Current bookings</MenuLink>
          <MenuLink to="/admin/services/jobs/past" icon={<ClipboardCheck />}>Past bookings</MenuLink>
          <MenuLink to="/admin/services/jobs/requests" icon={<ClipboardCheck />}>Reschedule requests</MenuLink>
          <MenuLink to="/admin/services/jobs/complaints" icon={<ClipboardList />}>Complaints</MenuLink>
        </section>

        <section className="qp-admin-nav-group">
          <p>Services</p>
          <MenuLink to="/admin/services/providers" icon={<Wrench />}>Service partners</MenuLink>
          <MenuLink to="/admin/services" icon={<Boxes />}>Service catalogue</MenuLink>
        </section>

        <section className="qp-admin-nav-group">
          <p>People &amp; verification</p>
          <MenuLink to="/admin/seller-verifications" icon={<ShieldCheck />}>Provider KYC</MenuLink>
        </section>

        <section className="qp-admin-nav-group">
          <p>Finance</p>
          <MenuLink to="/admin/payment-transactions" icon={<BadgeIndianRupee />}>Transactions</MenuLink>
          <MenuLink to="/admin/earnings" icon={<BadgeIndianRupee />}>Earnings</MenuLink>
          <MenuLink to="/admin/payments/sellers" icon={<BadgeIndianRupee />}>Provider payments</MenuLink>
          <MenuLink to="/admin/settlement-schedules" icon={<CalendarClock />}>Settlement schedules</MenuLink>
          <MenuLink to="/admin/settlements/sellers" icon={<ClipboardCheck />}>Provider settlements</MenuLink>
          <MenuLink to="/admin/seller-commissions" icon={<BadgeIndianRupee />}>Provider commissions</MenuLink>
        </section>
      </nav>
    </aside>

    <div className="qp-admin-frame">
      <header className="qp-admin-topbar">
        <button
          type="button"
          className="qp-admin-mobile-toggle"
          aria-label="Toggle admin menu"
          aria-expanded={mobileMenuOpen}
          onClick={() => setMobileMenuOpen((v) => !v)}
        >
          {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
        <div className="qp-admin-topbar-title"><small>QuikPro / Admin</small><strong>{pageTitle}</strong></div>
        <div className="qp-admin-topbar-actions">
          <NavLink to="/admin/services/jobs/current">View current bookings</NavLink>
          <SignOutButton />
        </div>
      </header>
      <div className="qp-admin-route">{children}</div>
    </div>
  </div>;
}
