/** Service-only cart; no credentials, amounts or payment data are stored here. */
export interface ServiceCartEntry { item_id: string }
const KEY = "quikpro:service-cart:v1";
const LEGACY_KEY = "urban:service-cart:v1";
export const SERVICE_CART_EVENT = "quikpro:service-cart-changed";

export function readServiceCart(): ServiceCartEntry[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) || localStorage.getItem(LEGACY_KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry): entry is ServiceCartEntry =>
      typeof entry === "object" && entry !== null &&
      typeof entry.item_id === "string" && entry.item_id.length <= 80,
    ).filter((entry, index, all) => all.findIndex(other => other.item_id === entry.item_id) === index).slice(0, 20);
  } catch { return []; }
}
export function saveServiceCart(entries: ServiceCartEntry[]): void {
  localStorage.setItem(KEY, JSON.stringify(entries.slice(0, 20)));
  localStorage.removeItem(LEGACY_KEY);
  window.dispatchEvent(new Event(SERVICE_CART_EVENT));
}
export function toggleServiceCart(id: string): void {
  const current = readServiceCart();
  saveServiceCart(current.some(row => row.item_id === id)
    ? current.filter(row => row.item_id !== id)
    : current.length >= 20 ? current : [...current, { item_id: id }]);
}
