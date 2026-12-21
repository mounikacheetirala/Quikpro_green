import { useEffect } from "react";
import { matchPath, useLocation } from "react-router-dom";

interface Metadata {
  title: string;
  description: string;
  noIndex?: boolean;
}

const DEFAULT_METADATA: Metadata = {
  title: "QuikPro | Trusted Home Services",
  description: "Book trusted professionals for cleaning, repairs, maintenance, and everyday home services with QuikPro.",
};

const PUBLIC_METADATA: Array<[string, Metadata]> = [
  ["/", DEFAULT_METADATA],
  ["/home", DEFAULT_METADATA],
  ["/home-services", { title: "Home Services | QuikPro", description: "Explore QuikPro home cleaning, repair, plumbing, electrical, appliance, and maintenance services." }],
  ["/home-services/category/:categoryId", { title: "Service Category | QuikPro", description: "Compare available QuikPro home services and select the work you need." }],
  ["/about-us", { title: "About QuikPro", description: "Learn how QuikPro connects customers with trusted home-service professionals." }],
  ["/contact-us", { title: "Contact QuikPro", description: "Contact QuikPro for help with home services, bookings, or professional onboarding." }],
  ["/privacy-policy", { title: "Privacy Policy | QuikPro", description: "Read the QuikPro privacy policy." }],
  ["/terms-conditions", { title: "Terms & Conditions | QuikPro", description: "Read the terms and conditions for using QuikPro." }],
  ["/refund-policy", { title: "Refund Policy | QuikPro", description: "Read the QuikPro cancellation and refund policy." }],
];

function upsertMeta(selector: string, attributes: Record<string, string>) {
  let element = document.head.querySelector<HTMLMetaElement>(selector);
  if (!element) {
    element = document.createElement("meta");
    document.head.appendChild(element);
  }
  Object.entries(attributes).forEach(([name, value]) => element?.setAttribute(name, value));
}

export function PageMetadata() {
  const location = useLocation();

  useEffect(() => {
    const publicEntry = PUBLIC_METADATA.find(([pattern]) => matchPath({ path: pattern, end: true }, location.pathname));
    const metadata = publicEntry?.[1] ?? {
      title: "QuikPro Workspace",
      description: "Manage your QuikPro account and home-service activity.",
      noIndex: true,
    };

    document.title = metadata.title;
    upsertMeta('meta[name="description"]', { name: "description", content: metadata.description });
    upsertMeta('meta[property="og:title"]', { property: "og:title", content: metadata.title });
    upsertMeta('meta[property="og:description"]', { property: "og:description", content: metadata.description });
    upsertMeta('meta[name="twitter:title"]', { name: "twitter:title", content: metadata.title });
    upsertMeta('meta[name="twitter:description"]', { name: "twitter:description", content: metadata.description });
    upsertMeta('meta[name="robots"]', { name: "robots", content: metadata.noIndex ? "noindex,nofollow" : "index,follow" });

    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonical.href = `${window.location.origin}${location.pathname}`;
  }, [location.pathname]);

  return null;
}

