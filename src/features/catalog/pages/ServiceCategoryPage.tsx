import { useServiceCoverage } from "../../../hooks/useServiceCoverage";
import { ServiceSearchBox } from "../../../components/services/ServiceSearchBox";
import { searchItems, coveredCategories } from "../../../services/serviceSearch";
import { saveServiceLocation } from "../../../services/serviceLocation";

import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { HomeServiceLocation } from "../../../components/location/HomeServiceLocation";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  Check,
  ChevronRight,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Wrench,
  X
} from "lucide-react";
import {
  serviceRequest,
  type ServiceCategory,
  type ServiceItem
} from "../../../services/serviceMarketplaceApi";
import {
  readServiceCart,
  toggleServiceCart,
  SERVICE_CART_EVENT
} from "../../../services/serviceCart";
import "../../../styles/service-marketplace.css";
import "../../../styles/service-media.css";
import "../../../styles/quikpro-theme.css";
import quikProLogo from "../../../assets/quikprologo.png";

const formatRupees = (paise: number) =>
  `₹${(paise / 100).toLocaleString("en-IN", {
    maximumFractionDigits: 2
  })}`;

function priceText(item: ServiceItem) {
  if (item.price_paise === null || item.price_paise === undefined) {
    return "Price not set";
  }
  return formatRupees(item.price_paise);
}

function priceType(item: ServiceItem) {
  return item.pricing_mode === "consultation"
    ? "Civil-work consultation fee"
    : item.pricing_mode !== "fixed"
      ? "Site visit / inspection fee"
      : "Fixed service price";
}

