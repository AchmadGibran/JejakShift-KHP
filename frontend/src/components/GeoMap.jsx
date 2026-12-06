import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Penanda dibuat dengan divIcon (CSS di index.css) agar tidak bergantung pada berkas gambar bawaan Leaflet.
const pin = L.divIcon({
  className: 'geo-pin',
  html: '<span></span>',
  iconSize: [28, 28],
  iconAnchor: [14, 28],
});
const ok = (n) => typeof n === 'number' && Number.isFinite(n);

/**
 * Peta area kedai: seret penanda atau klik peta untuk memindahkan titik; lingkaran mengikuti `radius` (meter).
 * Zoom dengan tombol +/−, roda mouse, atau cubit di ponsel. Ubin peta dari OpenStreetMap.
 */
export default function GeoMap({ lat, lng, radius, onMove, className = '' }) {
  const el = useRef(null);
  const layers = useRef(null);
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  useEffect(() => {
    const start = ok(lat) && ok(lng) ? [lat, lng] : [0.1337, 117.4753];
    const map = L.map(el.current, { center: start, zoom: 17 });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    const circle = L.circle(start, {
      radius: ok(radius) ? radius : 150,
      color: '#111',
      weight: 2,
      fillColor: '#111',
      fillOpacity: 0.14,
    }).addTo(map);
    const marker = L.marker(start, {
      draggable: true,
      icon: pin,
      keyboard: true,
      title: 'Titik kedai (seret untuk memindahkan)',
    }).addTo(map);
    const emit = (ll) => onMoveRef.current({ lat: +ll.lat.toFixed(6), lng: +ll.lng.toFixed(6) });
    marker.on('drag', (e) => circle.setLatLng(e.target.getLatLng()));
    marker.on('dragend', (e) => emit(e.target.getLatLng()));
    map.on('click', (e) => {
      marker.setLatLng(e.latlng);
      circle.setLatLng(e.latlng);
      emit(e.latlng);
    });
    map.fitBounds(circle.getBounds(), { padding: [24, 24] });
    layers.current = { map, marker, circle };
    return () => {
      map.remove();
      layers.current = null;
    };
    // Peta dibuat sekali; perubahan props disinkronkan oleh efek di bawah.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const l = layers.current;
    if (!l || !ok(lat) || !ok(lng)) return;
    l.marker.setLatLng([lat, lng]);
    l.circle.setLatLng([lat, lng]);
    if (!l.map.getBounds().contains([lat, lng])) l.map.panTo([lat, lng]);
  }, [lat, lng]);

  useEffect(() => {
    const l = layers.current;
    if (!l || !ok(radius) || radius <= 0) return;
    l.circle.setRadius(radius);
    l.map.fitBounds(l.circle.getBounds(), { padding: [24, 24] }); // memperbesar/memperkecil radius ikut menyesuaikan zoom
  }, [radius]);

  return (
    <div
      ref={el}
      role="application"
      aria-label="Peta area kedai"
      className={`z-0 h-72 w-full overflow-hidden rounded-2xl border border-line sm:h-96 ${className}`}
    />
  );
}
