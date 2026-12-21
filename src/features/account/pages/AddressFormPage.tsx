import { readServiceLocation, saveServiceLocation } from "../../../services/serviceLocation";
import {

  type ChangeEvent,

  type FormEvent,

  useCallback,

  useEffect,

  useMemo,

  useRef,

  useState,

} from "react";

import {

  Link,

  useLocation,

  useNavigate,

  useParams,

} from "react-router-dom";



import {

  ApiRequestError,

  createAddress,

  getAddresses,

  updateAddress,

} from "../../../services/serviceAddressApi";

import type {

  AddressFormValues,

  SavedAddress,

} from "../../../types/serviceAddress";



const EMPTY_FORM: AddressFormValues = {

  recipient_name: "",

  phone: "",

  alternate_phone: "",

  address_line1: "",

  address_line2: "",

  landmark: "",

  city: "",

  state: "",

  postal_code: "",

  country: "India",

  address_type: "home",

  latitude: "",

  longitude: "",

  is_default: false,

};



import "../styles/address-form.css";

function savedAddressToForm(

  address: SavedAddress,

): AddressFormValues {

  const addressType =

    address.address_type === "work" ||

    address.address_type === "other"

      ? address.address_type

      : "home";



  return {

    recipient_name:

      address.recipient_name || "",

    phone: address.phone || "",

    alternate_phone:

      address.alternate_phone || "",

    address_line1:

      address.address_line1 || "",

    address_line2:

      address.address_line2 || "",

    landmark: address.landmark || "",

    city: address.city || "",

    state: address.state || "",

    postal_code:

      address.postal_code || "",

    country: address.country || "India",

    address_type: addressType,

    latitude:

      address.latitude === null ||

      address.latitude === undefined

        ? ""

        : String(address.latitude),

    longitude:

      address.longitude === null ||

      address.longitude === undefined

        ? ""

        : String(address.longitude),

    is_default:

      Boolean(address.is_default),

  };

}



function validateForm(

  form: AddressFormValues,

): string[] {

  const errors: string[] = [];



  if (form.recipient_name.trim().length < 2) {

    errors.push(

      "Enter the recipient's full name.",

    );

  }



  if (form.phone.trim().length < 8) {

    errors.push(

      "Enter a valid contact number.",

    );

  }



  if (!form.address_line1.trim()) {

    errors.push(

      "House, flat, building, or street is required.",

    );

  }



  if (!form.city.trim()) {

    errors.push("City is required.");

  }



  if (!form.state.trim()) {

    errors.push("State is required.");

  }



  if (form.postal_code.trim().length < 4) {

    errors.push(

      "Enter a valid postal code.",

    );

  }



  const latitude = Number(form.latitude);

  const longitude = Number(form.longitude);



  if (

    !Number.isFinite(latitude) ||

    latitude < -90 ||

    latitude > 90

  ) {

    errors.push(

      "Enter a valid latitude.",

    );

  }



  if (

    !Number.isFinite(longitude) ||

    longitude < -180 ||

    longitude > 180

  ) {

    errors.push(

      "Enter a valid longitude.",

    );

  }



  return errors;

}



function getBrowserPosition(

  options: PositionOptions,

): Promise<GeolocationPosition> {

  return new Promise(

    (resolve, reject) => {

      navigator.geolocation.getCurrentPosition(

        resolve,

        reject,

        options,

      );

    },

  );

}



async function captureBrowserLocation(): Promise<GeolocationPosition> {

  try {

    return await getBrowserPosition({

      enableHighAccuracy: true,

      timeout: 12000,

      maximumAge: 0,

    });

  } catch {

    return getBrowserPosition({

      enableHighAccuracy: false,

      timeout: 12000,

      maximumAge: 60000,

    });

  }

}



