import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

const AddressFormPage = lazy(() => import("../../features/account/pages/AddressFormPage").then(module => ({ default: module.AddressFormPage })));
const AddressesPage = lazy(() => import("../../features/account/pages/AddressesPage").then(module => ({ default: module.AddressesPage })));
const RoleDashboardPage = lazy(() => import("../../features/account/pages/RoleDashboardPage").then(module => ({ default: module.RoleDashboardPage })));
const LoginPage = lazy(() => import("../../features/auth/pages/LoginPage").then(module => ({ default: module.LoginPage })));
const SellerRegistrationPage = lazy(() => import("../../features/auth/pages/SellerRegistrationPage").then(module => ({ default: module.SellerRegistrationPage })));
const UserRegistrationPage = lazy(() => import("../../features/auth/pages/UserRegistrationPage").then(module => ({ default: module.UserRegistrationPage })));
const CustomerServiceBookingsPage = lazy(() => import("../../features/bookings/pages/CustomerServiceBookingsPage").then(module => ({ default: module.CustomerServiceBookingsPage })));
const ServiceCheckoutPage = lazy(() => import("../../features/bookings/pages/ServiceCheckoutPage").then(module => ({ default: module.ServiceCheckoutPage })));
const ServiceCategoryPage = lazy(() => import("../../features/catalog/pages/ServiceCategoryPage").then(module => ({ default: module.ServiceCategoryPage })));
const ServiceMarketplacePage = lazy(() => import("../../features/catalog/pages/ServiceMarketplacePage").then(module => ({ default: module.ServiceMarketplacePage })));
const SellerServiceProfilePage = lazy(() => import("../../features/provider/pages/SellerServiceProfilePage").then(module => ({ default: module.SellerServiceProfilePage })));
const SellerAadhaarVerificationPage = lazy(() => import("../../features/verification/pages/SellerAadhaarVerificationPage").then(module => ({ default: module.SellerAadhaarVerificationPage })));
const SellerBankVerificationPage = lazy(() => import("../../features/verification/pages/SellerBankVerificationPage").then(module => ({ default: module.SellerBankVerificationPage })));
const SellerVerificationOverviewPage = lazy(() => import("../../features/verification/pages/SellerVerificationOverviewPage").then(module => ({ default: module.SellerVerificationOverviewPage })));
const AdminAccountDetailPage = lazy(() => import("../../features/admin/pages/AdminAccountDetailPage").then(module => ({ default: module.AdminAccountDetailPage })));
const AdminAccountsPage = lazy(() => import("../../features/admin/pages/AdminAccountsPage").then(module => ({ default: module.AdminAccountsPage })));
const AdminSellerPaymentsPage = lazy(() => import("../../features/admin/pages/AdminPaymentPages").then(module => ({ default: module.AdminSellerPaymentsPage })));
const AdminSellerCommissionPage = lazy(() => import("../../features/admin/pages/AdminSellerCommissionPage").then(module => ({ default: module.AdminSellerCommissionPage })));
const AdminSellerVerificationDetailPage = lazy(() => import("../../features/admin/pages/AdminSellerVerificationDetailPage").then(module => ({ default: module.AdminSellerVerificationDetailPage })));
const AdminSellerVerificationsPage = lazy(() => import("../../features/admin/pages/AdminSellerVerificationsPage").then(module => ({ default: module.AdminSellerVerificationsPage })));
const AdminServiceCatalogPage = lazy(() => import("../../features/admin/pages/AdminServiceCatalogPage").then(module => ({ default: module.AdminServiceCatalogPage })));
const AdminServiceCategoryFormPage = lazy(() => import("../../features/admin/pages/AdminServiceCategoryFormPage").then(module => ({ default: module.AdminServiceCategoryFormPage })));
const AdminServiceItemFormPage = lazy(() => import("../../features/admin/pages/AdminServiceItemFormPage").then(module => ({ default: module.AdminServiceItemFormPage })));
const AdminServiceJobsPage = lazy(() => import("../../features/admin/pages/AdminServiceJobsPage").then(module => ({ default: module.AdminServiceJobsPage })));
const AdminServiceOverviewPage = lazy(() => import("../../features/admin/pages/AdminServiceOverviewPage").then(module => ({ default: module.AdminServiceOverviewPage })));
const AdminServicesPage = lazy(() => import("../../features/admin/pages/AdminServicesPage").then(module => ({ default: module.AdminServicesPage })));
const AdminTransactionsPage = lazy(() => import("../../features/admin/pages/AdminTransactionsPage").then(module => ({ default: module.AdminTransactionsPage })));
const ComplaintManagementPage = lazy(() => import("../../features/support/pages/ComplaintManagementPage"));
const SupportTicketsPage = lazy(() => import("../../features/support/pages/SupportTicketsPage"));
const AdminSettlementSchedulesPage = lazy(() => import("../../features/payments/pages/PaymentSchedulePages").then(module => ({ default: module.AdminSettlementSchedulesPage })));
const SellerPaymentSchedulePage = lazy(() => import("../../features/payments/pages/PaymentSchedulePages").then(module => ({ default: module.SellerPaymentSchedulePage })));
const SellerPaymentRecordsPage = lazy(() => import("../../features/payments/pages/PaymentRecordsPages").then(module => ({ default: module.SellerPaymentRecordsPage })));
const AdminEarningsPage = lazy(() => import("../../features/payments/pages/SettlementEarningsPages").then(module => ({ default: module.AdminEarningsPage })));
const AdminSellerSettlementsPage = lazy(() => import("../../features/payments/pages/SettlementEarningsPages").then(module => ({ default: module.AdminSellerSettlementsPage })));
const SellerEarningsPage = lazy(() => import("../../features/payments/pages/SettlementEarningsPages").then(module => ({ default: module.SellerEarningsPage })));
const AboutUsPage = lazy(() => import("../../features/legal/pages/AboutUsPage"));
const ContactUsPage = lazy(() => import("../../features/legal/pages/ContactUsPage"));
const PrivacyPolicy = lazy(() => import("../../features/legal/pages/PrivacyPolicy"));
const RefundPolicy = lazy(() => import("../../features/legal/pages/RefundPolicy"));
const TermsAndConditions = lazy(() => import("../../features/legal/pages/TermsAndConditions"));
const NotFoundPage = lazy(() => import("../../features/system/pages/NotFoundPage"));

