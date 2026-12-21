export interface ServiceLocation {
  latitude: number;
  longitude: number;
  label: string;
  addressId?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}
export const SERVICE_LOCATION_EVENT = 'quikpro:service-location-changed';
const KEY = 'quikpro.service-location.v1';
export function readServiceLocation(): ServiceLocation | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    return value && Number.isFinite(value.latitude) && Number.isFinite(value.longitude) && Math.abs(value.latitude) <= 90 && Math.abs(value.longitude) <= 180 ? value : null;
  } catch { return null; }
}
export function saveServiceLocation(value: ServiceLocation | null) {
  try { if (value) sessionStorage.setItem(KEY, JSON.stringify(value)); else sessionStorage.removeItem(KEY); } catch { /* browser storage unavailable */ }
  window.dispatchEvent(new Event(SERVICE_LOCATION_EVENT));
}
