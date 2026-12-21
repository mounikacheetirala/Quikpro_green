import { ServiceInfoPage } from "../../../components/services/ServiceInfoPage";

export default function ContactUsPage() {
  return <ServiceInfoPage
    eyebrow="Contact QuikPro"
    title="We are here to help with your service booking."
    intro="Use QuikPro support for booking questions, appointment changes, payment concerns, complaints, or provider-account help."
    sections={[
      { title: "Customer support", content: <p>Open a support ticket and include the related booking details so the team can review the correct service visit.</p> },
      { title: "Service complaints", content: <p>Report a service issue from the support area. Complaint managers can review the booking history and respond through the same flow.</p> },
      { title: "Professional support", content: <p>Registered professionals can use the provider support and verification pages for account, KYC, booking, and settlement questions.</p> },
      { title: "Account safety", content: <p>Never share an OTP, password, card PIN, or UPI PIN with anyone claiming to represent QuikPro.</p> },
    ]}
  />;
}
