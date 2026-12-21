import { ServiceInfoPage } from "../../../components/services/ServiceInfoPage";

export default function AboutUsPage() {
  return <ServiceInfoPage
    eyebrow="About QuikPro"
    title="Trusted home services, delivered to your doorstep."
    intro="QuikPro is a modern home-services marketplace that connects households with verified, skilled service partners for cleaning, appliance repair, plumbing, electrical work, carpentry, pest control, and more."
    sections={[
      {
        title: "What we do",
        content: (
          <p>
            QuikPro makes it effortless to browse local home services, compare transparent upfront pricing, pick a convenient appointment slot, and track every visit from booking to completion in one place.
          </p>
        ),
      },
      {
        title: "Verified service partners",
        content: (
          <p>
            Every service partner on QuikPro completes identity (Aadhaar), bank, and service-location verification before receiving customer bookings, ensuring reliable, accountable, and high-quality workmanship.
          </p>
        ),
      },
      {
        title: "Built around trust & transparency",
        content: (
          <p>
            From verified customer ratings and clear visit histories to reschedule approvals and dedicated support tickets, QuikPro is designed to keep both customers and service partners protected at every step.
          </p>
        ),
      },
      {
        title: "Our mission",
        content: (
          <p>
            We aim to bring dependable, on-time home maintenance to every neighborhood while empowering local technicians and service partners with steady bookings, fair earnings, and simple digital tools.
          </p>
        ),
      },
    ]}
  />;
}
