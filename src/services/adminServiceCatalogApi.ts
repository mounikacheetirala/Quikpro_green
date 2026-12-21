import { serviceRequest, type ServiceCategory, type ServiceMedia } from "./serviceMarketplaceApi";

const ADMIN_API = "/react/api/admin/services";

export interface AdminServiceCatalogResponse {
  success: boolean;
  categories: ServiceCategory[];
  csrf_token: string;
}

export const adminServiceApi = ADMIN_API;

export function loadAdminServiceCatalog(): Promise<AdminServiceCatalogResponse> {
  return serviceRequest<AdminServiceCatalogResponse>(`${ADMIN_API}/catalog`);
}

export function serviceMoney(paise: number | null | undefined): string {
  return typeof paise === "number" && Number.isFinite(paise)
    ? `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`
    : "Price not set";
}

export function feeToRupees(paise: number | null | undefined): string {
  return typeof paise === "number" ? (paise / 100).toFixed(2) : "";
}

export function pricingType(mode: string): string {
  if (mode === "consultation") return "Civil consultation";
  if (mode === "visit") return "Site visit / inspection";
  return "Fixed service amount";
}

export async function uploadAdminServiceImage(file: File, csrf: string): Promise<string> {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
    throw new Error("Upload a PNG, JPG or WEBP image.");
  }
  if (file.size < 1 || file.size > 3 * 1024 * 1024) {
    throw new Error("Image must be under 3 MB.");
  }
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the selected image."));
    reader.onload = () => resolve(String(reader.result).split(",", 2)[1] || "");
    reader.readAsDataURL(file);
  });
  const result = await serviceRequest<{ success: boolean; image_url: string }>(
    `${ADMIN_API}/images`, csrf, { image_base64: base64 }
  );
  return result.image_url;
}

/** Upload multipart directly to backend; never expose Azure credentials in React. */
export async function uploadAdminServiceMedia(file: File, csrf: string, destination: "category" | "service" = "service"): Promise<ServiceMedia> {
  if (file.size < 1 || file.size > 50 * 1024 * 1024) {
    throw new Error("Image/video must be non-empty and no larger than 50 MB.");
  }
  const form = new FormData();
  form.append("file", file, file.name);
  form.append("destination", destination);
  form.append("csrf_token", csrf);
  const base = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
  const response = await fetch(base + `${ADMIN_API}/media/upload`, {
    method: "POST", credentials: "include", headers: { "Accept": "application/json", "X-CSRF-Token": csrf }, body: form,
  });
  const payload = await response.json().catch(() => ({ success: false, message: "Backend returned a non-JSON response. Check the API proxy." }));
  if (!response.ok || !payload.success || !payload.media) {
    throw new Error(payload.message || `OneDrive media upload failed (HTTP ${response.status}).`);
  }
  return payload.media as ServiceMedia;
}
