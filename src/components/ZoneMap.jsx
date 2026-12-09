'use client';
import { useEffect, useRef } from 'react';
import 'leaflet/dist/leaflet.css';

/**
 * Mapa Leaflet + OpenStreetMap (gratis, sin API key).
 * - zones: [{id,name,lat,lng}]  · selectedId / onSelect para elegir un punto
 * - pick / onPick(lat,lng): modo admin, clic en el mapa para fijar coordenadas
 */
export default function ZoneMap({ zones = [], selectedId, onSelect, pick, onPick, height = 320 }) {
  const el = useRef(null);
  const map = useRef(null);
  const lib = useRef(null);
  const layer = useRef(null);
  const cb = useRef({ onSelect, onPick });
  cb.current = { onSelect, onPick };

  const draw = () => {
    const L = lib.current;
    if (!L || !map.current) return;
    layer.current.clearLayers();
    const pts = [];
    zones.forEach((z) => {
      const m = L.marker([z.lat, z.lng], {
        icon: L.divIcon({ className: 'gj-pin' + (z.id === selectedId ? ' sel' : ''), html: '<span></span>', iconSize: [28, 28], iconAnchor: [14, 28] }),
        title: z.name,
      }).addTo(layer.current);
      m.on('click', () => cb.current.onSelect?.(z.id));
      pts.push([z.lat, z.lng]);
    });
    if (pick?.lat != null && pick?.lng != null) {
      L.marker([pick.lat, pick.lng], { icon: L.divIcon({ className: 'gj-pin sel', html: '<span></span>', iconSize: [28, 28], iconAnchor: [14, 28] }) }).addTo(layer.current);
      pts.push([pick.lat, pick.lng]);
    }
    const sel = zones.find((z) => z.id === selectedId);
    if (sel) map.current.setView([sel.lat, sel.lng], Math.max(map.current.getZoom(), 15));
    else if (pts.length > 1) map.current.fitBounds(pts, { padding: [40, 40], maxZoom: 16 });
    else if (pts.length === 1) map.current.setView(pts[0], 15);
  };

  useEffect(() => {
    let alive = true;
    (async () => {
      const L = (await import('leaflet')).default;
      if (!alive || map.current) return;
      lib.current = L;
      map.current = L.map(el.current, { scrollWheelZoom: false }).setView([18.9186, -99.2343], 13);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap', maxZoom: 19 }).addTo(map.current);
      layer.current = L.layerGroup().addTo(map.current);
      map.current.on('click', (e) => cb.current.onPick?.(+e.latlng.lat.toFixed(6), +e.latlng.lng.toFixed(6)));
      draw();
    })();
    return () => { alive = false; map.current?.remove(); map.current = null; };
    // eslint-disable-next-line
  }, []);

  useEffect(draw, [zones, selectedId, pick?.lat, pick?.lng]);

  return <div ref={el} style={{ height }} className="w-full border border-nude z-0" role="region" aria-label="Mapa de puntos de entrega" />;
}
