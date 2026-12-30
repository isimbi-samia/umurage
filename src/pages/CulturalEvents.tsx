import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, CalendarPlus, Check, ChevronLeft, ChevronRight, Clock, List, Loader2, MapPin, Plus, SearchX, Share2, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { CulturalEvent } from '@/hooks/useFollow';
import { PostAuthor, withAuthors } from '@/hooks/usePosts';
import { db } from '@/lib/db';
import { uploadFile } from '@/lib/uploadMedia';
import { clock, dayLabel, nameOf, plural, share } from '@/lib/format';
import { Avatar } from '@/components/common/Avatar';
import { Area, Choice, Field } from '@/components/common/Field';
import { Tabs } from '@/components/common/Glide';
import FilePick from '@/components/common/FilePick';
import { CardSkeleton, Confirm, EmptyState, ErrorState, Modal, PageHeader, Picture, Repeat } from '@/components/common/Page';
import { cn } from '@/lib/utils';

type Event = CulturalEvent & { author: PostAuthor }; type Going = Record<string, 'attending' | 'interested'>;
const TYPES = ['Cultural', 'Ceremony', 'Music', 'Dance', 'Exhibition', 'Festival', 'Workshop', 'Talk']; const pad = (n: number) => String(n).padStart(2, '0'); const dayOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const isPast = (e: CulturalEvent) => new Date(e.end_date || new Date(e.start_date).getTime() + 3 * 3600e3).getTime() < Date.now();
const when = (e: CulturalEvent) => `${dayLabel(e.start_date)}, ${clock(e.start_date)}`;

function useEvents() { return useQuery<Event[]>({ queryKey: ['events', 'all'], staleTime: 60_000, queryFn: async () => { const { data, error } = await db.from<CulturalEvent>('cultural_events').select().order('start_date', { ascending: false }).limit(300); if (error) throw new Error(error.message); return withAuthors(data, 'creator_id'); } }); }
function useGoing() { const { user } = useAuth(); return useQuery<Going>({ queryKey: ['my-events', user!.id], staleTime: 60_000, queryFn: async () => { const { data, error } = await db.from('event_registrations').select('event_id,status').eq('user_id', user!.id); if (error) throw new Error(error.message); return Object.fromEntries((data || []).map((r: any) => [r.event_id, r.status === 'interested' ? 'interested' : 'attending'])); } }); }
function useAnswer() {
  const qc = useQueryClient(); const { user } = useAuth(); const KEY = ['my-events', user!.id];
  const bump = (id: string, from?: string, to?: string) => qc.setQueryData<Event[]>(['events', 'all'], l => l?.map(e => (e.id === id ? { ...e, attendees_count: Math.max(0, e.attendees_count + Number(to === 'attending') - Number(from === 'attending')) } : e)));
  return useMutation({
    mutationFn: async ({ id, to, from }: { id: string; to?: 'attending' | 'interested'; from?: string }) => { const r = !to ? await db.from('event_registrations').delete().eq('event_id', id).eq('user_id', user!.id) : from ? await db.from('event_registrations').update({ status: to }).eq('event_id', id).eq('user_id', user!.id) : await db.from('event_registrations').insert({ event_id: id, status: to }); if (r.error) throw new Error(r.error.message); },
    onMutate: ({ id, to, from }) => { qc.setQueryData<Going>(KEY, g => { const n = { ...g }; if (to) n[id] = to; else delete n[id]; return n; }); bump(id, from, to); },
    onError: (e: Error, { id, to, from }) => { qc.setQueryData<Going>(KEY, g => { const n = { ...g }; if (from) n[id] = from as 'attending'; else delete n[id]; return n; }); bump(id, to, from); toast.error(e.message); },
    onSettled: () => qc.invalidateQueries({ queryKey: ['events'] }),
  });
}
/** A file any calendar app can open. */
const toCalendar = (e: Event) => {
  const z = (d: string | number) => new Date(d).toISOString().replace(/[-:]|\.\d{3}/g, ''), x = (s?: string | null) => (s || '').replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Umurage Hub//EN', 'BEGIN:VEVENT', `UID:${e.id}@umurage-hub`, `DTSTAMP:${z(e.created_at)}`, `DTSTART:${z(e.start_date)}`, `DTEND:${z(e.end_date || new Date(e.start_date).getTime() + 2 * 3600e3)}`, `SUMMARY:${x(e.title)}`, `LOCATION:${x(e.location)}`, `DESCRIPTION:${x(e.description)}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const u = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })), a = document.createElement('a'); a.href = u; a.download = `${e.title.replace(/[^\w -]+/g, '').trim() || 'event'}.ics`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000);
};

