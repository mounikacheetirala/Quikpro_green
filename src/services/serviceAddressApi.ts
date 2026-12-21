import type {
  AddressFormValues,
  AddressMutationPayload,
  AddressesPayload,
} from "../types/serviceAddress";

const API_BASE_URL = String(import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
// Saved addresses belong to the home-service checkout flow.
const ADDRESS_API = "/react/api/commerce/addresses";

interface ApiErrorPayload {
  success?: boolean;
  message?: string;
  code?: string;
  errors?: string[];
  csrf_token?: string;
  login_url?: string;
}

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: string;
  readonly errors: string[];
  readonly csrfToken: string;
  readonly loginUrl: string;

  constructor(message: string, status: number, payload: ApiErrorPayload = {}) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = String(payload.code || "").trim().toUpperCase();
    this.errors = Array.isArray(payload.errors) ? payload.errors.map(String) : [];
    this.csrfToken = String(payload.csrf_token || "").trim();
    this.loginUrl = String(payload.login_url || "/react/login").trim();
  }
}

async function readJson<T>(response: Response): Promise<T> {
  const payload = (await response.json().catch(() => ({}))) as T & ApiErrorPayload;
  if (!response.ok || payload.success === false) {
    throw new ApiRequestError(
      payload.message || `Request failed with status ${response.status}.`,
      response.status,
      payload,
    );
  }
  return payload;
}

function addressRequestValues(values: AddressFormValues): Record<string, string | boolean> {
  return {
    recipient_name: values.recipient_name.trim(),
    phone: values.phone.trim(),
    alternate_phone: values.alternate_phone.trim(),
    address_line1: values.address_line1.trim(),
    address_line2: values.address_line2.trim(),
    landmark: values.landmark.trim(),
    city: values.city.trim(),
    state: values.state.trim(),
    postal_code: values.postal_code.trim(),
    country: values.country.trim() || "India",
    address_type: values.address_type,
    latitude: values.latitude.trim(),
    longitude: values.longitude.trim(),
    is_default: values.is_default,
  };
}

async function postForm<T>(path: string, values: Record<string, string | boolean>, csrfToken: string): Promise<T> {
  const body = new URLSearchParams();
  if (csrfToken.trim()) body.set("csrf_token", csrfToken.trim());
  Object.entries(values).forEach(([key, value]) => body.set(key, String(value)));
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    credentials: "include",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
      ...(csrfToken.trim() ? { "X-CSRF-Token": csrfToken.trim() } : {}),
    },
    body: body.toString(),
  });
  return readJson<T>(response);
}

export async function getAddresses(): Promise<AddressesPayload> {
  const response = await fetch(`${API_BASE_URL}${ADDRESS_API}`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  return readJson<AddressesPayload>(response);
}

export function createAddress(values: AddressFormValues, csrfToken: string): Promise<AddressMutationPayload> {
  return postForm(ADDRESS_API, addressRequestValues(values), csrfToken);
}

export function updateAddress(addressId: string, values: AddressFormValues, csrfToken: string): Promise<AddressMutationPayload> {
  return postForm(`${ADDRESS_API}/${encodeURIComponent(addressId)}/update`, addressRequestValues(values), csrfToken);
}

export function setDefaultAddress(addressId: string, csrfToken: string): Promise<AddressMutationPayload> {
  return postForm(`${ADDRESS_API}/${encodeURIComponent(addressId)}/default`, {}, csrfToken);
}

export function deleteAddress(addressId: string, csrfToken: string): Promise<AddressMutationPayload> {
  return postForm(`${ADDRESS_API}/${encodeURIComponent(addressId)}/delete`, {}, csrfToken);
}
