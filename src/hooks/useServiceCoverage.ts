import { useEffect, useState } from 'react';
import { readServiceLocation, SERVICE_LOCATION_EVENT } from '../services/serviceLocation';
import { serviceRequest } from '../services/serviceMarketplaceApi';

type CoverageResult = { key: string; ids: Set<string> | null; error: string };
export function useServiceCoverage() {
  const [location, setLocation] = useState(readServiceLocation);
  const [result, setResult] = useState<CoverageResult | null>(null);
  const [revision, setRevision] = useState(0);
  const coordinates = location ? `${location.latitude},${location.longitude}` : '';
  const key = coordinates ? `${coordinates}:${revision}` : '';
  useEffect(() => {
    const sync = () => {setLocation(readServiceLocation()); setRevision(v => v + 1);};
    window.addEventListener(SERVICE_LOCATION_EVENT, sync);
    return () => window.removeEventListener(SERVICE_LOCATION_EVENT, sync);
  }, []);
  useEffect(() => {
    if (!key) return;
    let active = true;
    const [latitude, longitude] = coordinates.split(',');
    let sequence = 0;
    const fetchCoverage = () => {
      const request = ++sequence;
      void serviceRequest<{available_item_ids: string[]}>(`/react/api/services/coverage?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}`)
        .then(data => { if (active && request === sequence) setResult({key, ids: new Set(data.available_item_ids), error: ''}); })
        .catch(() => { if (active && request === sequence) setResult({key, ids: null, error: 'Could not check local service availability. Retry or clear your location.'}); });
    };
    fetchCoverage();
    const timer = window.setInterval(fetchCoverage, 60_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [key, coordinates]);
  const current = key && result?.key === key ? result : null;
  return {location, ids: current?.ids ?? null, loading: Boolean(key && !current), error: current?.error || '',
    retry: () => {setResult(null); setRevision(v => v + 1);}};
}
