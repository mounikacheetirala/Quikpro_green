import { ServiceInfoPage } from "../../../components/services/ServiceInfoPage";

export default function TermsAndConditions() {
  return <ServiceInfoPage
    eyebrow="Terms & conditions"
    title="Terms for using the QuikPro home-services platform."
    intro="By using QuikPro, customers and service professionals agree to provide accurate information and use the booking, payment, verification, and support flows responsibly."
    sections={[
      { title: "Service bookings", content: <p>Availability, scope, duration, visit fees, and fixed prices are shown for the selected service. A booking is confirmed only when the platform marks it confirmed.</p> },
      { title: "Appointments", content: <p>Customers and professionals must use the approved reschedule process. A requested time change does not alter the appointment until it is accepted.</p> },
      { title: "Payments", content: <p>Online payments are handled through the configured payment provider. Do not send money outside the displayed QuikPro payment flow.</p> },
      { title: "Responsible use", content: <p>Do not misuse accounts, impersonate another person, submit false verification information, or interfere with bookings, support, or payment records.</p> },
    ]}
  />;
}
