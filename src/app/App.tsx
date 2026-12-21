import { useLocation } from "react-router-dom";

import AdminShell from "../components/layout/AdminShell";
import Footer from "../components/layout/Footer";
import { SiteHeader } from "../components/layout/SiteHeader";
import { SellerNav } from "../components/layout/SellerNav";
import { RouteAccessibility } from "../components/accessibility/RouteAccessibility";
import { PageMetadata } from "../components/seo/PageMetadata";
import "../styles/admin-shell.css";
import "../styles/app.css";
import "./apiTransport";
import AppContent from "./AppContent";
import { AppRoutes } from "./routes/AppRoutes";

const HEADER_HIDDEN_PATHS = new Set([
  "/", "/home", "/home-services", "/service-checkout", "/my-bookings",
  "/react/login", "/login", "/register", "/register/user", "/register/seller",
  "/register/service-provider", "/seller/services", "/seller/services/orders/current",
  "/seller/services/orders/past", "/admin", "/admin/dashboard", "/admin/services",
]);

const FOOTER_VISIBLE_PATHS = new Set([
  "/", "/home", "/home-services", "/about-us", "/contact-us",
  "/privacy-policy", "/terms-conditions", "/refund-policy",
]);

export default function App() {
  const location = useLocation();
  const currentPath = location.pathname.length > 1
    ? location.pathname.replace(/\/+$/, "")
    : location.pathname;
  const isAdminPath = currentPath === "/admin" || currentPath.startsWith("/admin/");
  const isSellerPath = currentPath === "/seller" || currentPath.startsWith("/seller/");
  const hideHeader = HEADER_HIDDEN_PATHS.has(currentPath)
    || currentPath.startsWith("/home-services/category/")
    || isAdminPath
    || isSellerPath;
  const showFooter = FOOTER_VISIBLE_PATHS.has(currentPath)
    || currentPath.startsWith("/home-services/category/");

  return (
    <AppContent>
      <a className="qp-skip-link" href="#main-content">Skip to main content</a>
      <PageMetadata />
      <RouteAccessibility />
      {!hideHeader && <SiteHeader />}
      {isSellerPath && !currentPath.startsWith("/seller/services") && <SellerNav />}
      <div id="main-content" tabIndex={-1}>
        <AdminShell active={isAdminPath}>
          <AppRoutes />
        </AdminShell>
      </div>
      {showFooter && <Footer />}
    </AppContent>
  );
}
