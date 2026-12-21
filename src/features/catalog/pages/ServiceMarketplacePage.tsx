
import { useServiceCoverage } from "../../../hooks/useServiceCoverage";
import { searchItems, coveredCategories } from "../../../services/serviceSearch";
import { saveServiceLocation } from "../../../services/serviceLocation";
// import { groupServiceOrders, isOpenOrder, orderStatus } from "../../../services/serviceBookingGroups";
import { HomeServiceLocation } from "../../../components/location/HomeServiceLocation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  Bug,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Droplets,
  Hammer,
  Headphones,
  Heart,
  Home,
  Layers,
  MapPin,
  Menu,
  Minus,
  Paintbrush,
  PlayCircle,
  Plus,
  Scissors,
  ShieldCheck,
  ShoppingBag,
  Snowflake,
  Sparkles,
  UserRound,
  Wrench,
  X,
  Zap
} from "lucide-react";
import { canonicalJwtRole, getJwtAuthIdentity } from "../../../lib/jwtAuth";
import {
  serviceRequest,
  type ServiceCategory,
  type ServiceIdentity,
  type ServiceItem
} from "../../../services/serviceMarketplaceApi";
import {
  readServiceCart,
  toggleServiceCart,
  SERVICE_CART_EVENT
} from "../../../services/serviceCart";
import quikProLogo from "../../../assets/quikprologo.png";
import heroPhoto from "../../../assets/theme/hero-photo.jpg";
import heroInset from "../../../assets/theme/hero-inset.jpg";
import tileHomeCleaning from "../../../assets/theme/cat-home-cleaning.jpg";
import tileAc from "../../../assets/theme/cat-ac.jpg";
import tileElectrician from "../../../assets/theme/cat-electrician.jpg";
import tilePestControl from "../../../assets/theme/cat-pest-control.jpg";
import tileApplianceRepair from "../../../assets/theme/cat-appliance-repair.jpg";
import tilePlumbing from "../../../assets/theme/cat-plumbing.jpg";
import tileCarpentry from "../../../assets/theme/cat-carpentry.jpg";
import "../../../styles/service-marketplace.css";
import "../../../styles/quikpro-theme.css";

const iconFor = (name: string, size = 22) => {
  const n = name.toLowerCase();

  if (n.includes("clean") || n.includes("household"))
    return <Sparkles size={size} />;

  if (n.includes("pest"))
    return <Bug size={size} />;

  if (n.includes("ac ") || n.startsWith("ac"))
    return <Snowflake size={size} />;

  if (n.includes("appliance"))
    return <Wrench size={size} />;

  if (n.includes("plumb"))
    return <Droplets size={size} />;

  if (n.includes("electric"))
    return <Zap size={size} />;

  if (n.includes("carpent"))
    return <Hammer size={size} />;

  if (n.includes("paint"))
    return <Paintbrush size={size} />;

  if (n.includes("salon") || n.includes("beauty") || n.includes("laser"))
    return <Scissors size={size} />;

  return <Home size={size} />;
};

const currency = (paise: number) =>
  `₹${(paise / 100).toLocaleString("en-IN", {
    maximumFractionDigits: 2
  })}`;

const featuredNames = [
  "Home Cleaning",
  "AC Services",
  "Electrician",
  "Pest Control",
  "Appliance Repair",
  "Plumbing",
  "Carpentry"
];

const tileArtFor = (name: string) => {
  const n = name.toLowerCase();

  if (n.includes("clean") || n.includes("household")) return tileHomeCleaning;
  if (n.includes("pest")) return tilePestControl;
  if (n.includes("ac ") || n.startsWith("ac") || n.includes("air")) return tileAc;
  if (n.includes("appliance")) return tileApplianceRepair;
  if (n.includes("plumb")) return tilePlumbing;
  if (n.includes("electric")) return tileElectrician;
  if (n.includes("carpent")) return tileCarpentry;

  return undefined;
};

const tileTones = ["mint", "sky", "lilac", "peach", "butter", "aqua", "sand"];