/** Dedicated category page: all public items are sourced from the admin-managed service catalogue. */
export function ServiceCategoryPage() {
  const { categoryId } = useParams<{ categoryId: string }>();
  const [params] = useSearchParams();
  const focusedId = params.get("service");

  const coverage = useServiceCoverage();
  const [catalogCategories, setCategories] = useState<ServiceCategory[]>([]);
  const [cartIds, setCartIds] = useState<string[]>(() =>
    readServiceCart().map(entry => entry.item_id)
  );
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const focusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let active = true;

    const syncCart = () =>
      setCartIds(readServiceCart().map(entry => entry.item_id));

    window.addEventListener(SERVICE_CART_EVENT, syncCart);

    serviceRequest<{ categories: ServiceCategory[] }>(
      "/react/api/services/catalog"
    )
      .then(result => {
        if (active) setCategories(result.categories);
      })
      .catch(err => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Unable to load category."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      window.removeEventListener(SERVICE_CART_EVENT, syncCart);
    };
  }, []);

  const categories = useMemo(() => coveredCategories(catalogCategories, Boolean(coverage.location), coverage.ids), [catalogCategories, coverage.location, coverage.ids]);
  const category = categories.find(row => row.id === categoryId);

  const categoryItems = useMemo(
    () => category?.items || [],
    [category]
  );

  const searchOptions = useMemo(() => categoryItems.map(item => ({...item, categoryName: category?.name || ""})), [categoryItems, category]);
  const visible = useMemo(() => searchItems(searchOptions, query), [searchOptions, query]);
  const allItems = catalogCategories.flatMap(group => group.items);
  const missingCartIds = cartIds.filter(id => !allItems.some(item => item.id === id));
  const unavailableCart = Boolean(coverage.location && coverage.ids && cartIds.some(id => !coverage.ids!.has(id)));
  const checkoutBlocked = loading || missingCartIds.length > 0 || Boolean(coverage.location && (!coverage.ids || unavailableCart));

  const cartItems = cartIds
    .map(id => allItems.find(item => item.id === id))
    .filter((item): item is ServiceItem => Boolean(item));

  const cartAmount = cartItems.reduce(
    (total, item) => total + (item.price_paise || 0),
    0
  );

  const cartIsPriced = cartItems.every(
    item => typeof item.price_paise === "number" && item.price_paise >= 100
  );

  const hasVisit = cartItems.some(
    item => item.pricing_mode !== "fixed"
  );

  useEffect(() => {
    if (
      focusedId &&
      category &&
      category.items.some(item => item.id === focusedId)
    ) {
      const frame = window.requestAnimationFrame(() =>
        focusRef.current?.scrollIntoView({
          block: "center",
          behavior: "smooth"
        })
      );

      return () => window.cancelAnimationFrame(frame);
    }
  }, [category, focusedId]);

  function toggle(item: ServiceItem) {
    if (!cartIds.includes(item.id) && cartIds.length >= 20) {
      setError("You can book up to 20 different services together.");
      return;
    }

    setError("");
    toggleServiceCart(item.id);
  }

  function remove(id: string) {
    toggleServiceCart(id);
  }

  return (
    <div className="uc-home uc-category-page">

      {/* NAVBAR */}
      {/* NAVBAR */}
<header className="uc-nav">
  {/* LOGO */}
  <Link className="uc-brand" to="/" aria-label="QuikPro home">
    <img src={quikProLogo} alt="QuikPro" />
  </Link>

  {/* LOCATION SELECTOR - SAME AS HOME PAGE */}
  <div className="uc-nav-location">
    <HomeServiceLocation
      customer={true}
      location={coverage.location}
      coverage={coverage.ids?.size ?? null}
      coverageLoading={coverage.loading}
      coverageError={coverage.error}
    />
  </div>

  {/* NAVIGATION LINKS */}
  <nav className="uc-detail-nav">
    <Link to="/home-services">
      <ArrowLeft size={17} />
      All services
    </Link>

    <Link to="/my-bookings">My Bookings</Link>

    <Link to="/register/service-provider">
      Join as a professional
    </Link>

    <Link to="/react/login?next=%2Fservice-checkout">
      Sign in
    </Link>
  </nav>

  {/* CART */}
  {!checkoutBlocked && (
    <Link
      className="uc-category-cart-top"
      to="/service-checkout"
      aria-label={`Checkout cart with ${cartIds.length} services`}
    >
      <ShoppingBag size={20} />
      <span style={{color:"#02464f"}}>Cart ({cartIds.length})</span>
    </Link>
  )}
</header>
      <div className="uc-container uc-category-container">

        {/* BREADCRUMB */}
        <nav className="uc-category-breadcrumb" aria-label="Breadcrumb">
          <Link to="/home-services">Home services</Link>
          <ChevronRight size={15} />
          <span>{category?.name || "Service category"}</span>
        </nav>

        {error && (
          <div role="alert" className="uc-error-banner">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError("")}
              aria-label="Dismiss"
            >
              <X size={17} />
            </button>
          </div>
        )}

        <div className="uc-coverage-note" role="status">{coverage.location ? <><MapPin size={16}/><span>{coverage.loading ? "Checking local services…" : coverage.error || `Showing services available in ${coverage.location.label}.`}</span>{coverage.error && <button type="button" onClick={coverage.retry}>Retry</button>}<button type="button" onClick={() => saveServiceLocation(null)}>Clear location · Show all</button><Link to="/home-services">Change location</Link></> : <span>Showing all published services. <Link to="/home-services">Select a service location</Link> to filter.</span>}</div>
        {loading || coverage.loading ? (
          <div className="uc-detail-loading">
            Loading available services…
          </div>
        ) : coverage.error ? (
          <section className="uc-detail-loading">Local availability could not be checked. Retry or clear your location.</section>
        ) : !category ? (
          <section className="uc-detail-loading">
            <h1>{coverage.location ? "No services in this category at your location" : "Category not found"}</h1>
            <p>{coverage.location ? "Choose another location or browse available categories." : "It may have been unpublished by the administrator."}</p>
            <Link className="uc-primary-button" to="/home-services">
              Browse categories
            </Link>
          </section>
        ) : (
          <div className="uc-category-columns">

            {/* LEFT CATEGORY SIDEBAR */}
            <aside className="uc-category-left">
              <div className="uc-category-left-inner">

                <div className="uc-detail-verified">
                  <ShieldCheck size={17} />
                  Verified service professionals
                </div>

                <div className="uc-category-cover">
                  {category.image_url ? (
                    <img src={category.image_url} alt="" />
                  ) : (
                    <span>
                      <Wrench size={52} />
                    </span>
                  )}
                </div>

                <h1>{category.name}</h1>

                <p>
                  {category.description ||
                    `Choose from ${categoryItems.length} professional services in this category.`}
                </p>

                <div className="uc-category-stat">
                  <CalendarClock size={18} />
                  Select a convenient appointment at checkout
                </div>

                <h3>Explore this category</h3>

                <div className="uc-detail-index">
                  {categoryItems.map(item => (
                    <a
                      key={item.id}
                      href={`#service-${item.id}`}
                      className={focusedId === item.id ? "active" : ""}
                    >
                      {item.name}
                      <ChevronRight size={15} />
                    </a>
                  ))}
                </div>
              </div>
            </aside>

            {/* CENTER SERVICE CONTENT */}
            <main className="uc-category-center">

              <div className="uc-detail-topline">
                <span>
                  <BadgeCheck size={17} />
                  Admin-listed services and transparent prices
                </span>
                <span>{categoryItems.length} services</span>
              </div>

              <h2>{category.name} — Services &amp; Pricing</h2>

              <p className="uc-detail-intro">
                Add the services you need. Fixed-price services are paid in
                full. Inspection and civil consultation bookings charge only
                the listed visit or consultation fee; project work is quoted
                separately.
              </p>

              <ServiceSearchBox className="uc-detail-search" query={query} onChange={setQuery} items={searchOptions} onService={item => setQuery(item.name)} placeholder={`Search ${category.name.toLowerCase()} services`}/>

              {!visible.length ? (
                <p className="uc-detail-no-items">
                  There are no matching published services in this category.
                </p>
              ) : (
                <div className="uc-detail-offerings">
                  {visible.map(item => (
                    <article
                      id={`service-${item.id}`}
                      key={item.id}
                      ref={
                        item.id === focusedId ? focusRef : undefined
                      }
                      className={`uc-detail-offering${
                        item.id === focusedId
                          ? " uc-offering-highlight"
                          : ""
                      }`}
                    >

                      {/* LEFT: ONLY ONE SERVICE IMAGE */}
                      <div className="uc-detail-offering-image">
                        {item.image_url ? (
                          <img
                            src={item.image_url}
                            alt={item.name}
                            loading="lazy"
                          />
                        ) : (
                          <Wrench size={29} />
                        )}
                      </div>

                      {/* CENTER: SERVICE DETAILS */}
                      <div className="uc-detail-offering-content">
                        <h3>{item.name}</h3>

                        <div className="uc-detail-price-row">
                          <strong>{priceText(item)}</strong>

                          <span
                            className={
                              item.pricing_mode !== "fixed"
                                ? "uc-visit-chip"
                                : "uc-fixed-chip"
                            }
                          >
                            {item.pricing_mode === "consultation"
                              ? "CONSULTATION FEE"
                              : item.pricing_mode === "visit"
                                ? "VISIT ONLY"
                                : "FIXED PRICE"}
                          </span>
                        </div>

                        <p>
                          {item.description ||
                            "Professional service performed by an eligible service partner."}
                        </p>

                        <small>
                          <CalendarClock size={14} />
                          {item.duration_minutes || 60} min estimated ·{" "}
                          {priceType(item)}
                        </small>

                        {item.pricing_mode !== "fixed" && (
                          <div className="uc-detail-visit-note">
                            <strong>What you pay today:</strong> only the{" "}
                            {item.pricing_mode === "consultation"
                              ? "civil-work consultation fee"
                              : "visit/inspection charge"}
                            . Any construction, repairs or materials are
                            quoted separately.
                          </div>
                        )}

                        {item.pricing_note && (
                          <div className="uc-detail-extra-note">
                            {item.pricing_note}
                          </div>
                        )}

                        {/* Additional media gallery removed.
                            Only item.image_url is displayed. */}
                      </div>

                      {/* RIGHT: ADD / REMOVE BUTTON */}
                      <button
                        className={`uc-detail-add${
                          cartIds.includes(item.id) ? " selected" : ""
                        }`}
                        type="button"
                        onClick={() => toggle(item)}
                        aria-label={`${
                          cartIds.includes(item.id) ? "Remove" : "Add"
                        } ${item.name} ${priceText(item)}`}
                      >
                        {cartIds.includes(item.id) ? (
                          <>
                            <Minus size={17} /> Remove
                          </>
                        ) : (
                          <>
                            <Plus size={18} /> Add
                          </>
                        )}
                      </button>

                    </article>
                  ))}
                </div>
              )}

              <div className="uc-detail-explainer">
                <BadgeCheck size={23} />
                <div>
                  <h3>Know what you are paying for</h3>
                  <p>
                    For fixed-price services, the amount shown is the service
                    charge. For site inspections or civil consultations, the
                    displayed amount covers only that visit or consultation.
                    Work and material costs are quoted separately and are not
                    charged by this checkout.
                  </p>
                </div>
              </div>
            </main>

            {/* RIGHT CART SIDEBAR */}
            <aside className="uc-category-right">

              <div className="uc-detail-promise">
                <h3>
                  <ShieldCheck size={21} /> Our service promise
                </h3>
                <p>
                  <Check size={18} /> Verified, approved professionals
                </p>
                <p>
                  <Check size={18} /> Service pricing shown before payment
                </p>
                <p>
                  <Check size={18} /> Pay securely with Razorpay
                </p>
                <p>
                  <Check size={18} /> Preferred appointment at checkout
                </p>
              </div>

              <div className="uc-detail-cart">
                <h3>
                  <ShoppingBag size={20} />
                  Your cart
                  <span>{cartItems.length}</span>
                </h3>

                {cartIds.length ? (
                  <>
                    <div className="uc-detail-cart-items">{missingCartIds.map(id => <div key={id} className="uc-detail-cart-item"><strong>Service no longer listed</strong><button type="button" onClick={() => remove(id)}>Remove</button></div>)}
                      {cartItems.map(item => (
                        <div
                          key={item.id}
                          className="uc-detail-cart-item"
                        >
                          <div>
                            <strong>{item.name}</strong>
                            {coverage.location && coverage.ids && !coverage.ids.has(item.id) && <small className="uc-uncovered-cart">Unavailable at selected location</small>}
                            <small>
                              {item.pricing_mode === "consultation"
                                ? "Civil consultation fee"
                                : item.pricing_mode === "visit"
                                  ? "Visit charge"
                                  : "Fixed service"}
                            </small>
                          </div>

                          <b>{priceText(item)}</b>

                          <button
                            type="button"
                            onClick={() => remove(item.id)}
                            aria-label={`Remove ${item.name}`}
                          >
                            <X size={15} />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="uc-detail-cart-total">
                      <span>Pay now</span>
                      <strong>
                        {cartIsPriced
                          ? formatRupees(cartAmount)
                          : "Price pending"}
                      </strong>
                    </div>

                    {hasVisit && (
                      <p className="uc-detail-cart-warning">
                        Includes inspection fees only for visit-based
                        services. Final work quote is separate.
                      </p>
                    )}

                    {checkoutBlocked ? <p className="uc-uncovered-cart">Remove unavailable services or verify/change your location to continue.</p> : <Link className="uc-primary-button" to="/service-checkout">Continue to payment <ArrowRight size={17} /></Link>}
                  </>
                ) : (
                  <div className="uc-detail-empty-cart">
                    Click <strong>Add</strong> next to any service to begin.
                    You can include services from different categories.
                  </div>
                )}
              </div>

              <div className="uc-detail-help">
                <MapPin size={19} />
                <span>
                  You'll choose the service address, date and professional
                  during checkout.
                </span>
              </div>
            </aside>
          </div>
        )}

        {/* RELATED CATEGORIES */}
        {categories.length > 1 && (
          <section className="uc-related-categories">
            <h2>Explore other services</h2>
            <div>
              {categories
                .filter(row => row.id !== categoryId)
                .slice(0, 8)
                .map(row => (
                  <Link
                    key={row.id}
                    to={`/home-services/category/${encodeURIComponent(row.id)}`}
                  >
                    {row.image_url ? (
                      <img src={row.image_url} alt="" loading="lazy" />
                    ) : (
                      <Wrench size={24} />
                    )}
                    <span>{row.name}</span>
                    <ChevronRight size={18} />
                  </Link>
                ))}
            </div>
          </section>
        )}
      </div>

      {/* MOBILE CART BAR */}
      {cartItems.length > 0 && (
        <div className="uc-detail-mobile-cart">
          <span>
            <ShoppingBag size={19} />
            {cartItems.length} selected ·{" "}
            {cartIsPriced ? formatRupees(cartAmount) : "Price pending"}
          </span>

          <Link to="/service-checkout">
            Checkout <ArrowRight size={16} />
          </Link>
        </div>
      )}
    </div>
  );
}
