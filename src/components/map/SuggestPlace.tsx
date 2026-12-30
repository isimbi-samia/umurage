import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import type L from 'leaflet';
import { MapContainer, Marker, useMapEvents } from 'react-leaflet';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useLanguage } from '@/contexts/LanguageContext';
import { api } from '@/lib/api';
import { DISTRICTS } from '@/lib/lists';
import { Area, Choice, Field } from '@/components/common/Field';
import { Modal } from '@/components/common/Page';
import { CATS, pin, PROVINCES, RWANDA, Tiles } from './parts';

type At = [number, number];
const Spot: React.FC<{ at: At | null; onPick: (p: At) => void }> = ({ at, onPick }) => {
  const put = (p: { lat: number; lng: number }) => onPick([+p.lat.toFixed(6), +p.lng.toFixed(6)]);
  useMapEvents({ click: e => put(e.latlng) });
  return at ? <Marker position={at} icon={pin(true)} draggable eventHandlers={{ dragend: e => put((e.target as L.Marker).getLatLng()) }} /> : null;
};

const SuggestPlace: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { t } = useLanguage(); const [at, setAt] = useState<At | null>(null);
  const [f, setF] = useState({ name: '', kinyarwanda_name: '', category: 'heritage_site', province: 'Kigali', district: 'Gasabo', description: '', source_title: '', source_url: '' }); const set = (k: keyof typeof f) => (v: string) => setF(o => ({ ...o, [k]: v }));
  const send = useMutation({ mutationFn: async () => { if (!at) throw new Error('Tap the map to mark the spot.'); return api('places.php', { ...f, latitude: at[0], longitude: at[1] }); }, onSuccess: () => { toast.success('Murakoze! It will show on the map once it has been checked.'); onClose(); } });
  return (
    <Modal wide onClose={onClose} title="Suggest a place" text="It shows on the map after an administrator has checked it and its source." busy={send.isPending} footer={<><button className="btn-quiet" onClick={onClose}>Cancel</button><button className="btn-gold" form="place" disabled={send.isPending}>{send.isPending && <Loader2 size={16} className="animate-spin" />} Send</button></>}>
      <form id="place" className="space-y-5" onSubmit={e => { e.preventDefault(); send.mutate(); }}>
        <div><span className="field-label">Tap the map to mark the spot, then drag the pin</span><div className="h-64 overflow-hidden rounded-2xl border border-umurage-border"><MapContainer bounds={RWANDA} className="isolate h-full w-full" maxBounds={[[-3.4, 28.3], [-0.5, 31.5]]} minZoom={7}><Tiles /><Spot at={at} onPick={setAt} /></MapContainer></div></div>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Name" value={f.name} onChange={set('name')} required maxLength={200} /><Field label="Name in Kinyarwanda (optional)" value={f.kinyarwanda_name} onChange={set('kinyarwanda_name')} maxLength={200} /></div>
        <div className="grid gap-4 sm:grid-cols-3"><Choice label={t('map.category')} value={f.category} onChange={set('category')} options={Object.entries(CATS).map(([value, k]) => ({ value, label: t(k) }))} /><Choice label={t('map.province')} value={f.province} onChange={set('province')} options={PROVINCES} /><Choice label={t('map.district')} value={f.district} onChange={set('district')} options={DISTRICTS} /></div>
        <Area label="Why this place matters" value={f.description} onChange={set('description')} maxLength={5000} required />
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Where you know this from" value={f.source_title} onChange={set('source_title')} required maxLength={255} placeholder="A book, a museum, an elder's name" /><Field label="Link to it (optional)" type="url" value={f.source_url} onChange={set('source_url')} placeholder="https://" /></div>
        {send.error && <p role="alert" className="text-sm text-red-400">{(send.error as Error).message}</p>}
      </form>
    </Modal>
  );
};
export default SuggestPlace;
