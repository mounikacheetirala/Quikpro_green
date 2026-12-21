import { ServiceInfoPage } from "../../../components/services/ServiceInfoPage";

export default function PrivacyPolicy() {
  return <ServiceInfoPage
    eyebrow="Privacy policy"
    title="How QuikPro handles service and account information."
    intro="This summary explains the information used to operate accounts, home-service bookings, payments, provider verification, and support."
    sections={[
      { title: "Information we use", content: <p>Account and contact details, saved service addresses, booking information, provider verification records, payment references, and support communications.</p> },
      { title: "Why we use it", content: <p>To authenticate users, arrange service visits, process or reconcile payments, verify professionals, prevent misuse, and resolve complaints.</p> },
      { title: "Who receives it", content: <p>Only the customer, assigned professional, authorised QuikPro operations staff, and required payment or verification partners receive information needed for their role.</p> },
      { title: "Your choices", content: <p>You may update saved addresses and account information through available account screens, or contact support for privacy and account requests.</p> },
    ]}
  />;
}