export function ServiceMarketplacePage() {
  const coverage = useServiceCoverage();

  const [catalogCategories, setCategories] = useState<ServiceCategory[]>([]);
  const [identity, setIdentity] = useState<ServiceIdentity | null>(null);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [cartIds, setCartIds] = useState<string[]>(
    () => readServiceCart().map(x => x.item_id)
  );
  const [cartOpen, setCartOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const servicesRef = useRef<HTMLElement>(null);
  const [params] = useSearchParams();

  useEffect(() => {
    const sync = () =>
      setCartIds(readServiceCart().map(x => x.item_id));

    window.addEventListener(SERVICE_CART_EVENT, sync);

    Promise.all([
      serviceRequest<{
        categories: ServiceCategory[];
        csrf_token: string;
      }>("/react/api/services/catalog"),

      getJwtAuthIdentity()
    ])
      .then(([catalog, auth]) => {
        setCategories(catalog.categories);

        setIdentity(
          auth.authenticated
            ? auth.user as ServiceIdentity
            : null
        );

      })
      .catch(err =>
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load services."
        )
      )
      .finally(() => setLoading(false));

    return () =>
      window.removeEventListener(SERVICE_CART_EVENT, sync);
  }, []);

  const categories = useMemo(
    () =>
      coveredCategories(
        catalogCategories,
        Boolean(coverage.location),
        coverage.ids
      ),
    [catalogCategories, coverage.location, coverage.ids]
  );

  useEffect(() => {
    if (
      selectedCategory !== "all" &&
      !categories.some(cat => cat.id === selectedCategory)
    ) {
      setSelectedCategory("all");
    }
  }, [categories, selectedCategory]);

  const catalogItems = useMemo(
    () =>
      catalogCategories.flatMap(category =>
        category.items.map(item => ({
          ...item,
          categoryName: category.name
        }))
      ),
    [catalogCategories]
  );

  const allItems = useMemo(
    () =>
      categories.flatMap(category =>
        category.items.map(item => ({
          ...item,
          categoryName: category.name
        }))
      ),
    [categories]
  );

  const visible = useMemo(
    () =>
      searchItems(
        allItems.filter(
          item =>
            selectedCategory === "all" ||
            item.category_id === selectedCategory
        ),
        query
      ),
    [allItems, query, selectedCategory]
  );

  const cartItems = catalogItems.filter(item =>
    cartIds.includes(item.id)
  );

  const missingCartIds = cartIds.filter(
    id => !catalogItems.some(item => item.id === id)
  );

  const unavailableCart = Boolean(
    coverage.location &&
    coverage.ids &&
    cartIds.some(id => !coverage.ids!.has(id))
  );

  const checkoutBlocked =
    loading ||
    missingCartIds.length > 0 ||
    Boolean(
      coverage.location &&
      (!coverage.ids || unavailableCart)
    );

  const cartTotal = cartItems.reduce(
    (sum, item) => sum + (item.price_paise || 0),
    0
  );

  const featured = featuredNames
    .map(term =>
      categories.find(category =>
        category.name.toLowerCase().includes(term.toLowerCase())
      )
    )
    .filter((cat): cat is ServiceCategory => Boolean(cat));

  const orderedCategories = [
    ...featured,
    ...categories.filter(
      category => !featured.some(f => f.id === category.id)
    )
  ];

  const heroCategories = orderedCategories.slice(0, 7);

  const jumpToCategory = (id: string) => {
    setSelectedCategory(id);
    setQuery("");
    setMenuOpen(false);

    window.requestAnimationFrame(() =>
      servicesRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start"
      })
    );
  };

  const handleToggle = (item: ServiceItem) => {
    if (
      !cartIds.includes(item.id) &&
      cartIds.length >= 20
    ) {
      setError("You can book up to 20 services at once.");
      return;
    }

    toggleServiceCart(item.id);
  };

  const identityRole = canonicalJwtRole(identity?.role);

  const manageServicesHref =
    identityRole === "admin"
      ? "/admin/services"
      : identityRole === "seller"
        ? "/seller/services"
        : identityRole === "complaint_manager"
          ? "/complaint-management"
          : "/my-bookings";

  const accountHref = identity
    ? "/dashboard"
    : "/react/login?next=%2Fhome-services";

  return (
    <main className="uc-home">

      {/* =====================================
          NAVBAR WITH LOCATION SEARCH
      ===================================== */}

      
{/* =====================================
    QUIKPRO NAVBAR WITH LOCATION SEARCH
===================================== */}

<header className="uc-nav">

  <Link
    className="uc-brand"
    to="/"
    aria-label="QuikPro home"
  >
    <img src={quikProLogo} alt="QuikPro" />
  </Link>

  {/* LOCATION SEARCH */}

  <div className="uc-nav-location">
    <HomeServiceLocation
      customer={identityRole === "user"}
      location={coverage.location}
      coverage={coverage.ids?.size ?? null}
      coverageLoading={coverage.loading}
      coverageError={coverage.error}
    />
  </div>

  {/* MAIN NAVIGATION */}

  <nav
    className={menuOpen ? "uc-navlinks open" : "uc-navlinks"}
    aria-label="Main navigation"
  >
    <button
      type="button"
      onClick={() => jumpToCategory("all")}
    >
      Explore services <ChevronDown size={14} />
    </button>

    {!loading && !identityRole ? (
      <>
        <Link to="/register/service-provider">
          Become a professional
        </Link>
        <Link to="/about-us">About us</Link>
        <Link to="/contact-us">Contact us</Link>
      </>
    ) : (
      <>
        <Link to={manageServicesHref}>
          {identityRole === "seller" || identityRole === "admin"
            ? "Manage services"
            : identityRole === "complaint_manager"
              ? "Manage complaints"
              : "My Bookings"}
        </Link>
        <Link to="/addresses">Saved addresses</Link>
        <Link to="/support/tickets">Support tickets</Link>
      </>
    )}
  </nav>

  {/* NAVBAR ACTIONS */}

  <div className="uc-nav-actions">

    <Link
      className="uc-account-link"
      to={accountHref}
    >
      <UserRound size={19} />
      My Account
    </Link>

    <button
      className="uc-cart-trigger"
      type="button"
      onClick={() => setCartOpen(true)}
      aria-label={`Open cart, ${cartIds.length} services`}
    >
      <ShoppingBag size={21} />
      {cartIds.length > 0 && (
        <span>{cartIds.length}</span>
      )}
    </button>

    <button
      type="button"
      className="uc-menu-button"
      aria-label="Menu"
      aria-expanded={menuOpen}
      onClick={() => setMenuOpen(v => !v)}
    >
      <Menu size={23} />
    </button>

  </div>

</header>


      <div className="uc-container">

        {/* =====================================
            HERO SECTION
            LOCATION SEARCH REMOVED
        ===================================== */}

        <section className="qh-hero" aria-labelledby="qh-hero-title">

          <svg
            className="qh-hero-swirl"
            viewBox="0 0 1600 535"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {/* <defs>
              <linearGradient id="qh-orange" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#ff7a00" />
                <stop offset="1" stopColor="#ffb21a" />
              </linearGradient>
            </defs> */}
            <path
              d="M560 0 C 700 20, 800 60, 870 0 L 1000 0 C 900 40, 820 150, 700 190 C 760 110, 700 40, 560 0 Z"
              fill="url(#qh-orange)"
            />
            <path
              d="M0 440 C 60 500, 130 520, 190 535 L 0 535 Z"
              fill="url(#qh-orange)"
            />
            <path
              d="M0 400 C 40 470, 90 510, 150 535 L 0 535 Z"
              fill="#ff7a00"
              opacity="0.9"
            />
            <path
              d="M430 535 C 520 505, 640 500, 760 535 Z"
              fill="url(#qh-orange)"
            />
          </svg>

          <div className="qh-hero-copy">

            <div className="qh-hero-kicker">
              <Home size={20} />
              Trusted Home Services
            </div>

            <h1 id="qh-hero-title">
              Home services at
              <br />
              your{" "}
              <span className="qh-doorstep">Doorstep</span>
            </h1>

            <p className="qh-hero-subtitle">
              Trusted professionals. Quality home services,
              <br />
              delivered to your doorstep.
            </p>

            <div className="qh-hero-actions">

              <button
                type="button"
                className="qh-btn-primary"
                onClick={() => jumpToCategory("all")}
              >
                Book a Service <ArrowRight size={20} />
              </button>

              <a href="#explore-services" className="qh-btn-outline">
                <PlayCircle size={22} />
                How it Works
              </a>

            </div>

          </div>

          <div
            className="qh-hero-photo"
            role="img"
            aria-label="Smiling QuikPro professional carrying a toolbox in a living room"
          >
            <img
              src={heroPhoto}
              alt=""
              fetchPriority="high"
              decoding="async"
            />
          </div>

          <div className="qh-hero-inset">
            <img
              src={heroInset}
              alt="QuikPro professional cleaning a table"
              decoding="async"
            />
          </div>

        </section>

        <section className="qh-tiles" aria-label="Popular services">

          {heroCategories.map((category, index) => {
            const art = tileArtFor(category.name);

            return (
              <Link
                key={category.id}
                className={`qh-tile qh-tone-${tileTones[index % tileTones.length]}`}
                to={`/home-services/category/${encodeURIComponent(category.id)}`}
              >
                <span className="qh-tile-art" aria-hidden="true">
                  {art ? (
                    <img src={art} alt="" loading="lazy" decoding="async" />
                  ) : (
                    iconFor(category.name, 44)
                  )}
                </span>

                <span className="qh-tile-label">
                  {category.name
                    .replace(" Services", "")
                    .replace(" and ", " & ")}
                </span>
              </Link>
            );
          })}

        </section>

        <section
          className="qh-stats"
          aria-label="QuikPro service highlights"
        >

          <div>
            <Headphones />
            <p>
              <strong>Trusted</strong>
              <span>Customer care</span>
            </p>
          </div>

          <div>
            <Layers />
            <p>
              <strong>
                {loading || coverage.loading || coverage.error
                  ? "—"
                  : categories.length}
              </strong>
              <span>Service categories</span>
            </p>
          </div>

          <div>
            <BadgeCheck />
            <p>
              <strong>
                {loading || coverage.loading || coverage.error
                  ? "—"
                  : allItems.length}
              </strong>
              <span>
                {coverage.location
                  ? "Services in your area"
                  : "Listed services"}
              </span>
            </p>
          </div>

          <div>
            <CalendarDays />
            <p>
              <strong>Flexible</strong>
              <span>Availability</span>
            </p>
          </div>

        </section>

        {params.get("booking") === "success" && (
          <div className="uc-success-banner" role="status">
            <Check size={22} />
            View your payment and appointment status in{" "}
            <Link to="/my-bookings">My Bookings</Link>.
          </div>
        )}

        {error && (
          <div className="uc-error-banner" role="alert">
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

        {/* =====================================
            EXPLORE SERVICES
        ===================================== */}

        <section
          className="uc-services"
          ref={servicesRef}
          id="explore-services"
        >

          <div className="uc-section-top">
            <div>
              <div className="uc-eyebrow">
                WHAT CAN WE HELP WITH?
              </div>

              <h2>Explore our services</h2>

              <p>
                Pick the services you need, add them to your cart,
                and book in one go.
              </p>
            </div>
          </div>

          <div className="uc-coverage-note" role="status">

            {coverage.location ? (
              <>
                <MapPin size={16} />

                <span>
                  {coverage.loading
                    ? "Checking local services…"
                    : coverage.error ||
                      `${allItems.length} service types in ${coverage.location.label}. Appointment availability is confirmed at checkout.`}
                </span>

                {coverage.error && (
                  <button
                    type="button"
                    onClick={coverage.retry}
                  >
                    Retry
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => saveServiceLocation(null)}
                >
                  Clear location · Show all
                </button>
              </>
            ) : (
              <span>
                Showing all published services. Choose a location
                to see local professionals’ services.
              </span>
            )}

          </div>

          <div
            className="uc-filter-row"
            role="group"
            aria-label="Service categories"
          >

            <button
              className={selectedCategory === "all" ? "selected" : ""}
              onClick={() => setSelectedCategory("all")}
            >
              {coverage.location
                ? "All local services"
                : "All services"}
            </button>

            {categories.map(cat => (
              <button
                key={cat.id}
                className={
                  selectedCategory === cat.id ? "selected" : ""
                }
                onClick={() => setSelectedCategory(cat.id)}
              >
                {iconFor(cat.name)}
                {cat.name}
              </button>
            ))}

          </div>

          {loading || coverage.loading ? (
            <div className="uc-empty">
              Loading home services…
            </div>
          ) : coverage.error ? (
            <div className="uc-empty">
              Local services could not be verified.
              Retry the availability check.
            </div>
          ) : coverage.location && !allItems.length ? (
            <div className="uc-empty">
              No eligible service partners cover this location yet.
              Choose another location or clear your location to browse
              all services.
            </div>
          ) : !visible.length ? (
            <div className="uc-empty">
              No services match your search.
              Try another keyword or category.
            </div>
          ) : (

            <div className="uc-service-grid">

              {visible.map(item => (
                <article
                  key={item.id}
                  className="uc-service-tile"
                >

                  <Link
                    className="uc-service-tile-detail"
                    to={`/home-services/category/${encodeURIComponent(item.category_id)}?service=${encodeURIComponent(item.id)}`}
                    aria-label={`View ${item.name} and related services`}
                  >

                    <div className="uc-service-tile-header">

                      <span className="uc-service-icon">
                        {item.image_url ? (
                          <img
                            src={item.image_url}
                            alt=""
                            loading="lazy"
                          />
                        ) : (
                          iconFor(item.categoryName)
                        )}
                      </span>

                      <span className="uc-service-group">
                        {item.categoryName}
                      </span>

                    </div>

                    <h3>{item.name}</h3>

                    <p>
                      {item.description ||
                        "Professional home service, delivered at your convenience."}
                    </p>

                  </Link>

                  <div className="uc-service-tile-bottom">

                    <div>
                      <strong>
                        {item.price_paise
                          ? currency(item.price_paise)
                          : "Price not set"}
                      </strong>

                      <small>
                        {item.pricing_mode === "consultation"
                          ? "Civil consultation fee · project quoted separately"
                          : item.pricing_mode === "visit"
                            ? "Visit charge · work quoted separately"
                            : "Fixed service price"}
                      </small>
                    </div>

                    <button
                      type="button"
                      className={
                        cartIds.includes(item.id)
                          ? "uc-add active"
                          : "uc-add"
                      }
                      aria-label={`${cartIds.includes(item.id) ? "Remove" : "Add"} ${item.name}`}
                      onClick={() => handleToggle(item)}
                    >
                      {cartIds.includes(item.id) ? (
                        <>
                          <Minus size={15} /> Remove
                        </>
                      ) : (
                        <>
                          <Plus size={16} /> Add
                        </>
                      )}
                    </button>

                  </div>
                </article>
              ))}

            </div>
          )}

        </section>

        {/* =====================================
            TRUST SECTION
        ===================================== */}

        <section className="uc-trust-ribbon">

          <div>
            <ShieldCheck />
            <strong>Verified experts</strong>
            <span>Approved and KYC-verified professionals</span>
          </div>

          <div>
            <CalendarDays />
            <strong>Book your time</strong>
            <span>Choose a date and time that suits you</span>
          </div>

          <div>
            <Heart />
            <strong>Care at every step</strong>
            <span>Support available for your bookings</span>
          </div>

        </section>

        {/* =====================================
            BOOKINGS
        ===================================== */}

        {/* {identity &&
          ["user", "seller", "admin"].includes(identityRole) && (

            <section className="uc-booking-section">

              <div className="uc-section-top">
                <div>
                  <div className="uc-eyebrow">YOUR ACTIVITIES</div>

                  <h2>
                    {identityRole === "seller"
                      ? "Assigned service requests"
                      : "Your service bookings"}
                  </h2>
                </div>
              </div>

              {!bookings.length ? (
                <p>No service bookings yet.</p>
              ) : (

                <div className="qgb-orders qgb-home-summary">

                  {groupServiceOrders(bookings).map(order => (

                    <article
                      key={order.id}
                      className="qgb-order"
                    >

                      <header className="qgb-order-header">

                        <div>
                          <small>
                            Order #{order.id.slice(0, 8).toUpperCase()}
                          </small>

                          <h2>
                            {order.services.length}{" "}
                            {order.services.length === 1
                              ? "service"
                              : "services"}
                          </h2>
                        </div>

                        <span className="qgb-order-status">
                          {orderStatus(order)}
                        </span>

                      </header>

                      <div className="qgb-service-list">

                        {order.services.map(booking => (

                          <div
                            key={booking.id}
                            className="qgb-service-row"
                          >

                            <div className="uc-booking-entry">

                              <div>
                                <strong>{booking.service_name}</strong>

                                <small>
                                  {booking.appointment_at
                                    ? new Date(
                                        booking.appointment_at
                                      ).toLocaleString("en-IN", {
                                        dateStyle: "medium",
                                        timeStyle: "short"
                                      })
                                    : new Date(
                                        booking.created_at
                                      ).toLocaleString("en-IN")}
                                </small>

                                <span>
                                  <MapPin size={14} />
                                  {booking.address}
                                </span>
                              </div>

                              <div className="uc-booking-actions">

                                <span className="uc-status">
                                  {booking.status_label ||
                                    booking.status.replaceAll("_", " ")}
                                </span>

                                <small>
                                  Updated{" "}
                                  {new Date(
                                    booking.updated_at ||
                                    booking.created_at
                                  ).toLocaleString("en-IN")}
                                </small>

                                <button
                                  type="button"
                                  onClick={() =>
                                    void showVisitHistory(booking.id)
                                  }
                                >
                                  Visit updates
                                </button>

                                {history[booking.id] && (

                                  <div className="uc-visit-history">

                                    {history[booking.id].map(
                                      (event, n) => (

                                        <div key={n}>
                                          <strong>
                                            {(
                                              event.to_status ||
                                              event.action
                                            ).replaceAll("_", " ")}
                                          </strong>

                                          <small>
                                            {new Date(
                                              event.created_at
                                            ).toLocaleString("en-IN")}
                                          </small>

                                          {event.note && (
                                            <p>{event.note}</p>
                                          )}
                                        </div>
                                      )
                                    )}

                                  </div>
                                )}

                                {identityRole === "seller" && (
                                  <Link
                                    to={
                                      isOpenOrder(order)
                                        ? "/seller/services/orders/current"
                                        : "/seller/services/orders/past"
                                    }
                                  >
                                    Manage visit
                                  </Link>
                                )}

                                {identityRole === "user" &&
                                  [
                                    "requested",
                                    "accepted",
                                    "on_the_way"
                                  ].includes(booking.status) && (

                                    <details className="uc-service-time-request">

                                      <summary>
                                        Request another appointment time
                                      </summary>

                                      <input
                                        type="datetime-local"
                                        value={
                                          timeRequest[booking.id]?.when || ""
                                        }
                                        onChange={e =>
                                          setTimeRequest(old => ({
                                            ...old,
                                            [booking.id]: {
                                              when: e.target.value,
                                              reason:
                                                old[booking.id]?.reason || ""
                                            }
                                          }))
                                        }
                                      />

                                      <input
                                        placeholder="Reason for change"
                                        minLength={10}
                                        value={
                                          timeRequest[booking.id]?.reason || ""
                                        }
                                        onChange={e =>
                                          setTimeRequest(old => ({
                                            ...old,
                                            [booking.id]: {
                                              when:
                                                old[booking.id]?.when || "",
                                              reason: e.target.value
                                            }
                                          }))
                                        }
                                      />

                                      <button
                                        type="button"
                                        disabled={
                                          !timeRequest[booking.id]?.when ||
                                          (timeRequest[booking.id]?.reason || "")
                                            .length < 10
                                        }
                                        onClick={() =>
                                          void askTimeChange(booking.id)
                                        }
                                      >
                                        Send to admin / manager
                                      </button>

                                    </details>
                                  )}

                              </div>
                            </div>
                          </div>
                        ))}

                      </div>

                      <Link
                        to={
                          identityRole === "seller"
                            ? isOpenOrder(order)
                              ? "/seller/services/orders/current"
                              : "/seller/services/orders/past"
                            : manageServicesHref
                        }
                      >
                        View order details <ArrowRight size={15} />
                      </Link>

                    </article>
                  ))}

                </div>
              )}

              <Link
                className="uc-support-link"
                to={
                  identityRole === "seller"
                    ? "/seller/support/tickets"
                    : "/support/tickets"
                }
              >
                Help &amp; support <ArrowRight size={15} />
              </Link>

            </section>
          )} */}

      </div>

      {/* =====================================
          CART BAR
      ===================================== */}

      {cartIds.length > 0 && (

        <div className="uc-cart-bar">

          <div>
            <ShoppingBag size={22} />

            <strong>
              {cartIds.length}{" "}
              {cartIds.length === 1 ? "service" : "services"} selected
            </strong>

            <span>
              {cartItems.every(item => item.price_paise)
                ? currency(cartTotal)
                : "Some prices pending"}
            </span>
          </div>

          <button onClick={() => setCartOpen(true)}>
            View cart <ChevronRight size={19} />
          </button>

        </div>
      )}

      {/* =====================================
          CART DRAWER
      ===================================== */}

      {cartOpen && (

        <div
          className="uc-drawer-overlay"
          onMouseDown={e => {
            if (e.target === e.currentTarget) {
              setCartOpen(false);
            }
          }}
        >

          <aside
            className="uc-cart-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Your service cart"
          >

            <header>
              <div>
                <small>YOUR SELECTION</small>
                <h2>My service cart ({cartItems.length})</h2>
              </div>

              <button
                onClick={() => setCartOpen(false)}
                aria-label="Close cart"
              >
                <X />
              </button>
            </header>

            {cartIds.length ? (

              <>

                <div className="uc-drawer-items">

                  {!loading &&
                    missingCartIds.map(id => (

                      <div
                        className="uc-drawer-item"
                        key={id}
                      >
                        <div>
                          <strong>Service no longer listed</strong>
                          <small className="uc-uncovered-cart">
                            Remove this service to continue.
                          </small>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleServiceCart(id)}
                        >
                          Remove
                        </button>
                      </div>
                    ))}

                  {cartItems.map(item => (

                    <div
                      className="uc-drawer-item"
                      key={item.id}
                    >

                      <span className="uc-service-icon">
                        {item.image_url ? (
                          <img src={item.image_url} alt="" />
                        ) : (
                          iconFor(item.categoryName)
                        )}
                      </span>

                      <div>
                        <strong>{item.name}</strong>
                        <small>{item.categoryName}</small>

                        {coverage.location &&
                          coverage.ids &&
                          !coverage.ids.has(item.id) && (
                            <small className="uc-uncovered-cart">
                              Unavailable at selected location
                            </small>
                          )}

                        <b>
                          {item.price_paise
                            ? currency(item.price_paise)
                            : "Price pending"}
                        </b>

                        {item.pricing_mode !== "fixed" && (
                          <small>
                            {item.pricing_mode === "consultation"
                              ? "Civil consultation fee only"
                              : "Site visit fee only"}
                          </small>
                        )}
                      </div>

                      <button
                        onClick={() => handleToggle(item)}
                        aria-label={`Remove ${item.name}`}
                      >
                        <X size={17} />
                      </button>

                    </div>
                  ))}

                </div>

                <div className="uc-drawer-total">
                  <span>Pay now (listed fees)</span>

                  <strong>
                    {cartItems.every(item => item.price_paise)
                      ? currency(cartTotal)
                      : "Set by admin"}
                  </strong>
                </div>

                <p className="uc-drawer-note">
                  Final prices are validated at checkout. Civil
                  consultation and site-visit charges cover only
                  the consultation or inspection; construction,
                  other work and materials are quoted separately.
                  Unpriced services cannot be paid for yet.
                </p>

                {checkoutBlocked ? (

                  <p className="uc-uncovered-cart" role="status">
                    {unavailableCart || missingCartIds.length
                      ? "Remove unavailable services or change location to continue."
                      : "Verify service availability before continuing."}
                  </p>

                ) : (

                  <Link
                    className="uc-primary-button"
                    to="/service-checkout"
                    onClick={() => setCartOpen(false)}
                  >
                    Continue to checkout <ArrowRight size={19} />
                  </Link>

                )}

              </>

            ) : (

              <div className="uc-empty">
                Your cart is empty. Choose some services to get started.
              </div>

            )}

          </aside>
        </div>
      )}

    </main>
  );
}
