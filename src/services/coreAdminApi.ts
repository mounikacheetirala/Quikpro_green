const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || ""
).replace(/\/$/, "");

export interface CoreAccount {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  role: string;
  account_type?: string;
  status: string;
  login_method?: string;
  created_at?: string;
  updated_at?: string;
  last_login_at?: string;
  is_blocked?: boolean;
  is_deleted?: boolean;
  email_verified?: boolean;
  account_source?: string;
  rejection_reason?: string;
  seller_verification_status?: string;
  business_name?: string;
  gst_number?: string;
  bank_verified?: boolean;
  service_radius_km?: number;
  latitude?: number;
  longitude?: number;
  maps_url?: string;
}

export interface CoreApiResponse {
  success: boolean;
  message?: string;
  code?: string;
  errors?: string[];
  authenticated?: boolean;
  csrf_token?: string;
  account?: CoreAccount;
  accounts?: CoreAccount[];
  manager?: CoreAccount;
  managers?: CoreAccount[];
  admin?: CoreAccount;
  summary?: Record<string, unknown>;
  features?: Record<string, boolean>;
  navigation?: Record<string, string>;
  item_image_max_mb?: number;
  category_image_max_mb?: number;
  allowed_roles?: string[];
  allowed_statuses?: string[];
  [key: string]: unknown;
}

export class CoreAdminApiError extends Error {
  status?: number;
  code?: string;
  payload?: CoreApiResponse;

  constructor(
    message: string,
    options: {
      status?: number;
      code?: string;
      payload?: CoreApiResponse;
    } = {},
  ) {
    super(message);
    this.name = "CoreAdminApiError";
    this.status = options.status;
    this.code = options.code;
    this.payload = options.payload;
  }
}

function apiUrl(path: string): string {
  return `${API_BASE_URL}${path}`;
}

async function request<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(apiUrl(path), {
    credentials: "include",
    cache: "no-store",
    ...init,
    headers: {
      Accept: "application/json",
      ...(init.headers || {}),
    },
  });

  const payload = (await response
    .json()
    .catch(() => ({}))) as T & CoreApiResponse;

  if (!response.ok || payload.success === false) {
    throw new CoreAdminApiError(
      payload.message ||
        "Unable to complete the request.",
      {
        status: response.status,
        code: payload.code,
        payload,
      },
    );
  }

  return payload;
}

function postJson<T>(
  path: string,
  csrfToken: string,
  body: Record<string, unknown>,
): Promise<T> {
  return request<T>(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-CSRF-Token": csrfToken,
    },
    body: JSON.stringify(body),
  });
}

export const loadCoreHome = () =>
  request<CoreApiResponse>(
    "/react/api/home",
  );

export const loadAdminDashboard = () =>
  request<CoreApiResponse>(
    "/react/api/admin/dashboard",
  );

export function loadAdminAccounts(
  input: {
    role?: string;
    status?: string;
    query?: string;
  } = {},
) {
  const params = new URLSearchParams();

  if (input.role) params.set("role", input.role);
  if (input.status) params.set("status", input.status);
  if (input.query) params.set("q", input.query);

  const query = params.toString();

  return request<CoreApiResponse>(
    `/react/api/admin/accounts${
      query ? `?${query}` : ""
    }`,
  );
}

export const loadAdminAccount = (
  userId: string,
) =>
  request<CoreApiResponse>(
    `/react/api/admin/accounts/${encodeURIComponent(
      userId,
    )}`,
  );

export const updateAdminAccountStatus = (
  userId: string,
  csrfToken: string,
  status: "approved" | "disabled",
) =>
  postJson<CoreApiResponse>(
    `/react/api/admin/accounts/${encodeURIComponent(
      userId,
    )}/status`,
    csrfToken,
    { status },
  );

export const requestAdminAccountRejectionReview = (
  userId: string,
  csrfToken: string,
) =>
  postJson<CoreApiResponse>(
    `/react/api/admin/accounts/${encodeURIComponent(
      userId,
    )}/reject`,
    csrfToken,
    {},
  );

export function isCoreAdminAuthenticationError(
  error: unknown,
): boolean {
  return (
    error instanceof CoreAdminApiError &&
    (
      error.status === 401 ||
      error.code === "authentication_required"
    )
  );
}

export function isCoreAdminCsrfError(
  error: unknown,
): boolean {
  return (
    error instanceof CoreAdminApiError &&
    error.code === "csrf_failed"
  );
}


