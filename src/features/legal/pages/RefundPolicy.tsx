import { ServiceInfoPage } from "../../../components/services/ServiceInfoPage";

export default function RefundPolicy() {
  return <ServiceInfoPage
    eyebrow="Refund policy"
    title="Fair review for eligible home-service payments."
    intro="Refund eligibility depends on the booking status, service outcome, cancellation timing, payment confirmation, and the applicable service terms."
    sections={[
      { title: "Before the visit", content: <p>If a paid booking is cancelled before work begins, any eligible refund is calculated using the cancellation terms shown for that service.</p> },
      { title: "Service issues", content: <p>Raise a support ticket promptly with the booking reference and clear details. QuikPro may review the service record before approving a resolution.</p> },
      { title: "Processing time", content: <p>Approved refunds are returned through the original payment method. The bank or payment provider may need additional time to reflect the credit.</p> },
      { title: "Not eligible", content: <p>Completed and accepted services, false claims, off-platform payments, and issues reported without a related QuikPro booking may not qualify.</p> },
    ]}
  />;
}