const AddEvent: React.FC<{ onClose: () => void; day?: string; onDone: (id: string) => void }> = ({ onClose, day, onDone }) => {
  const qc = useQueryClient(); const [f, setF] = useState({ title: '', description: '', day: day || dayOf(new Date(Date.now() + 864e5)), from: '10:00', to: '', location: '', event_type: 'Cultural' }), [pic, setPic] = useState<File | null>(null); const set = (k: keyof typeof f) => (v: string) => setF(o => ({ ...o, [k]: v }));
  const add = useMutation({ mutationFn: async () => { const start = new Date(`${f.day}T${f.from}`), end = f.to ? new Date(`${f.day}T${f.to}`) : null; if (isNaN(+start)) throw new Error('Choose the day and time.'); if (end && end <= start) end.setDate(end.getDate() + 1); const image_url = pic ? await uploadFile(pic) : null; const { data, error } = await db.from<CulturalEvent>('cultural_events').insert({ title: f.title.trim(), description: f.description.trim() || null, start_date: start.toISOString(), end_date: end?.toISOString() || null, location: f.location.trim() || null, event_type: f.event_type, image_url }).select().single(); if (error) throw new Error(error.message); return data.id; }, onSuccess: id => { qc.invalidateQueries({ queryKey: ['events'] }); toast.success('Your event is up.'); onDone(id); } });
  return <Modal onClose={onClose} title="Add an event" busy={add.isPending} footer={<><button className="btn-quiet" onClick={onClose}>Cancel</button><button className="btn-gold" form="event" disabled={add.isPending || !f.title.trim()}>{add.isPending && <Loader2 size={16} className="animate-spin" />} Add event</button></>}><form id="event" className="space-y-5" onSubmit={e => { e.preventDefault(); add.mutate(); }}><Field label="Name" value={f.title} onChange={set('title')} required maxLength={200} placeholder="Umuganura celebration" /><div className="grid grid-cols-2 gap-4 sm:grid-cols-[1.4fr_1fr_1fr]"><Field label="Day" type="date" value={f.day} onChange={set('day')} required className="col-span-2 sm:col-span-1" /><Field label="Starts" type="time" value={f.from} onChange={set('from')} required /><Field label="Ends" type="time" value={f.to} onChange={set('to')} /></div><div className="grid gap-4 sm:grid-cols-2"><Field label="Where" value={f.location} onChange={set('location')} maxLength={200} placeholder="Nyanza, King's Palace" /><Choice label="Kind" value={f.event_type} onChange={set('event_type')} options={TYPES} /></div><Area label="About it" value={f.description} onChange={set('description')} maxLength={5000} /><div><span className="field-label">Picture (optional)</span><FilePick file={pic} onPick={x => { if (x && !x.type.startsWith('image/')) toast.error('Choose a picture.'); else setPic(x); }} accept="image/*" label="Choose a picture" /></div>{add.error && <p role="alert" className="text-sm text-red-400">{(add.error as Error).message}</p>}</form></Modal>;
};

const DateTile: React.FC<{ date: string; className?: string }> = ({ date, className }) => { const d = new Date(date); return <span className={cn('flex h-14 w-14 flex-shrink-0 flex-col items-center justify-center rounded-2xl bg-umurage-gold/15 leading-none text-umurage-gold', className)}><span className="text-xs font-semibold uppercase">{d.toLocaleDateString(undefined, { month: 'short' })}</span><span className="mt-1 text-xl font-bold">{d.getDate()}</span></span>; };

