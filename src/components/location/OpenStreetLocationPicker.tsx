import { useEffect, useMemo, useRef, useState } from "react";
import "../../styles/openstreet-location.css";

type Point = { latitude: number; longitude: number };
type Props = { latitude?: number | string | null; longitude?: number | string | null; onSelect: (location: Point) => void; };
const TILE = 256;
const MERCATOR_MAX = 85.05112878;
const clampLat = (lat: number) => Math.min(MERCATOR_MAX, Math.max(-MERCATOR_MAX, lat));
const wrapLng = (lng: number) => ((lng + 540) % 360) - 180;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
function worldPoint(point: Point, zoom: number) {
  const dimension = TILE * (2 ** zoom);
  const latitude = clampLat(point.latitude) * Math.PI / 180;
  return { x: ((wrapLng(point.longitude) + 180) / 360) * dimension,
    y: (1 - Math.log(Math.tan(latitude) + 1 / Math.cos(latitude)) / Math.PI) * dimension / 2 };
}
function coordinate(point: { x: number; y: number }, zoom: number): Point {
  const dimension = TILE * (2 ** zoom);
  const y = clamp(point.y, 0, dimension);
  return { longitude: wrapLng(point.x / dimension * 360 - 180),
    latitude: clampLat(Math.atan(Math.sinh(Math.PI * (1 - 2 * y / dimension))) * 180 / Math.PI) };
}
function valid(lat: unknown, lon: unknown) {
  return lat !== null && lat !== undefined && lon !== null && lon !== undefined &&
    String(lat).trim() !== "" && String(lon).trim() !== "" &&
    Number.isFinite(Number(lat)) && Number.isFinite(Number(lon)) &&
    Math.abs(Number(lat)) <= 90 && Math.abs(Number(lon)) <= 180;
}

/** Click the OpenStreetMap tile map to select coordinates. No API key is needed.
 * This chooses a location; it does not verify that the provider operates there.
 */
export function OpenStreetLocationPicker({ latitude, longitude, onSelect }: Props) {
  const surface = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 720, height: 300 });
  const [zoom, setZoom] = useState(13);
  const [center, setCenter] = useState<Point>(() => valid(latitude, longitude)
    ? { latitude: Number(latitude), longitude: Number(longitude) } : { latitude: 17.385044, longitude: 78.486671 });
  const drag = useRef<{ x: number; y: number; center: Point; moved: boolean } | null>(null);
  useEffect(() => {
    const node = surface.current;
    if (!node) return;
    const measure = () => setSize({ width: Math.max(260, node.clientWidth), height: node.clientHeight || 300 });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (valid(latitude, longitude)) setCenter({ latitude: Number(latitude), longitude: Number(longitude) });
  }, [latitude, longitude]);
  const focus = worldPoint(center, zoom);
  const tiles = useMemo(() => {
    const offsets = [];
    const baseX = Math.floor(focus.x / TILE);
    const baseY = Math.floor(focus.y / TILE);
    const span = 2 ** zoom;
    const horizontal = Math.ceil(size.width / TILE / 2) + 2;
    const vertical = Math.ceil(size.height / TILE / 2) + 2;
    for (let dx = -horizontal; dx <= horizontal; dx++) {
      for (let dy = -vertical; dy <= vertical; dy++) {
        const x = baseX + dx, y = baseY + dy;
        if (y < 0 || y >= span) continue;
        offsets.push({ key: `${zoom}/${x}/${y}`, left: x * TILE - focus.x + size.width / 2,
          top: y * TILE - focus.y + size.height / 2,
          url: `https://tile.openstreetmap.org/${zoom}/${((x % span) + span) % span}/${y}.png` });
      }
    }
    return offsets;
  }, [focus.x, focus.y, zoom, size.width, size.height]);
  function selectedPoint(clientX: number, clientY: number) {
    if (!surface.current) return;
    const rect = surface.current.getBoundingClientRect();
    const point = coordinate({ x: focus.x + (clientX - rect.left) - rect.width / 2,
      y: focus.y + (clientY - rect.top) - rect.height / 2 }, zoom);
    onSelect({ latitude: Number(point.latitude.toFixed(7)), longitude: Number(point.longitude.toFixed(7)) });
    setCenter(point);
  }
  const chosen = valid(latitude, longitude) ? { latitude: Number(latitude), longitude: Number(longitude) } : null;
  const marker = chosen ? worldPoint(chosen, zoom) : null;
  return <div className="osm-picker">
    <div className="osm-picker-head"><strong>Select a location on OpenStreetMap</strong><span>Click the map to place the marker; drag to pan</span></div>
    <div ref={surface} className="osm-picker-map" role="application" aria-label="Interactive OpenStreetMap location selector"
      onPointerDown={event => { drag.current = { x: event.clientX, y: event.clientY, center, moved: false }; event.currentTarget.setPointerCapture(event.pointerId); }}
      onPointerMove={event => { const previous = drag.current; if (!previous) return;
        const dx = event.clientX - previous.x, dy = event.clientY - previous.y;
        if (Math.hypot(dx, dy) > 5) previous.moved = true;
        if (previous.moved) {
          const origin = worldPoint(previous.center, zoom);
          setCenter(coordinate({ x: origin.x - dx, y: origin.y - dy }, zoom));
        }
      }}
      onPointerUp={event => { const wasDrag = drag.current?.moved; drag.current = null; if (!wasDrag) selectedPoint(event.clientX, event.clientY); }}
      onPointerCancel={() => { drag.current = null; }}>
      {tiles.map(tile => <img key={tile.key} src={tile.url} alt="" draggable={false} loading="lazy"
        style={{ left: tile.left, top: tile.top }} />)}
      {marker && <div className="osm-picker-pin" aria-label="Selected location" style={{ left: marker.x - focus.x + size.width / 2, top: marker.y - focus.y + size.height / 2 }}>●</div>}
      <div className="osm-picker-controls">
        <button type="button" aria-label="Zoom in" onPointerDown={e => e.stopPropagation()} onPointerUp={e => e.stopPropagation()} onClick={() => setZoom(z => Math.min(18, z + 1))}>+</button>
        <button type="button" aria-label="Zoom out" onPointerDown={e => e.stopPropagation()} onPointerUp={e => e.stopPropagation()} onClick={() => setZoom(z => Math.max(2, z - 1))}>−</button>
      </div>
      <a className="osm-picker-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" onPointerDown={e => e.stopPropagation()} onPointerUp={e => e.stopPropagation()}>© OpenStreetMap contributors</a>
    </div>
    <small>Location selection is approximate. Verify the full street address. Mapping uses straight-line coordinates for coverage calculations, not driving distance.</small>
  </div>;
}
