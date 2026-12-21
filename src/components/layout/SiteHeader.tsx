import { useEffect, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { Menu, UserRound, X } from "lucide-react";
import quikProLogo from "../../assets/quikprologo.png";
import { dashboardPathForRole, getJwtAuthIdentity, type JwtUser } from "../../lib/jwtAuth";
import { SignOutButton } from "../auth/SignOutButton";

function workspaceFor(user: JwtUser | null): string {
  return dashboardPathForRole(user?.role);
}

export function SiteHeader() {
  const [user, setUser] = useState<JwtUser | null>(null);
  const [authResolved, setAuthResolved] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let active = true;
    void getJwtAuthIdentity()
      .then(identity => { if (active) setUser(identity.authenticated ? identity.user : null); })
      .catch(() => { if (active) setUser(null); })
      .finally(() => { if (active) setAuthResolved(true); });
    return () => { active = false; };
  }, []);

  return <>
    <style>{`
      .qp-site-header {
  position: sticky;
  top: 0;
  z-index: 50;
  width: 100%;
  height: 72px;
  padding-inline: var(--qp-edge, 24px);
  background: #02464f;
  color: #fff;
  box-shadow: 0 4px 18px rgba(1, 58, 67, 0.28);
  font-family: Geist, Inter, system-ui, -apple-system, sans-serif;
}

.qp-site-header,
.qp-site-header *,
.qp-site-header *::before,
.qp-site-header *::after {
  box-sizing: border-box;
}

.qp-site-header__inner {
    width: 100%;
    max-width: none;
    height: 100%;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    align-items: center;
    gap: clamp(14px, 2vw, 24px);
}

.qp-site-header__logo {
  display: inline-flex;
  align-items: center;
  justify-content: flex-start;
  justify-self: start;
  width: 170px;
  height: 48px;
  flex-shrink: 0;
}

.qp-site-header__logo img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: left center;
}

.qp-site-header nav {
  display: flex;
  justify-content: center;
  align-items: center;
  justify-self: center;
  flex-wrap: nowrap;
  gap: clamp(16px, 2.5vw, 44px);
  min-width: 0;
}

.qp-site-header a,
.qp-site-header button {
  color: inherit;
  font: inherit;
  font-size: 14px;
  font-weight: 550;
  line-height: 1.2;
  text-decoration: none;
  white-space: nowrap;
}

.qp-site-header nav a {
  display: inline-flex;
  align-items: center;
  height: 72px;
  padding: 0 2px;
  border-bottom: 2px solid transparent;
  transition: border-color 0.2s ease, opacity 0.2s ease;
}

.qp-site-header nav a:hover,
.qp-site-header nav a:focus-visible {
  opacity: 0.9;
}

.qp-site-header nav a.active {
  border-bottom-color: #ff800e;
}

.qp-site-header__account {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  justify-self: end;
  gap: 12px;
  min-width: 0;
}

.qp-site-header__account a,
.qp-site-header__account button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 40px;
  border: 1px solid rgba(255, 255, 255, 0.55);
  border-radius: 10px;
  background: transparent;
  padding: 9px 14px;
  cursor: pointer;
  transition: background-color 0.2s ease, border-color 0.2s ease;
}

.qp-site-header__account a:hover,
.qp-site-header__account button:hover {
  color: #fff;
  background: rgba(255, 255, 255, 0.12);
  border-color: #ff800e;
}

.qp-site-header__toggle {
  display: none !important;
  align-items: center;
  justify-content: center;
  justify-self: end;
  width: 40px;
  height: 40px;
  padding: 0;
  color: #fff;
  border: 1px solid rgba(255, 255, 255, 0.55);
  border-radius: 10px;
  background: transparent;
  cursor: pointer;
}

@media (max-width: 900px) {
  .qp-site-header__inner {
    width: 100%;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 12px;
  }

  .qp-site-header__logo {
    width: 150px;
  }

  .qp-site-header__toggle {
    display: inline-flex !important;
  }

  .qp-site-header nav,
  .qp-site-header__account {
    display: none;
  }

  .qp-site-header.is-open {
    height: auto;
  }

  .qp-site-header.is-open .qp-site-header__inner {
    grid-template-rows: 72px auto auto;
    align-content: start;
    padding-bottom: 18px;
  }

  .qp-site-header.is-open nav {
    grid-column: 1 / -1;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: flex-start;
    justify-self: stretch;
    gap: 4px;
    padding-top: 6px;
  }

  .qp-site-header.is-open nav a {
    width: 100%;
    height: auto;
    padding: 11px 0;
    border-bottom: 0;
  }

  .qp-site-header.is-open nav a.active {
    text-decoration: underline;
    text-underline-offset: 6px;
  }

  .qp-site-header.is-open .qp-site-header__account {
    grid-column: 1 / -1;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-start;
    justify-self: stretch;
    gap: 10px;
    padding-top: 10px;
  }
}
    `}</style>
    <header className={`qp-site-header${open ? " is-open" : ""}`}>
      <div className="qp-site-header__inner">
        <Link className="qp-site-header__logo" to="/" aria-label="QuikPro home"><img src={quikProLogo} alt="QuikPro" /></Link>
        <button className="qp-site-header__toggle qp-site-header__account" type="button" aria-label="Toggle navigation" onClick={() => setOpen(value => !value)}>{open ? <X /> : <Menu />}</button>
        <nav aria-label="Primary navigation">
          <NavLink to="/home-services">Explore services</NavLink>
          {authResolved && !user && <NavLink to="/register/service-provider">Become a professional</NavLink>}
          <NavLink to="/my-bookings">Manage services</NavLink>
          <NavLink to="/support/tickets">Support tickets</NavLink>
        </nav>
        <div className="qp-site-header__account">
          {user ? <>
            <Link to={workspaceFor(user)}><UserRound size={19} />{user.full_name || user.name || "My account"}</Link>
            <SignOutButton />
          </> : <Link to="/react/login"><UserRound size={19} />My account</Link>}
        </div>
      </div>
    </header>
  </>;
}
