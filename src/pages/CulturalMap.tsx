import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { MapContainer, Marker, Tooltip, ZoomControl } from 'react-leaflet';
import { Map as MapIcon, MapPin, MapPinPlus, SearchX } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { db } from '@/lib/db';
import { Tabs } from '@/components/common/Glide';
import SearchBox from '@/components/common/SearchBox';
import { Camera, CATS, pin, Place, PROVINCES, RWANDA, still, Tiles } from '@/components/map/parts';
import PlaceDetails from '@/components/map/PlaceDetails';
import SuggestPlace from '@/components/map/SuggestPlace';
import { EmptyState, ErrorState, PageHeader, Repeat, RowSkeleton } from '@/components/common/Page';

/** Small letters without accents or apostrophes, so "inyambo" finds "Inyambo" and "kings" finds "King's". */
const plain = (s?: string | null) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, '');

const CulturalMap: React.FC = () => {
  const { t } = useLanguage(); const [params, setParams] = useSearchParams(); const id = params.get('place'), q = params.get('q') || '', prov = params.get('province') || '', cat = params.get('category') || '';
  const [add, setAdd] = useState(false); const list = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null);
  const { data = [], isLoading, error, refetch } = useQuery<Place[]>({ queryKey: ['places'], staleTime: 300_000, queryFn: async () => { const { data, error } = await db.from<Place>('public_cultural_places').select().order('name').limit(1000); if (error) throw new Error(error.message); return data || []; } });
  // The search, filters and chosen place live in the address, so they can be shared and survive a refresh.
  const set = (v: Record<string, string>) => setParams(o => { const n = new URLSearchParams(o); for (const [k, x] of Object.entries(v)) if (x) n.set(k, x); else n.delete(k); return n; }, { replace: true });
  const one = data.find(p => p.id === id);
  const open = (x: string) => { set({ place: x }); if (window.innerWidth < 1024) box.current?.scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block: 'start' }); };
  const shown = useMemo(() => {
    const words = plain(q).split(/\s+/).filter(Boolean);
    return data.filter(p => {
      if ((prov && p.province !== prov) || (cat && p.category !== cat)) return false;
      const all = plain([p.name, p.kinyarwanda_name, ...(p.alternative_names || []), p.district, p.sector, p.cell, p.province, t(CATS[p.category] || CATS.other), p.description].join(' '));
      return words.every(w => all.includes(w));
    });
  }, [data, q, prov, cat, t]);
  const pins = one && !shown.includes(one) ? [...shown, one] : shown;
  useEffect(() => { if (list.current) list.current.scrollTop = 0; }, [id]);
  const cats = Object.keys(CATS).filter(c => data.some(p => p.category === c)); const any = !!(q || prov || cat);
  const flat = '!border-0 !bg-transparent !shadow-none';
  return (
    <div className="animate-fade-in">
      <PageHeader icon={<MapIcon size={24} />} title={t('nav.map')} text="Museums, palaces and places with a story, each with its source." actions={<button className="btn-gold" onClick={() => setAdd(true)}><MapPinPlus size={17} /> Suggest a place</button>} />
      <div className="mb-4 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row"><SearchBox value={q} onChange={v => set({ q: v, place: '' })} label={t('map.searchPlaceholder')} className="flex-1" />{cats.length > 1 && <select aria-label={t('map.category')} value={cat} onChange={e => set({ category: e.target.value, place: '' })} className="field cursor-pointer sm:!w-56"><option value="">{t('map.allCategories')}</option>{cats.map(c => <option key={c} value={c}>{t(CATS[c])}</option>)}</select>}</div>
        <Tabs label={t('map.province')} value={prov} onChange={v => set({ province: v, place: '' })} size="sm" items={[{ key: '', label: 'All Rwanda' }, ...PROVINCES.map(p => ({ key: p, label: p }))]} />
      </div>
      {error && !data.length ? <ErrorState title={t('map.errorTitle')} error={error} onRetry={refetch} /> : (
        <div ref={box} className="umurage-card grid scroll-mt-20 overflow-hidden lg:h-[640px] lg:max-h-[calc(100dvh-13rem)] lg:min-h-[460px] lg:grid-cols-[1fr_360px]">
          <div className="relative h-[46vh] min-h-[300px] lg:h-full lg:min-h-0">
            <MapContainer bounds={RWANDA} zoomControl={false} scrollWheelZoom className="isolate h-full w-full" minZoom={7} maxBounds={[[-4, 27.5], [0, 32]]}>
              <ZoomControl position="topright" /><Tiles /><Camera places={shown} one={one} all={!any} />
              {pins.map(p => <Marker key={`${p.id}${p.id === id}`} position={[p.latitude, p.longitude]} icon={pin(p.id === id)} title={p.name} alt={p.name} zIndexOffset={p.id === id ? 1000 : 0} eventHandlers={{ click: () => open(p.id) }}><Tooltip direction="top">{p.name}</Tooltip></Marker>)}
            </MapContainer>
          </div>
          <div ref={list} className="border-t border-umurage-border lg:min-h-0 lg:overflow-y-auto lg:border-l lg:border-t-0">
            {one ? <PlaceDetails key={one.id} p={one} onBack={() => set({ place: '' })} /> : isLoading ? <Repeat n={6}><RowSkeleton /></Repeat>
              : !data.length ? <EmptyState icon={<MapPin size={24} />} title={t('map.emptyTitle')} text={t('map.emptySubtitle')} className={flat} />
                : !shown.length ? <EmptyState icon={<SearchX size={24} />} title={t('map.noSearchMatches')} className={flat} action={<button className="btn-outline-gold" onClick={() => set({ q: '', province: '', category: '' })}>Show every place</button>} /> : <>
                  <p className="px-4 pb-1 pt-4 text-xs text-umurage-subtle" aria-live="polite">{shown.length} {t(shown.length === 1 ? 'map.verifiedLocation' : 'map.verifiedLocations')}{id && '. The place in this link is no longer on the map.'}</p>
                  <div className="p-2">{shown.map(p => <button key={p.id} onClick={() => open(p.id)} className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition-colors hover:bg-umurage-raised"><span className="flex h-11 w-11 flex-shrink-0 items-center justify-center overflow-hidden rounded-xl bg-umurage-gold/15 text-umurage-gold">{p.image_url ? <img src={p.image_url} alt="" loading="lazy" className="h-full w-full object-cover" /> : <MapPin size={18} />}</span><span className="min-w-0"><span className="block truncate text-sm font-semibold">{p.name}</span><span className="block truncate text-xs text-umurage-subtle">{[t(CATS[p.category] || CATS.other), p.district].filter(Boolean).join(' · ')}</span></span></button>)}</div></>}
          </div>
        </div>)}
      {add && <SuggestPlace onClose={() => setAdd(false)} />}
    </div>
  );
};
export default CulturalMap;
