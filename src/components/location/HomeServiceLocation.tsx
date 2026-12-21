
import { useEffect, useRef, useState } from "react";
import { MapPin, ChevronDown, X, Navigation, Search, MapPinned } from "lucide-react";
import { OpenStreetLocationPicker } from "./OpenStreetLocationPicker";
import { getAddresses } from "../../services/serviceAddressApi";
import {
  saveServiceLocation,
  type ServiceLocation
} from "../../services/serviceLocation";
import type { SavedAddress } from "../../types/serviceAddress";
import { serviceRequest } from "../../services/serviceMarketplaceApi";
import "../../styles/home-service-location.css";

type Props = {
  customer: boolean;
  location: ServiceLocation | null;
  coverage: number | null;
  coverageLoading: boolean;
  coverageError: string;
};

export function HomeServiceLocation({
  customer,
  location,
  coverage,
  coverageLoading,
  coverageError
}: Props) {
  const [open, setOpen] = useState(false);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ServiceLocation[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const request = useRef(0);
  const containerRef = useRef<HTMLElement>(null);
  const [showMap, setShowMap] = useState(false);
  function select(value: ServiceLocation) {
    request.current++;
    setBusy(false);
    setMessage("");
    setResults([]);
    setOpen(false);
    setQuery("");
    saveServiceLocation(value);
  }

  // Close popup when clicking outside or pressing Escape.
  useEffect(() => {
    if (!open) return;

    function handleOutsideClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  // Load saved addresses for customers.
  useEffect(() => {
    let active = true;

    if (customer) {
      void getAddresses()
        .then(result => {
          if (active) {
            setAddresses(result.addresses);
          }
        })
        .catch(() => {
          if (active) {
            setMessage("Saved addresses could not be loaded.");
          }
        });
    }

    return () => {
      active = false;
    };
  }, [customer]);

  async function search() {
    if (query.trim().length < 3 || busy) return;

    const sequence = ++request.current;

    setBusy(true);
    setMessage("");
    setResults([]);

    try {
      const response = await serviceRequest<{
        locations: ServiceLocation[];
      }>(
        `/react/api/services/location-search?q=${encodeURIComponent(
          query.trim()
        )}`
      );

      if (request.current !== sequence) return;

      setResults(response.locations);

      if (!response.locations.length) {
        setMessage(
          "No matching locations. Try a city, area or postal code."
        );
      }
    } catch (error) {
      if (request.current === sequence) {
        setMessage(
          error instanceof Error
            ? error.message
            : "Location search unavailable. Use the map instead."
        );
      }
    } finally {
      if (request.current === sequence) {
        setBusy(false);
      }
    }
  }

  function live() {
    if (!navigator.geolocation) {
      setMessage(
        "Geolocation is unavailable. Search or use the map."
      );
      return;
    }

    const sequence = ++request.current;

    setBusy(true);
    setMessage("");

    navigator.geolocation.getCurrentPosition(
      position => {
        if (request.current !== sequence) return;

        select({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          label: "Current location"
        });
      },
      () => {
        if (request.current === sequence) {
          setBusy(false);
          setMessage(
            "Unable to access your location. Allow location access over HTTPS, or search instead."
          );
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0
      }
    );
  }

  function clearLocation() {
    request.current++;
    setBusy(false);
    setMessage("");
    setResults([]);
    setQuery("");
    saveServiceLocation(null);
    setOpen(false);
  }

  const locationLabel =
    location?.label || "Choose service location";

  const coverageLabel = coverageLoading
    ? "Checking nearby professionals..."
    : coverageError
      ? "Availability check failed"
      : coverage !== null
        ? `${coverage} service types available`
        : "Select your location for local services";

  return (
    <section
      className={`uc-location-box ${open ? "is-open" : ""}`}
      aria-label="Service location"
      ref={containerRef}
    >
      {/* COMPACT NAVBAR LOCATION TRIGGER */}

      <button
        className="uc-location-trigger"
        type="button"
        onClick={() => setOpen(value => !value)}
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        <span className="uc-location-icon">
          <MapPin size={19} />
        </span>

        <span className="uc-location-text">
          <strong>{locationLabel}</strong>
          <small>{coverageLabel}</small>
        </span>

        <span className="uc-location-change">
          {open ? <X size={17} /> : <ChevronDown size={17} />}
        </span>
      </button>

      {/* FLOATING LOCATION POPUP */}

     
{open && (
  <div
    className="uc-location-overlay"
    onMouseDown={event => {
      if (event.target === event.currentTarget) {
        setOpen(false);
      }
    }}
  >
    <div
      className="uc-location-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Select service location"
    >
      {/* MODAL HEADER */}

      <div className="uc-location-modal-header">
        <div className="uc-location-modal-title">
          <span className="uc-modal-pin">
            <MapPin size={20} />
          </span>

          <div>
            <h3>Select Service Location</h3>
            <p>
              Choose your location to find available QuikPro home services.
            </p>
          </div>
        </div>

        <button
          type="button"
          className="uc-modal-close"
          onClick={() => setOpen(false)}
          aria-label="Close location selector"
        >
          <X size={20} />
        </button>
      </div>

      {/* MODAL CONTENT */}

      <div className="uc-location-modal-body">

        <div className="uc-location-intro">
          <span className="uc-modal-pin">
            <MapPin size={19} />
          </span>

          <div>
            <h4>Select your service location</h4>
            <p>
              Choose your location once and QuikPro will use it
              to show services available in your area.
            </p>
          </div>
        </div>

        {/* CURRENT LOCATION */}

        <div className="uc-modal-location-actions">
          <button
            type="button"
            className="uc-modal-live-button"
            onClick={live}
            disabled={busy}
          >
            <Navigation size={17} />
            {busy ? "Finding location..." : "Use my location"}
          </button>

          <button
            type="button"
            className="uc-modal-manual-button"
            onClick={() => {
              document
                .getElementById("uc-location-search-input")
                ?.focus();
            }}
          >
            Enter location manually
          </button>
        </div>

        {/* SEARCH LOCATION */}

        <div className="uc-modal-section">
          <label htmlFor="uc-location-search-input">
            Search your service area or landmark
          </label>

          <form
            className="uc-modal-search"
            onSubmit={event => {
              event.preventDefault();
              void search();
            }}
          >
            <Search size={18} />

            <input
              id="uc-location-search-input"
              value={query}
              maxLength={150}
              onChange={event => setQuery(event.target.value)}
              placeholder="Search area, city, street or PIN code"
            />

            <button
              type="submit"
              disabled={busy || query.trim().length < 3}
            >
              Search
            </button>
          </form>

          <small className="uc-modal-hint">
            Search for your area, street, city or postal code.
          </small>

          {results.length > 0 && (
            <div className="uc-modal-results">
              {results.map((result, index) => (
                <button
                  type="button"
                  key={`${result.latitude}-${result.longitude}-${index}`}
                  onClick={() => select(result)}
                >
                  <MapPin size={17} />
                  {result.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* SAVED ADDRESSES */}

        {customer && (
          <div className="uc-modal-section uc-modal-saved">
            <label htmlFor="uc-saved-address">
              Select a saved service address
            </label>

            <select
              id="uc-saved-address"
              value={location?.addressId || ""}
              onChange={event => {
                const address = addresses.find(
                  row => row.id === event.target.value
                );

                if (
                  address &&
                  address.latitude != null &&
                  address.longitude != null
                ) {
                  select({
                    latitude: address.latitude,
                    longitude: address.longitude,
                    addressId: address.id,
                    label: [
                      address.address_line1,
                      address.city
                    ].filter(Boolean).join(", "),
                    city: address.city,
                    state: address.state,
                    postalCode: address.postal_code,
                    country: address.country
                  });
                }
              }}
            >
              <option value="">Choose saved address</option>

              {addresses.map(address => (
                <option
                  key={address.id}
                  value={address.id}
                  disabled={
                    address.latitude == null ||
                    address.longitude == null
                  }
                >
                  {address.address_type} · {address.address_line1},{" "}
                  {address.city}
                  {address.latitude == null ||
                  address.longitude == null
                    ? " (map pin required)"
                    : ""}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* MAP PICKER */}

        <div className="uc-modal-map-section">
          <button
            type="button"
            className="uc-modal-map-heading"
            onClick={() =>
              setShowMap(value => !value)
            }
          >
            <MapPinned size={18} />
            Choose location on map
            <ChevronDown
              size={17}
              className={showMap ? "rotated" : ""}
            />
          </button>

          {showMap && (
            <div className="uc-modal-map">
              <OpenStreetLocationPicker
                latitude={location?.latitude}
                longitude={location?.longitude}
                onSelect={point =>
                  select({
                    ...point,
                    label: `Map pin (${point.latitude.toFixed(
                      4
                    )}, ${point.longitude.toFixed(4)})`
                  })
                }
              />
            </div>
          )}
        </div>

        {/* STATUS */}

        {busy && (
          <p className="uc-modal-message">
            Finding your location...
          </p>
        )}

        {message && (
          <p className="uc-modal-message" role="status">
            {message}
          </p>
        )}

        {/* FOOTER */}

        <div className="uc-location-modal-footer">
          <span>
            Search data © OpenStreetMap contributors.
            Confirm your exact address before payment.
          </span>

          {location && (
            <button
              type="button"
              onClick={clearLocation}
            >
              Clear selected location
            </button>
          )}
        </div>

      </div>
    </div>
  </div>
)}

    </section>
  );
}
