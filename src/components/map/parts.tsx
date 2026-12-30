import React, { useEffect } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { TileLayer, useMap } from 'react-leaflet';
import { useLook } from '@/lib/theme';

export interface Place { id: string; name: string; kinyarwanda_name: string | null; alternative_names: string[] | null; category: string; description: string | null; historical_context: string | null; latitude: number; longitude: number; province: string | null; district: string | null; sector: string | null; cell: string | null; image_url: string | null }
export const PROVINCES = ['Kigali', 'Northern', 'Southern', 'Eastern', 'Western'];
export const CATS: Record<string, string> = { museum: 'map.catMuseum', heritage_site: 'map.catHeritageSite', historical_site: 'map.catHistoricalSite', cultural_institution: 'map.catCulturalInstitution', cultural_landscape: 'map.catCulturalLandscape', other: 'map.catOther' };
export const RWANDA: L.LatLngBoundsExpression = [[-2.85, 28.85], [-1.04, 30.9]];
export const still = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** The pins are drawn here, so no other site is needed for them. */
export const pin = (on: boolean) => L.divIcon({
  className: '', iconSize: [on ? 40 : 30, on ? 50 : 38], iconAnchor: [on ? 20 : 15, on ? 48 : 36], tooltipAnchor: [0, on ? -46 : -34],
  html: `<svg viewBox="0 0 32 40" width="100%" height="100%" aria-hidden="true" style="filter:drop-shadow(0 3px 4px rgb(0 0 0/.4))"><path d="M16 1C7.7 1 1 7.6 1 15.8 1 27 16 39 16 39s15-12 15-23.2C31 7.6 24.3 1 16 1z" fill="${on ? '#8a2f1d' : '#cd981a'}" stroke="#fff8ea" stroke-width="2"/><path d="M16 8l7 7.5-7 7.5-7-7.5z" fill="#fff8ea"/></svg>`,
});
export const Tiles: React.FC = () => { const night = useLook().shown === 'dark'; return <TileLayer key={String(night)} className={night ? 'map-night' : ''} attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19} />; };

/** Moves the map to the chosen place, or to everything that matches. */
export const Camera: React.FC<{ places: Place[]; one?: Place; all: boolean }> = ({ places, one, all }) => {
  const map = useMap(); const key = one ? one.id : places.map(p => p.id).join();
  useEffect(() => {
    const o = still() ? { animate: false } : { duration: 0.9 };
    if (one) map.flyTo([one.latitude, one.longitude], Math.max(map.getZoom(), 12), o);
    else if (all || !places.length) map.flyToBounds(RWANDA, o);
    else map.flyToBounds(L.latLngBounds(places.map(p => [p.latitude, p.longitude] as [number, number])), { ...o, padding: [50, 50], maxZoom: 13 });
  }, [key]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (typeof ResizeObserver === 'undefined') return; const ro = new ResizeObserver(() => map.invalidateSize()); ro.observe(map.getContainer()); return () => ro.disconnect(); }, [map]);
  return null;
};
