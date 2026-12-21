const API_ROOT = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

export interface ServiceMedia {
  id: string;
  name: string;
  kind: "image" | "video";
  mime_type: string;
  size_bytes: number;
  url: string;
}
export interface ServiceItem {
  id: string;
  category_id: string;
  name: string;
  description: string;
  sort_order: number;
  is_active: boolean;
  price_paise: number | null;
  override_price_paise?: number | null;
  pricing_mode: "fixed" | "visit" | "consultation";
  pricing_note?: string;
  price_rupees?: string;
  duration_minutes: number;
  image_url?: string;
  media?: ServiceMedia[];
}
export interface ServiceCategory {
  id: string;
  name: string;
  description?: string;
  consultation_fee_paise?: number | null;
  consultation_fee_rupees?: string;
  image_url?: string;
  sort_order: number;
  is_active: boolean;
  items: ServiceItem[];
}
export interface Provider {
  id: string;
  name: string;
  location: string;
  distance_km?: number;
}
export interface ServiceBooking {
  batch_id?: string;
  visit_group?: string;
  checkout_id?: string;
  id: string;
  service_name: string;
  customer_id: string;
  provider_id: string;
  item_id: string;
  address: string;
  status: string;
  status_label?: string;
  payment_status?: "paid" | "partial" | "pending" | "failed" | null;
  payment_mode?: "full" | "partial" | "location";
  online_paid_paise?: number;
  location_paid_paise?: number;
  balance_paise?: number;
  pending_time_change?: boolean;
  updated_at?: string;
  created_at: string;
  appointment_at?: string | null;
  amount_paise?: number | null;
  pricing_mode?: "fixed" | "visit" | "consultation";
  customer_name?: string;
  customer_phone?: string;
  provider_phone?: string;
  contact_available?: boolean;
  directions_available?: boolean;
  provider_name?: string;
}
export interface ServiceIdentity {
  id: string;
  role: string;
  full_name: string;
}
export async function serviceRequest<T>(path: string, csrfToken?: string, body?: unknown): Promise<T> {
  const response = await fetch(API_ROOT + path, {
    method: body === undefined ? "GET" : "POST",
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...(body === undefined ? {} : {
        "Content-Type": "application/json",
        "X-CSRF-Token": csrfToken || "",
      }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.success) {
    throw new Error(result.message || (response.status === 404
      ? "Service API returned 404. Install and restart the matching backend, then check /react/api/services/health."
      : "Unable to complete your request."));
  }
  return result as T;
}

export function groupServiceBatches<T extends ServiceBooking>(bookings: T[]): T[][] {
  const groups = new Map<string, T[]>();
  for (const job of bookings) { const key = job.batch_id || job.id; groups.set(key, [...(groups.get(key) || []), job]); }
  return [...groups.values()].map(rows => rows.sort((a, b) => (a.appointment_at || "").localeCompare(b.appointment_at || "")));
}
