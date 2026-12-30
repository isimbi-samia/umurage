/* Umurage Hub: the map of Rwanda, with Leaflet (assets/vendor/leaflet) and pictures from OpenStreetMap. */
const RwandaMap = (() => {
  const RWANDA = [[-2.85, 28.85], [-1.04, 30.9]];
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** The pins are drawn here, so no other site is needed for them. */
  const pin = on => L.divIcon({ className: '', iconSize: [on ? 40 : 30, on ? 50 : 38], iconAnchor: [on ? 20 : 15, on ? 48 : 36], tooltipAnchor: [0, on ? -46 : -34],
    html: `<svg viewBox="0 0 32 40" width="100%" height="100%" aria-hidden="true" class="pin"><path d="M16 1C7.7 1 1 7.6 1 15.8 1 27 16 39 16 39s15-12 15-23.2C31 7.6 24.3 1 16 1z" fill="${on ? '#8a2f1d' : '#cd981a'}" stroke="#fff8ea" stroke-width="2"/><path d="M16 8l7 7.5-7 7.5-7-7.5z" fill="#fff8ea"/></svg>` });
  function make(el, options = {}) {
    const map = L.map(el, { zoomControl: false, minZoom: 7, maxBounds: [[-4, 27.5], [0, 32]], ...options });
    L.control.zoom({ position: 'topright' }).addTo(map);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
    map.fitBounds(RWANDA);
    if (window.ResizeObserver) new ResizeObserver(() => map.invalidateSize()).observe(el);
    return map;
  }
  return { RWANDA, pin, make, still };
})();