function RoutePageFallback() {
  return (
    <div className="route-page-fallback" role="status" aria-live="polite">
      <span className="route-page-fallback__spinner" aria-hidden="true" />
      <span>Loading page…</span>
    </div>
  );
}

export function AppRoutes() {
  return (
    <Suspense fallback={<RoutePageFallback />}>
      <Routes>
        <Route path="/" element={<ServiceMarketplacePage />} />
        <Route path="/home" element={<ServiceMarketplacePage />} />
        <Route path="/home-services" element={<ServiceMarketplacePage />} />
        <Route path="/home-services/category/:categoryId" element={<ServiceCategoryPage />} />
        <Route path="/service-checkout" element={<ServiceCheckoutPage />} />
        <Route path="/my-bookings" element={<CustomerServiceBookingsPage />} />

        <Route path="/support" element={<Navigate to="/support/tickets" replace />} />
        <Route path="/support/tickets" element={<SupportTicketsPage />} />
        <Route path="/support/tickets/new" element={<Navigate to="/my-bookings" replace />} />
        <Route path="/seller/support" element={<Navigate to="/seller/support/tickets" replace />} />
        <Route path="/seller/support/tickets" element={<SupportTicketsPage />} />
        <Route path="/seller/support/tickets/new" element={<Navigate to="/seller/services/orders/current" replace />} />
        <Route path="/complaint-management" element={<ComplaintManagementPage />} />

        <Route path="/addresses" element={<AddressesPage />} />
        <Route path="/addresses/new" element={<AddressFormPage />} />
        <Route path="/addresses/:addressId/edit" element={<AddressFormPage />} />

        <Route path="/react/login" element={<LoginPage />} />
        <Route path="/login" element={<Navigate to="/react/login" replace />} />
        <Route path="/register" element={<UserRegistrationPage />} />
        <Route path="/register/user" element={<UserRegistrationPage />} />
        <Route path="/register/seller" element={<Navigate to="/register/service-provider" replace />} />
        <Route path="/register/service-provider" element={<SellerRegistrationPage />} />

        <Route path="/dashboard" element={<RoleDashboardPage />} />
        <Route path="/seller/dashboard" element={<Navigate to="/seller/services" replace />} />
        <Route path="/seller/services" element={<SellerServiceProfilePage view="dashboard" />} />
        <Route path="/seller/services/orders/current" element={<SellerServiceProfilePage view="current" />} />
        <Route path="/seller/services/orders/past" element={<SellerServiceProfilePage view="past" />} />
        <Route path="/seller/verification" element={<SellerVerificationOverviewPage />} />
        <Route path="/seller/verification/aadhaar" element={<SellerAadhaarVerificationPage />} />
        <Route path="/seller/verification/bank" element={<SellerBankVerificationPage />} />
        <Route path="/seller/earnings" element={<SellerEarningsPage />} />
        <Route path="/seller/payment-schedule" element={<SellerPaymentSchedulePage />} />
        <Route path="/seller/payment-records" element={<SellerPaymentRecordsPage />} />

        <Route path="/admin" element={<AdminServiceOverviewPage />} />
        <Route path="/admin/dashboard" element={<AdminServiceOverviewPage />} />
        <Route path="/admin/accounts" element={<AdminAccountsPage />} />
        <Route path="/admin/accounts/:userId" element={<AdminAccountDetailPage />} />
        <Route path="/admin/services" element={<AdminServiceCatalogPage />} />
        <Route path="/admin/services/providers" element={<AdminServicesPage />} />
        <Route path="/admin/services/jobs" element={<AdminServiceJobsPage initialView="current" />} />
        <Route path="/admin/services/jobs/current" element={<AdminServiceJobsPage initialView="current" />} />
        <Route path="/admin/services/jobs/past" element={<AdminServiceJobsPage initialView="past" />} />
        <Route path="/admin/services/jobs/requests" element={<AdminServiceJobsPage initialView="requests" />} />
        <Route path="/admin/services/jobs/complaints" element={<AdminServiceJobsPage initialView="complaints" />} />
        <Route path="/admin/services/categories/new" element={<AdminServiceCategoryFormPage />} />
        <Route path="/admin/services/categories/:categoryId/edit" element={<AdminServiceCategoryFormPage />} />
        <Route path="/admin/services/categories/:categoryId/items/new" element={<AdminServiceItemFormPage />} />
        <Route path="/admin/services/categories/:categoryId/items/:itemId/edit" element={<AdminServiceItemFormPage />} />
        <Route path="/admin/seller-verifications" element={<AdminSellerVerificationsPage />} />
        <Route path="/admin/seller-verifications/:sellerId" element={<AdminSellerVerificationDetailPage />} />
        <Route path="/admin/payment-transactions" element={<AdminTransactionsPage />} />
        <Route path="/admin/earnings" element={<AdminEarningsPage />} />
        <Route path="/admin/payments/sellers" element={<AdminSellerPaymentsPage />} />
        <Route path="/admin/settlement-schedules" element={<AdminSettlementSchedulesPage />} />
        <Route path="/admin/seller-commissions" element={<AdminSellerCommissionPage />} />
        <Route path="/admin/settlements/sellers" element={<AdminSellerSettlementsPage />} />

        <Route path="/privacy-policy" element={<PrivacyPolicy />} />
        <Route path="/terms-conditions" element={<TermsAndConditions />} />
        <Route path="/refund-policy" element={<RefundPolicy />} />
        <Route path="/about-us" element={<AboutUsPage />} />
        <Route path="/contact-us" element={<ContactUsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
