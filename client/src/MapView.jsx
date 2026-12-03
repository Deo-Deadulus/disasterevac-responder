import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './map.css';

const icon = (kind, text) => L.divIcon({ className: '', html: `<div class="mk mk--${kind}">${text}</div>`, iconSize: [28, 28], iconAnchor: [14, 14] });
const token = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Road route from the public OSRM demo server. Falls back to a straight line if it is unreachable. */
function useRoute(t, a) {
  const [route, setRoute] = useState(null);
  useEffect(() => {
    const ctl = new AbortController();
    fetch(`https://router.project-osrm.org/route/v1/driving/${t[1]},${t[0]};${a[1]},${a[0]}?overview=full&geometries=geojson`, { signal: ctl.signal })
      .then(r => r.json())
      .then(d => setRoute(d.routes?.[0]?.geometry.coordinates.map(([lng, lat]) => [lat, lng]) || null))
      .catch(() => setRoute(null));
    return () => ctl.abort();
  }, [t[0], t[1], a[0], a[1]]);
  return route;
}

/** Keeps both markers in view when positions change and when the map's box changes size (sheets, rotation, frame). */
function Fit({ t, a }) {
  const map = useMap();
  useEffect(() => {
    const fit = () => { map.invalidateSize(); map.fitBounds([t, a], { padding: [36, 36], animate: false }); };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(map.getContainer());
    return () => ro.disconnect();
  }, [map, t[0], t[1], a[0], a[1]]);
  return null;
}

/** OpenStreetMap tiles, team marker, alert marker, dashed route. The map is kept in its own stacking layer (see map.css)
 *  so it never paints over sheets, toasts or the sticky header. One-finger drags scroll the page on phones. */
export default function MapView({ team, alert }) {
  const t = [team.lat, team.lng], a = [alert.lat, alert.lng], route = useRoute(t, a);
  return (
    <MapContainer className="minimap" center={t} zoom={15} zoomControl={false} scrollWheelZoom={false}
      dragging={!L.Browser.mobile} tap={false} attributionControl>
      <Fit t={t} a={a} />
      <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <Polyline positions={route || [t, a]} pathOptions={{ color: token('--color-primary'), weight: 5, dashArray: '12 8', lineCap: 'round' }} />
      <Marker position={t} icon={icon('you', '')} interactive={false} />
      <Marker position={a} icon={icon('alert', '!')} interactive={false} />
    </MapContainer>
  );
}
