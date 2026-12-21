import {

  useCallback,

  useEffect,

  useRef,

  useState,

} from "react";

import {

  Link,

  useLocation,

  useNavigate,

} from "react-router-dom";



import {

  ApiRequestError,

  deleteAddress,

  getAddresses,

  setDefaultAddress,

} from "../../../services/serviceAddressApi";

import type {

  AddressesPayload,

  SavedAddress,

} from "../../../types/serviceAddress";



const EMPTY_ADDRESSES: AddressesPayload = {

  success: true,

  authenticated: true,

  addresses: [],

  count: 0,

  csrf_token: "",

};



import "../styles/addresses.css";

interface NavigationState {

  message?: string;

}



export function AddressesPage() {

  const navigate = useNavigate();

  const location = useLocation();



  const navigationState =

    location.state as NavigationState | null;



  const [payload, setPayload] =

    useState<AddressesPayload>(

      EMPTY_ADDRESSES,

    );



  const [loading, setLoading] =

    useState(true);



  const [pageError, setPageError] =

    useState("");



  const [successMessage, setSuccessMessage] =

    useState(

      navigationState?.message || "",

    );



  const [busyAddressId, setBusyAddressId] =

    useState("");



  const csrfTokenRef = useRef("");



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



        const details = error.errors.length

          ? ` ${error.errors.join(" ")}`

          : "";



        setPageError(

          `${error.message}${details}`,

        );



        return;

      }



      setPageError(

        error instanceof Error

          ? error.message

          : "Unable to update addresses.",

      );

    },

    [

      location.pathname,

      location.search,

      navigate,

    ],

  );



  const applyPayload = useCallback(

    (result: AddressesPayload) => {

      setPayload(result);

      csrfTokenRef.current =

        result.csrf_token ||

        csrfTokenRef.current;

    },

    [],

  );



  const loadAddresses = useCallback(

    async () => {

      setLoading(true);

      setPageError("");



      try {

        const result = await getAddresses();

        applyPayload(result);

      } catch (error) {

        handleApiError(error);

      } finally {

        setLoading(false);

      }

    },

    [

      applyPayload,

      handleApiError,

    ],

  );



  useEffect(() => {

    const timer = window.setTimeout(() => {

      void loadAddresses();

    }, 0);



    return () => {

      window.clearTimeout(timer);

    };

  }, [loadAddresses]);



  useEffect(() => {

    if (navigationState?.message) {

      window.history.replaceState(

        {},

        document.title,

      );

    }

  }, [navigationState?.message]);



  async function runMutation(

    operation: (

      csrfToken: string,

    ) => Promise<{

      addresses: SavedAddress[];

      csrf_token: string;

      message?: string;

    }>,

  ) {

    setPageError("");

    setSuccessMessage("");



    try {

      let csrfToken =

        csrfTokenRef.current;



      if (!csrfToken) {

        const fresh =

          await getAddresses();



        applyPayload(fresh);

        csrfToken = fresh.csrf_token;

      }



      try {

        const result =

          await operation(csrfToken);



        setPayload((current) => ({

          ...current,

          addresses: result.addresses,

          count: result.addresses.length,

          csrf_token:

            result.csrf_token ||

            current.csrf_token,

        }));



        csrfTokenRef.current =

          result.csrf_token ||

          csrfTokenRef.current;



        setSuccessMessage(

          result.message ||

            "Address updated.",

        );

      } catch (error) {

        if (

          error instanceof ApiRequestError &&

          error.code === "CSRF_FAILED"

        ) {

          const fresh =

            await getAddresses();



          applyPayload(fresh);



          const result =

            await operation(

              fresh.csrf_token,

            );



          setPayload((current) => ({

            ...current,

            addresses: result.addresses,

            count: result.addresses.length,

            csrf_token:

              result.csrf_token ||

              current.csrf_token,

          }));



          csrfTokenRef.current =

            result.csrf_token ||

            csrfTokenRef.current;



          setSuccessMessage(

            result.message ||

              "Address updated.",

          );



          return;

        }



        throw error;

      }

    } catch (error) {

      handleApiError(error);

    }

  }



  async function handleSetDefault(

    address: SavedAddress,

  ) {

    setBusyAddressId(address.id);



    await runMutation(

      (csrfToken) =>

        setDefaultAddress(

          address.id,

          csrfToken,

        ),

    );



    setBusyAddressId("");

  }



  async function handleDelete(

    address: SavedAddress,

  ) {

    const confirmed = window.confirm(

      `Delete the address for ${address.recipient_name}?`,

    );



    if (!confirmed) {

      return;

    }



    setBusyAddressId(address.id);



    await runMutation(

      (csrfToken) =>

        deleteAddress(

          address.id,

          csrfToken,

        ),

    );



    setBusyAddressId("");

  }



  return (

    <>
<main className="react-addresses-page">

        <section className="addresses-page-heading">

          <div>

            <span className="addresses-page-eyebrow">

              Service locations

            </span>



            <h1>Saved Addresses</h1>



            <p>

              Reuse locations for future home-service bookings or add a new address.

            </p>

          </div>



          <Link

            className="addresses-page-button addresses-page-button-primary"

            to="/addresses/new"

          >

            Add New Address

          </Link>

        </section>



        {pageError ? (

          <section

            className="addresses-page-alert addresses-page-alert-error"

            role="alert"

          >

            {pageError}

          </section>

        ) : null}



        {successMessage ? (

          <section

            className="addresses-page-alert addresses-page-alert-success"

            role="status"

          >

            {successMessage}

          </section>

        ) : null}



        {loading ? (

          <section className="addresses-page-loading">

            Loading saved addresses…

          </section>

        ) : payload.addresses.length ? (

          <section className="addresses-page-list">

            {payload.addresses.map(

              (address) => {

                const busy =

                  busyAddressId ===

                  address.id;



                const coordinatesAvailable =

                  address.latitude !== null &&

                  address.latitude !==

                    undefined &&

                  address.longitude !== null &&

                  address.longitude !==

                    undefined;



                return (

                  <article

                    className={[

                      "addresses-page-card",

                      address.is_default

                        ? "addresses-page-card-default"

                        : "",

                    ]

                      .filter(Boolean)

                      .join(" ")}

                    key={address.id}

                  >

                    <div className="addresses-page-top">

                      <strong>

                        {

                          address.recipient_name

                        }

                      </strong>



                      <span className="addresses-page-type">

                        {address.address_type ||

                          "other"}

                      </span>

                    </div>



                    {address.is_default ? (

                      <b className="addresses-page-default">

                        Default

                      </b>

                    ) : null}



                    <p>

                      {address.address_line1}



                      {address.address_line2

                        ? `, ${address.address_line2}`

                        : ""}

                    </p>



                    {address.landmark ? (

                      <p>

                        Landmark:{" "}

                        {address.landmark}

                      </p>

                    ) : null}



                    <p>

                      {address.city},{" "}

                      {address.state} —{" "}

                      {address.postal_code},{" "}

                      {address.country}

                    </p>



                    <p className="addresses-page-phone">

                      <strong>Phone:</strong>{" "}

                      {address.phone}

                    </p>



                    {coordinatesAvailable ? (

                      <small className="addresses-page-gps">

                        GPS: {address.latitude},{" "}

                        {address.longitude}

                      </small>

                    ) : null}



                    <div className="addresses-page-actions">

                      <Link

                        className="addresses-page-button addresses-page-button-secondary"

                        to={`/addresses/${encodeURIComponent(

                          address.id,

                        )}/edit`}

                      >

                        Edit

                      </Link>



                      {!address.is_default ? (

                        <button

                          className="addresses-page-button addresses-page-button-success"

                          type="button"

                          disabled={busy}

                          onClick={() =>

                            void handleSetDefault(

                              address,

                            )

                          }

                        >

                          {busy

                            ? "Updating…"

                            : "Set Default"}

                        </button>

                      ) : null}



                      <button

                        className="addresses-page-button addresses-page-button-danger"

                        type="button"

                        disabled={busy}

                        onClick={() =>

                          void handleDelete(

                            address,

                          )

                        }

                      >

                        {busy

                          ? "Deleting…"

                          : "Delete"}

                      </button>

                    </div>

                  </article>

                );

              },

            )}

          </section>

        ) : (

          <section className="addresses-page-empty">

            <div aria-hidden="true">📍</div>



            <h2>No saved addresses</h2>



            <p>

              Add a location now or during

              checkout.

            </p>



            <Link

              className="addresses-page-button addresses-page-button-primary"

              to="/addresses/new"

            >

              Add Address

            </Link>

          </section>

        )}

      </main>

    </>

  );

}