const EventView: React.FC<{ e: Event; going?: 'attending' | 'interested'; onClose: () => void }> = ({ e, going, onClose }) => {
  const { user } = useAuth(); const answer = useAnswer(); const qc = useQueryClient(); const [ask, setAsk] = useState(false); const past = isPast(e), mine = e.creator_id === user!.id;
  const del = useMutation({ mutationFn: async () => { const { error } = await db.from('cultural_events').delete().eq('id', e.id); if (error) throw new Error(error.message); }, onSuccess: () => { qc.invalidateQueries({ queryKey: ['events'] }); toast.success('Event deleted.'); onClose(); }, onError: (x: Error) => toast.error(x.message) });
  const guests = useQuery<{ user_id: string; status: string; author: PostAuthor }[]>({ queryKey: ['guests', e.id], enabled: mine, queryFn: async () => { const { data, error } = await db.from<any>('event_registrations').select('user_id,status').eq('event_id', e.id); if (error) throw new Error(error.message); return withAuthors(data) as any; } });
  const pick = (to: 'attending' | 'interested') => answer.mutate({ id: e.id, from: going, to: going === to ? undefined : to });
  return (
    <Modal onClose={onClose} title={e.title} footer={!past && !mine ? <><button className={going === 'interested' ? 'btn-gold' : 'btn-outline-gold'} aria-pressed={going === 'interested'} onClick={() => pick('interested')}>{going === 'interested' && <Check size={16} />} Interested</button><button className={going === 'attending' ? 'btn-gold' : 'btn-outline-gold'} aria-pressed={going === 'attending'} onClick={() => pick('attending')}>{going === 'attending' && <Check size={16} />} I'm coming</button></> : undefined}>
      {e.image_url && <Picture src={e.image_url} alt="" hideIfBroken className="mb-4 aspect-video rounded-2xl" />}
      <ul className="space-y-2.5 text-sm"><li className="flex items-center gap-3"><Clock size={17} className="text-umurage-gold" /> {when(e)}{e.end_date && ` to ${clock(e.end_date)}`}{past && <span className="text-umurage-subtle">(past)</span>}</li>{e.location && <li className="flex items-center gap-3"><MapPin size={17} className="flex-shrink-0 text-umurage-gold" /> <a className="hover:underline" target="_blank" rel="noopener noreferrer" href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(e.location + ', Rwanda')}`}>{e.location}</a></li>}<li className="flex items-center gap-3"><Users size={17} className="text-umurage-gold" /> {plural(e.attendees_count, 'person is coming', 'people are coming')}</li><li><Link to={`/profile?user=${e.creator_id}`} className="flex items-center gap-2.5 hover:text-umurage-gold"><Avatar src={e.author.avatar_url} name={nameOf(e.author)} size={28} /> {nameOf(e.author)}</Link></li></ul>
      {e.description && <p className="mt-4 whitespace-pre-line break-words text-sm leading-relaxed text-umurage-muted">{e.description}</p>}
      <div className="-ml-3 mt-4 flex flex-wrap"><button className="btn-quiet" onClick={() => toCalendar(e)}><CalendarPlus size={16} /> Add to my calendar</button><button className="btn-quiet" onClick={async () => { if (await share(`/cultural-events?id=${e.id}`, e.title) === 'copied') toast.success('Link copied.'); }}><Share2 size={16} /> Share</button>{(mine || user!.isAdmin) && <button className="btn-quiet hover:!text-red-400" onClick={() => setAsk(true)}><Trash2 size={16} /> Delete</button>}</div>
      {mine && !!guests.data?.length && <div className="mt-4 border-t border-umurage-border pt-4"><h3 className="mb-2 text-sm font-semibold">Who answered</h3>{guests.data.map(g => <Link key={g.user_id} to={`/profile?user=${g.user_id}`} className="flex items-center gap-2.5 py-1.5 text-sm hover:text-umurage-gold"><Avatar src={g.author.avatar_url} name={nameOf(g.author)} size={30} /><span className="flex-1">{nameOf(g.author)}</span><span className="text-xs text-umurage-subtle">{g.status === 'interested' ? 'Interested' : 'Coming'}</span></Link>)}</div>}
      {ask && <Confirm title="Delete this event?" text="People who said they're coming won't see it any more." busy={del.isPending} onClose={() => setAsk(false)} onYes={() => del.mutate()} />}
    </Modal>
  );
};

const Month: React.FC<{ events: Event[]; onOpen: (id: string) => void; onAdd: (day: string) => void }> = ({ events, onOpen, onAdd }) => {
  const [at, setAt] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); }), [day, setDay] = useState(dayOf(new Date())); const today = dayOf(new Date());
  const by = useMemo(() => { const m = new Map<string, Event[]>(); for (const e of [...events].reverse()) { const k = dayOf(new Date(e.start_date)); m.set(k, [...(m.get(k) || []), e]); } return m; }, [events]);
  const lead = (at.getDay() + 6) % 7, days = new Date(at.getFullYear(), at.getMonth() + 1, 0).getDate(); const move = (n: number) => setAt(new Date(at.getFullYear(), at.getMonth() + n, 1)); const list = by.get(day) || [];
  const names = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(undefined, { weekday: 'short' }));
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1fr_320px]">
      <div className="umurage-card p-3 sm:p-5"><div className="mb-4 flex items-center justify-between"><button className="btn-icon" aria-label="Month before" onClick={() => move(-1)}><ChevronLeft size={20} /></button><h2 className="font-semibold capitalize" aria-live="polite">{at.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2><button className="btn-icon" aria-label="Month after" onClick={() => move(1)}><ChevronRight size={20} /></button></div>
        <div className="grid grid-cols-7 gap-1 text-center text-2xs font-medium text-umurage-subtle">{names.map(n => <span key={n} className="pb-1">{n}</span>)}</div>
        <div className="grid grid-cols-7 gap-1">{Array.from({ length: lead }, (_, i) => <span key={`x${i}`} />)}{Array.from({ length: days }, (_, i) => { const k = `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(i + 1)}`, n = by.get(k)?.length || 0, on = k === day; return <button key={k} aria-label={`${new Date(k + 'T12:00').toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}${n ? `, ${plural(n, 'event')}` : ''}`} aria-pressed={on} onClick={() => setDay(k)} className={cn('flex aspect-square min-h-[42px] flex-col items-center justify-center rounded-xl text-sm transition-colors duration-200 sm:aspect-[4/3]', on ? 'bg-umurage-strong font-semibold text-umurage-ongold' : 'hover:bg-umurage-raised', k === today && !on && 'font-bold text-umurage-gold ring-1 ring-umurage-gold/50')}>{i + 1}<span className="mt-0.5 flex h-1.5 gap-0.5">{Array.from({ length: Math.min(n, 3) }, (_, j) => <span key={j} className={cn('h-1.5 w-1.5 rounded-full', on ? 'bg-umurage-ongold' : 'bg-umurage-strong')} />)}</span></button>; })}</div></div>
      <div className="umurage-card p-4"><h3 className="mb-3 font-semibold">{dayLabel(day + 'T12:00')}</h3>{list.length ? <div className="space-y-1">{list.map(e => <button key={e.id} onClick={() => onOpen(e.id)} className="block w-full rounded-xl p-2.5 text-left hover:bg-umurage-raised"><span className="block text-sm font-medium">{e.title}</span><span className="text-xs text-umurage-subtle">{clock(e.start_date)}{e.location && ` · ${e.location}`}</span></button>)}</div> : <p className="text-sm text-umurage-muted">Nothing planned.</p>}{day >= today && <button className="btn-outline-gold mt-4 w-full" onClick={() => onAdd(day)}><Plus size={16} /> Add an event</button>}</div>
    </div>
  );
};

const CulturalEvents: React.FC = () => {
  const { t } = useLanguage(); const [params, setParams] = useSearchParams(); const id = params.get('id'); const { data = [], isLoading, error, refetch } = useEvents(); const { data: going = {} } = useGoing(); const answer = useAnswer(); const [view, setView] = useState<'soon' | 'mine' | 'month' | 'past'>('soon'), [type, setType] = useState(''), [add, setAdd] = useState<string | null>(null);
  const one = data.find(e => e.id === id); const { user } = useAuth(); const open = (x: string) => setParams({ id: x });
  const list = useMemo(() => { const l = data.filter(e => !type || e.event_type === type); return view === 'past' ? l.filter(isPast) : view === 'mine' ? l.filter(e => going[e.id] || e.creator_id === user!.id).reverse() : l.filter(e => !isPast(e)).reverse(); }, [data, view, type, going, user]);
  const types = [...new Set(data.map(e => e.event_type))]; const button = <button className="btn-gold" onClick={() => setAdd('')}><Plus size={17} /> Add an event</button>;
  return (
    <div className="animate-fade-in">
      <PageHeader icon={<CalendarDays size={24} />} title={t('nav.events')} text="Festivals, ceremonies, concerts and gatherings." actions={button} />
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><Tabs<'soon' | 'mine' | 'month' | 'past'> label="Show" value={view} onChange={setView} items={[{ key: 'soon', label: 'Coming up', icon: <List size={15} /> }, { key: 'month', label: 'Calendar', icon: <CalendarDays size={15} /> }, { key: 'mine', label: 'Mine' }, { key: 'past', label: 'Past' }]} />{types.length > 1 && <select aria-label="Kind" value={type} onChange={e => setType(e.target.value)} className="field cursor-pointer sm:!w-44"><option value="">Every kind</option>{types.map(x => <option key={x}>{x}</option>)}</select>}</div>
      {isLoading ? <Repeat n={3} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><CardSkeleton /></Repeat> : error ? <ErrorState error={error} onRetry={refetch} /> : view === 'month' ? <Month events={type ? data.filter(e => e.event_type === type) : data} onOpen={open} onAdd={setAdd} />
        : !list.length ? <EmptyState icon={<CalendarDays size={24} />} title={view === 'mine' ? 'You haven\'t answered or added any event' : view === 'past' ? 'No past events' : 'Nothing is planned yet'} text={view === 'soon' ? 'Add a festival, a concert or a family gathering that others may join.' : undefined} action={view === 'soon' && button} />
          : <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{list.map(e => { const g = going[e.id]; return (
            <article key={e.id} className={cn('umurage-card card-link flex animate-fade-in flex-col overflow-hidden', isPast(e) && 'opacity-80')}>{e.image_url && <button onClick={() => open(e.id)} tabIndex={-1} aria-hidden><Picture src={e.image_url} alt="" hideIfBroken className="aspect-[2/1]" /></button>}
              <div className="flex flex-1 flex-col p-4"><div className="flex gap-3.5"><DateTile date={e.start_date} /><div className="min-w-0"><button onClick={() => open(e.id)} className="line-clamp-2 text-left font-semibold leading-snug hover:text-umurage-gold">{e.title}</button><p className="mt-1 truncate text-xs text-umurage-muted">{clock(e.start_date)}{e.location && ` · ${e.location}`}</p></div></div>
                <div className="mt-auto flex items-center justify-between gap-2 pt-4 text-xs text-umurage-subtle"><span className="flex items-center gap-1.5"><Users size={14} /> {plural(e.attendees_count, 'person', 'people')}</span>{!isPast(e) && e.creator_id !== user!.id && <button aria-pressed={g === 'attending'} onClick={() => answer.mutate({ id: e.id, from: g, to: g === 'attending' ? undefined : 'attending' })} className={cn(g === 'attending' ? 'btn-gold' : 'btn-outline-gold', '!min-h-[36px] text-xs')}>{g === 'attending' ? <><Check size={14} /> Coming</> : 'I\'m coming'}</button>}</div></div></article>); })}</div>}
      {id && !isLoading && !error && (one ? <EventView key={id} e={one} going={going[one.id]} onClose={() => setParams({})} /> : <Modal onClose={() => setParams({})}><EmptyState icon={<SearchX size={24} />} title="This event is no longer here" className="!border-0 !shadow-none" /></Modal>)}
      {add !== null && <AddEvent day={add || undefined} onClose={() => setAdd(null)} onDone={x => { setAdd(null); open(x); }} />}
    </div>
  );
};
export default CulturalEvents;
