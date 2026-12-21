import { Link } from "react-router-dom";

import quikProLogo from "../../assets/quikprologo.png";
import "../../styles/footer.css";

export default function Footer() {
  return (
    <footer className="qp-footer">
      <div className="qp-footer__inner">
        <section className="qp-footer__brand" aria-label="About QuikPro">
          <img src={quikProLogo} alt="QuikPro" />
          <p>
            Trusted professionals for cleaning, repair, maintenance, and
            everyday home services.
          </p>
        </section>

        <nav className="qp-footer__nav" aria-label="Customer links">
          <h2>Customers</h2>
          <Link to="/home-services">Explore services</Link>
          <Link to="/my-bookings">My bookings</Link>
          <Link to="/support/tickets">Help &amp; support</Link>
        </nav>

        <nav className="qp-footer__nav" aria-label="Professional links">
          <h2>Professionals</h2>
          <Link to="/register/service-provider">Become a professional</Link>
          <Link to="/seller/services">Professional workspace</Link>
        </nav>

        <nav className="qp-footer__nav" aria-label="Company and legal links">
          <h2>Company &amp; legal</h2>
          <Link to="/about-us">About us</Link>
          
          <Link to="/privacy-policy">Privacy policy</Link>
          <Link to="/terms-conditions">Terms &amp; conditions</Link>
          <Link to="/refund-policy">Refund policy</Link>
          <Link to="/contact-us">Contact us</Link>
          <a href="tel:+919876543210">+91 98765 43210</a>
        </nav>
      </div>

      <div className="qp-footer__bottom">
        <span>© {new Date().getFullYear()} QuikPro. All rights reserved.</span>
        <span>Home services, without the hassle.</span>
      </div>
    </footer>
  );
}