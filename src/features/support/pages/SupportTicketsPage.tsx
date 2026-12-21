import { useCallback, useEffect, useMemo, useState } from "react";

import { Link, useNavigate } from "react-router-dom";
import { isSellerRole } from "../../../lib/jwtAuth";



type RequesterRole = "user" | "seller" | string;



type Agent = {

  name?: string;

  employee_id?: string;

};



type TicketUpdate = {

  id: string;

  status: string;

  message: string;

  created_at: string;

  customer_contacted?: boolean;

  requester_contacted?: boolean;

  agent?: Agent | null;

};



type Ticket = {

  id: string;

  ticket_number: string;

  requester_role?: RequesterRole;

  support_channel?: string;

  context_type?: string;

  context_id?: string;

  booking_id?: string;

  batch_id?: string;

  batch_number?: string;

  order_id: string;

  order_number?: string;

  order_customer_name?: string;

  item_name?: string;

  issue_type: string;

  subject: string;

  description: string;

  priority: string;

  status: string;

  created_at: string;

  updated_at: string;

  updates?: TicketUpdate[];

  last_customer_contact?: (Agent & { contacted_at?: string }) | null;

  last_requester_contact?: (Agent & { contacted_at?: string }) | null;

};



type Payload = {

  success: boolean;

  authenticated?: boolean;

  requester_role?: RequesterRole;

  support_channel?: string;

  tickets?: Ticket[];

  csrf_token?: string;

  login_url?: string;

  message?: string;

};



import "../styles/support-tickets.css";

function roleLabel(role: RequesterRole | undefined): string {

  if (isSellerRole(role)) return "Provider Support";

  return "Customer Support";

}



function roleNoun(role: RequesterRole | undefined): string {

  if (isSellerRole(role)) return "service partner";

  return "customer";

}



function raiseIssueUrl(role: RequesterRole | undefined): string {

  if (isSellerRole(role)) return "/seller/services/orders/current";
  return "/my-bookings";

}



function raiseIssueLabel(role: RequesterRole | undefined): string {

  if (isSellerRole(role)) return "Go to provider bookings";
  return "Choose a service booking";

}



export default function SupportTicketsPage() {

  const navigate = useNavigate();

  const [tickets, setTickets] = useState<Ticket[]>([]);

  const [requesterRole, setRequesterRole] = useState<RequesterRole>("user");

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");



  const load = useCallback(async () => {

    setLoading(true);

    setError("");



    try {

      const response = await fetch("/react/api/support/tickets", {

        credentials: "include",

        headers: { Accept: "application/json" },

      });



      const payload = (await response

        .json()

        .catch(() => ({}))) as Payload;



      if (response.status === 401) {

        navigate(payload.login_url || "/react/login", {

          replace: true,

        });

        return;

      }



      if (!response.ok || payload.success !== true) {

        throw new Error(

          payload.message || "Unable to load support tickets.",

        );

      }



      setRequesterRole(payload.requester_role || "user");

      setTickets(payload.tickets || []);

    } catch (err) {

      setError(

        err instanceof Error

          ? err.message

          : "Unable to load support tickets.",

      );

    } finally {

      setLoading(false);

    }

  }, [navigate]);



  useEffect(() => {

    void load();

  }, [load]);



  const noun = roleNoun(requesterRole);

  const supportName = roleLabel(requesterRole);

  const issueUrl = raiseIssueUrl(requesterRole);



  const activeCount = useMemo(

    () =>

      tickets.filter(

        (ticket) =>

          !["resolved", "closed"].includes(

            String(ticket.status || "").toLowerCase(),

          ),

      ).length,

    [tickets],

  );



  return (

    <>
<main className="support-tickets-page">

        <div className="st-shell">

          <section className="st-head">

            <div>

              <span className="st-number">Help & Support</span>

              <h1>My Tickets</h1>

              <p>

                Track your support requests and see updates from the complaint-management team.

              </p>

            </div>



            <div className="st-actions">

              <Link className="st-btn" to={issueUrl}>

                {raiseIssueLabel(requesterRole)}

              </Link>



              {!isSellerRole(requesterRole) ? (

                <Link className="st-btn secondary" to="/contact-us">

                  Contact Us

                </Link>

              ) : null}

            </div>

          </section>



          <div className="st-role-banner">

            <span>{supportName}</span>

            <span>·</span>

            <span>{activeCount} active</span>

            <span>·</span>

            <span>{tickets.length} total tickets</span>

          </div>



          {error ? (

            <div className="st-alert" role="alert">

              {error}

            </div>

          ) : null}



          {loading ? (

            <div className="st-empty">Loading your tickets…</div>

          ) : tickets.length ? (

            <section className="st-grid">

              {tickets.map((ticket) => {

                const lastContact =

                  ticket.last_requester_contact ||

                  ticket.last_customer_contact;



                return (

                  <article className="st-ticket" key={ticket.id}>

                    <div className="st-ticket-top">

                      <div>

                        <span className="st-number">

                          {ticket.ticket_number}

                        </span>

                        <h2>{ticket.subject}</h2>

                      </div>



                      <span className="st-chip">

                        {ticket.status.replaceAll("_", " ")}

                      </span>

                    </div>



                    <div className="st-meta">

                      <span>

                        {ticket.context_type

                          ? ticket.context_type.replaceAll("_", " ")

                          : supportName}

                      </span>



                      {ticket.order_number || ticket.order_id ? (

                        <span>

                          Booking {ticket.order_number || ticket.order_id}

                        </span>

                      ) : null}



                      {ticket.batch_number ? (

                        <span>Reference {ticket.batch_number}</span>

                      ) : null}



                      {ticket.item_name ? (

                        <span>Service: {ticket.item_name}</span>

                      ) : null}



                      <span>{ticket.issue_type.replaceAll("_", " ")}</span>

                      <span>Priority: {ticket.priority}</span>

                    </div>



                    {ticket.order_customer_name &&

                    isSellerRole(requesterRole) ? (

                      <p>

                        <strong>Related customer:</strong>{" "}

                        {ticket.order_customer_name}

                      </p>

                    ) : null}



                    <p className="st-desc">{ticket.description}</p>



                    {lastContact ? (

                      <p>

                        <strong>Support contacted this {noun}:</strong>{" "}

                        {lastContact.name || "Support employee"} (

                        {lastContact.employee_id ||

                          "Employee ID unavailable"}

                        )

                      </p>

                    ) : null}



                    {ticket.updates?.length ? (

                      <div className="st-updates">

                        <strong>Support updates</strong>



                        {ticket.updates.map((update) => (

                          <div className="st-update" key={update.id}>

                            <div>

                              <strong>

                                {update.agent?.name || "Support team"}

                              </strong>

                              {update.agent?.employee_id

                                ? ` (${update.agent.employee_id})`

                                : ""}{" "}

                              ·{" "}

                              {new Date(

                                update.created_at,

                              ).toLocaleString()}

                            </div>



                            {update.message ? (

                              <div>{update.message}</div>

                            ) : null}

                          </div>

                        ))}

                      </div>

                    ) : null}

                  </article>

                );

              })}

            </section>

          ) : (

            <section className="st-empty">

              <h2>No tickets yet</h2>

              <p>

                New {supportName.toLowerCase()} tickets should start from the related{" "}

                {isSellerRole(requesterRole) ? "provider service booking" : "customer service booking"}{" "}

                so the complaint-management team receives the correct context.

              </p>

              <Link className="st-btn" to={issueUrl}>

                {raiseIssueLabel(requesterRole)}

              </Link>

            </section>

          )}

        </div>

      </main>

    </>

  );

}
