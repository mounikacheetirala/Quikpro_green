import { ArrowLeft, Home } from "lucide-react";
import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <main className="qp-system-page" aria-labelledby="not-found-title">
      <div className="qp-system-card">
        <p className="qp-system-code">404</p>
        <p className="qp-system-eyebrow">Page not found</p>
        <h1 id="not-found-title">This page is not available</h1>
        <p>
          The address may be incorrect, or the page may have moved. You can
          return home or browse available services.
        </p>
        <div className="qp-system-actions">
          <Link to="/"><Home size={18} />Return home</Link>
          <Link to="/home-services"><ArrowLeft size={18} />Explore services</Link>
        </div>
      </div>
    </main>
  );
}