export function AddressFormPage() {

  const { addressId = "" } = useParams<{

    addressId?: string;

  }>();



  const editing =

    Boolean(addressId.trim());



  const navigate = useNavigate();

  const location = useLocation();



  const [form, setForm] =

    useState<AddressFormValues>(

      () => {
        const draft = !editing && new URLSearchParams(location.search).get("from-location") === "1" ? readServiceLocation() : null;
        if (!draft) return EMPTY_FORM;
        return { ...EMPTY_FORM, latitude: String(draft.latitude), longitude: String(draft.longitude),
          address_line1: draft.label.startsWith("Map pin") || draft.label === "Current location" ? "" : draft.label.slice(0, 150),
          city: draft.city || "", state: draft.state || "", postal_code: draft.postalCode || "", country: draft.country || "India" };
      },

    );



  const [loading, setLoading] =

    useState(editing);



  const [saving, setSaving] =

    useState(false);



  const [capturingLocation, setCapturingLocation] =

    useState(false);



  const [pageError, setPageError] =

    useState("");



  const [validationErrors, setValidationErrors] =

    useState<string[]>([]);



  const [

    locationStatus,

    setLocationStatus,

  ] = useState("");



  const [

    locationStatusType,

    setLocationStatusType,

  ] = useState<

    "" | "success" | "error"

  >("");



  const csrfTokenRef = useRef("");



  const pageTitle = editing

    ? "Edit Service Address"

    : "Add Service Address";



  const handleApiError = useCallback(

    (error: unknown) => {

      if (error instanceof ApiRequestError) {

        if (

          error.status === 401 ||

          error.code === "AUTH_REQUIRED"

        ) {

          const next = encodeURIComponent(

            `${location.pathname}${location.search}`,

          );



          navigate(

            `${error.loginUrl || "/react/login"}?next=${next}`,

            {

              replace: true,

            },

          );



          return;

        }



        if (error.csrfToken) {

          csrfTokenRef.current =

            error.csrfToken;

        }



        if (error.errors.length) {

          setValidationErrors(

            error.errors,

          );

        }



        setPageError(error.message);

        return;

      }



      setPageError(

        error instanceof Error

          ? error.message

          : "Unable to save the address.",

      );

    },

    [

      location.pathname,

      location.search,

      navigate,

    ],

  );



  const loadAddressData = useCallback(

    async () => {

      setLoading(true);

      setPageError("");



      try {

        const payload =

          await getAddresses();



        csrfTokenRef.current =

          payload.csrf_token;



        if (editing) {

          const selected =

            payload.addresses.find(

              (address) =>

                String(address.id) ===

                String(addressId),

            );



          if (!selected) {

            setPageError(

              "Service address not found.",

            );

            return;

          }



          setForm(

            savedAddressToForm(

              selected,

            ),

          );

        }

      } catch (error) {

        handleApiError(error);

      } finally {

        setLoading(false);

      }

    },

    [

      addressId,

      editing,

      handleApiError,

    ],

  );



  useEffect(() => {

    const timer = window.setTimeout(() => {

      void loadAddressData();

    }, 0);



    return () => {

      window.clearTimeout(timer);

    };

  }, [loadAddressData]);



  const mapUrl = useMemo(() => {

    const latitude =

      Number(form.latitude);



    const longitude =

      Number(form.longitude);



    if (

      !Number.isFinite(latitude) ||

      !Number.isFinite(longitude)

    ) {

      return "";

    }



    return (

      "https://www.openstreetmap.org/" +

      `?mlat=${encodeURIComponent(latitude)}` +

      `&mlon=${encodeURIComponent(longitude)}` +

      `#map=17/${encodeURIComponent(latitude)}` +

      `/${encodeURIComponent(longitude)}`

    );

  }, [

    form.latitude,

    form.longitude,

  ]);



  function updateField(

    event:

      | ChangeEvent<HTMLInputElement>

      | ChangeEvent<HTMLSelectElement>,

  ) {

    const { name } = event.target;



    const value =

      event.target instanceof

        HTMLInputElement &&

      event.target.type === "checkbox"

        ? event.target.checked

        : event.target.value;



    setForm((current) => ({

      ...current,

      [name]: value,

    }));



    setValidationErrors([]);

    setPageError("");

  }



  async function handleCaptureLocation() {

    if (!navigator.geolocation) {

      setLocationStatus(

        "This browser does not support location access.",

      );



      setLocationStatusType("error");

      return;

    }



    const secureContext =

      window.location.protocol ===

        "https:" ||

      window.location.hostname ===

        "localhost" ||

      window.location.hostname ===

        "127.0.0.1";



    if (!secureContext) {

      setLocationStatus(

        "Location access requires HTTPS or localhost.",

      );



      setLocationStatusType("error");

      return;

    }



    setCapturingLocation(true);

    setLocationStatus(

      "Getting current location…",

    );

    setLocationStatusType("");



    try {

      const position =

        await captureBrowserLocation();



      setForm((current) => ({

        ...current,

        latitude:

          position.coords.latitude.toFixed(

            7,

          ),

        longitude:

          position.coords.longitude.toFixed(

            7,

          ),

      }));



      setLocationStatus(

        `Location captured with approximately ${Math.round(

          position.coords.accuracy || 0,

        )} metre accuracy.`,

      );



      setLocationStatusType(

        "success",

      );

    } catch {

      setLocationStatus(

        "Unable to capture location. Enter coordinates manually.",

      );



      setLocationStatusType("error");

    } finally {

      setCapturingLocation(false);

    }

  }



  async function saveWithCsrf(

    csrfToken: string,

  ) {

    if (editing) {

      return updateAddress(

        addressId,

        form,

        csrfToken,

      );

    }



    return createAddress(

      form,

      csrfToken,

    );

  }



  async function handleSubmit(

    event: FormEvent<HTMLFormElement>,

  ) {

    event.preventDefault();



    const errors =

      validateForm(form);



    if (errors.length) {

      setValidationErrors(errors);

      setPageError(

        "Correct the address details.",

      );

      return;

    }



    setSaving(true);

    setPageError("");

    setValidationErrors([]);



    try {

      let csrfToken =

        csrfTokenRef.current;



      if (!csrfToken) {

        const fresh =

          await getAddresses();



        csrfToken =

          fresh.csrf_token;



        csrfTokenRef.current =

          csrfToken;

      }



      try {

        const result =

          await saveWithCsrf(

            csrfToken,

          );
        if (new URLSearchParams(location.search).get("return") === "service-checkout" && result.address && result.address.latitude != null && result.address.longitude != null) {
          const a = result.address;
          saveServiceLocation({ addressId: a.id, latitude: a.latitude!, longitude: a.longitude!, label: `${a.address_line1}, ${a.city}` });
        }




        navigate(

          new URLSearchParams(location.search).get("return") === "service-checkout" ? "/service-checkout" : "/addresses",

          {

            replace: true,

            state: {

              message:

                result.message ||

                "Service address saved.",

            },

          },

        );

      } catch (error) {

        if (

          error instanceof ApiRequestError &&

          error.code === "CSRF_FAILED"

        ) {

          const fresh =

            await getAddresses();



          csrfTokenRef.current =

            fresh.csrf_token;



          const result =

            await saveWithCsrf(

              fresh.csrf_token,

            );
          if (new URLSearchParams(location.search).get("return") === "service-checkout" && result.address && result.address.latitude != null && result.address.longitude != null) {
            const a = result.address;
            saveServiceLocation({ addressId: a.id, latitude: a.latitude!, longitude: a.longitude!, label: `${a.address_line1}, ${a.city}` });
          }




          navigate(

            new URLSearchParams(location.search).get("return") === "service-checkout" ? "/service-checkout" : "/addresses",

            {

              replace: true,

              state: {

                message:

                  result.message ||

                  "Service address saved.",

              },

            },

          );



          return;

        }



        throw error;

      }

    } catch (error) {

      handleApiError(error);

    } finally {

      setSaving(false);

    }

  }



  return (

    <>
<main className="react-address-form-page">

        <section className="address-form-heading">

          <div>

            <span className="address-form-eyebrow">

              Saved service locations

            </span>



            <h1>{pageTitle}</h1>



            <p>

              A precise latitude and

              longitude are required so the

              system can find stocked sellers

              near the service location.

            </p>

          </div>



          <Link

            className="address-form-button address-form-button-secondary"

            to={new URLSearchParams(location.search).get("return") === "service-checkout" ? "/service-checkout" : "/addresses"}

          >

            Back to Addresses

          </Link>

        </section>



        {pageError ? (

          <section

            className="address-form-alert"

            role="alert"

          >

            {pageError}



            {validationErrors.length ? (

              <ul>

                {validationErrors.map(

                  (error) => (

                    <li key={error}>

                      {error}

                    </li>

                  ),

                )}

              </ul>

            ) : null}

          </section>

        ) : null}



        {loading ? (

          <section className="address-form-loading">

            Loading address…

          </section>

        ) : (

          <form

            className="address-form-card"

            onSubmit={(event) =>

              void handleSubmit(event)

            }

          >

            <section className="address-form-location-card">

              <div>

                <strong>

                  Service coordinates

                </strong>



                <p>

                  Use GPS or enter latitude

                  and longitude manually. The

                  complete street address is

                  still required.

                </p>

              </div>



              <button

                className="address-form-button address-form-button-secondary"

                type="button"

                disabled={

                  capturingLocation ||

                  saving

                }

                onClick={() =>

                  void handleCaptureLocation()

                }

              >

                {capturingLocation

                  ? "Getting Location…"

                  : "Use My Current Location"}

              </button>

            </section>



            <div

              className={[

                "address-form-location-status",

                locationStatusType,

              ]

                .filter(Boolean)

                .join(" ")}

              role="status"

            >

              {locationStatus}

            </div>



            <div className="address-form-grid">

              <label className="address-form-field">

                Latitude



                <input

                  type="number"

                  step="any"

                  name="latitude"

                  value={form.latitude}

                  required

                  onChange={updateField}

                />

              </label>



              <label className="address-form-field">

                Longitude



                <input

                  type="number"

                  step="any"

                  name="longitude"

                  value={form.longitude}

                  required

                  onChange={updateField}

                />

              </label>



              <label className="address-form-field">

                Recipient full name



                <input

                  type="text"

                  name="recipient_name"

                  value={

                    form.recipient_name

                  }

                  required

                  autoComplete="name"

                  onChange={updateField}

                />

              </label>



              <label className="address-form-field">

                Contact number



                <input

                  type="tel"

                  name="phone"

                  value={form.phone}

                  required

                  autoComplete="tel"

                  onChange={updateField}

                />

              </label>



              <label className="address-form-field">

                Alternate contact number



                <input

                  type="tel"

                  name="alternate_phone"

                  value={

                    form.alternate_phone

                  }

                  onChange={updateField}

                />

              </label>



              <label className="address-form-field">

                Address type



                <select

                  name="address_type"

                  value={

                    form.address_type

                  }

                  onChange={updateField}

                >

                  <option value="home">

                    Home

                  </option>



                  <option value="work">

                    Work

                  </option>



                  <option value="other">

                    Other

                  </option>

                </select>

              </label>



              <label className="address-form-field address-form-field-wide">

                House / Flat / Building /

                Street



                <input

                  type="text"

                  name="address_line1"

                  value={

                    form.address_line1

                  }

                  required

                  autoComplete="address-line1"

                  onChange={updateField}

                />

              </label>



              <label className="address-form-field address-form-field-wide">

                Area / Locality



                <input

                  type="text"

                  name="address_line2"

                  value={

                    form.address_line2

                  }

                  autoComplete="address-line2"

                  onChange={updateField}

                />

              </label>



              <label className="address-form-field">

                Landmark



                <input

                  type="text"

                  name="landmark"

                  value={form.landmark}

                  onChange={updateField}

                />

              </label>



              <label className="address-form-field">

                City



                <input

                  type="text"

                  name="city"

                  value={form.city}

                  required

                  autoComplete="address-level2"

                  onChange={updateField}

                />

              </label>



              <label className="address-form-field">

                State



                <input

                  type="text"

                  name="state"

                  value={form.state}

                  required

                  autoComplete="address-level1"

                  onChange={updateField}

                />

              </label>



              <label className="address-form-field">

                PIN / Postal code



                <input

                  type="text"

                  name="postal_code"

                  value={

                    form.postal_code

                  }

                  required

                  autoComplete="postal-code"

                  onChange={updateField}

                />

              </label>



              <label className="address-form-field">

                Country



                <input

                  type="text"

                  name="country"

                  value={form.country}

                  required

                  autoComplete="country-name"

                  onChange={updateField}

                />

              </label>

            </div>



            <div className="address-form-map">

              {mapUrl ? (

                <a

                  target="_blank"

                  rel="noopener noreferrer"

                  href={mapUrl}

                >

                  Open service location on map

                </a>

              ) : (

                <span className="address-form-map-empty">

                  Enter valid coordinates to

                  view the service location.

                </span>

              )}

            </div>



            <label className="address-form-default">

              <input

                type="checkbox"

                name="is_default"

                checked={form.is_default}

                onChange={updateField}

              />



              Make this my default address

            </label>



            <div className="address-form-actions">

              <button

                className="address-form-button address-form-button-primary"

                type="submit"

                disabled={saving}

              >

                {saving

                  ? "Saving…"

                  : "Save Address"}

              </button>



              <Link

                className="address-form-button address-form-button-secondary"

                to={new URLSearchParams(location.search).get("return") === "service-checkout" ? "/service-checkout" : "/addresses"}

              >

                Cancel

              </Link>

            </div>

          </form>

        )}

      </main>

    </>

  );

}
