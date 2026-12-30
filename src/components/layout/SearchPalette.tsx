import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BookOpen, CalendarDays, GraduationCap, Loader2, MapPin, MessagesSquare, Search, ShoppingBag, UserRound } from 'lucide-react';
import { api, mediaUrl } from '@/lib/api';
import { NAV, prefetch } from '@/routes';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/lib/utils';

interface Hit { kind: 'person' | 'post' | 'place' | 'event' | 'topic' | 'product' | 'course' | 'page'; id: string; title: string; detail?: string; image?: string | null; path?: string; icon?: React.ElementType }
const KINDS: Record<string, { label: string; icon: React.ElementType; to: (h: Hit) => string }> = {
  page: { label: 'Pages', icon: ArrowRight, to: h => h.path! }, person: { label: 'People', icon: UserRound, to: h => `/profile?user=${h.id}` }, post: { label: 'Posts', icon: BookOpen, to: h => `/post/${h.id}` },
  place: { label: 'Places', icon: MapPin, to: h => `/cultural-map?place=${h.id}` }, event: { label: 'Events', icon: CalendarDays, to: h => `/cultural-events?id=${h.id}` }, topic: { label: 'Discussions', icon: MessagesSquare, to: h => `/discussions?topic=${h.id}` },
  product: { label: 'Marketplace', icon: ShoppingBag, to: h => `/marketplace?product=${h.id}` }, course: { label: 'Courses', icon: GraduationCap, to: h => `/courses?id=${h.id}` },
};

/** Search everything from anywhere: press / or Ctrl K. */
const SearchPalette: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [text, setText] = useState(''), [q, setQ] = useState(''), [at, setAt] = useState(0);
  const go = useNavigate(); const { t } = useLanguage(); const { user } = useAuth(); const list = useRef<HTMLDivElement>(null);
  useEffect(() => { const i = setTimeout(() => setQ(text.trim()), 180); return () => clearTimeout(i); }, [text]);
  useEffect(() => { const old = document.body.style.overflow, was = document.activeElement as HTMLElement | null; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = old; was?.focus?.(); }; }, []);
  const { data, isFetching, error } = useQuery<Hit[]>({ queryKey: ['search', q], enabled: q.length >= 2, staleTime: 60_000, placeholderData: old => old, queryFn: async ({ signal }) => (await api(`search.php?q=${encodeURIComponent(q)}`, undefined, signal)).results });
  const pages = useMemo<Hit[]>(() => NAV.flatMap(g => g.items).filter(i => !i.admin || user?.isAdmin).map(i => ({ kind: 'page', id: i.path, title: t(i.key), path: i.path, icon: i.icon })), [t, user?.isAdmin]);
  const low = text.trim().toLowerCase();
  const hits = [...(low ? pages.filter(p => p.title.toLowerCase().includes(low)).slice(0, 3) : pages.slice(0, 7)), ...(low.length >= 2 ? data ?? [] : [])];
  useEffect(() => setAt(0), [q, data]);
  const open = (h: Hit) => { go(KINDS[h.kind].to(h)); onClose(); };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') onClose();
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = hits.length ? (at + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length : 0; setAt(n); list.current?.querySelector(`[data-i="${n}"]`)?.scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'Enter' && hits[at]) { e.preventDefault(); open(hits[at]); }
    else if (e.key === 'Tab') e.preventDefault();
  };
  return createPortal(
    <div className="fixed inset-0 z-[95] flex items-start justify-center sm:p-4 sm:pt-[12vh]" onKeyDown={key}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label="Search" className="animate-sheet relative flex h-dvh w-full flex-col overflow-hidden border-umurage-border bg-umurage-card shadow-lift sm:h-auto sm:max-h-[70vh] sm:max-w-xl sm:rounded-3xl sm:border">
        <div className="flex items-center gap-3 border-b border-umurage-border px-4">
          {isFetching ? <Loader2 size={18} className="animate-spin text-umurage-gold" /> : <Search size={18} className="text-umurage-subtle" />}
          <input autoFocus value={text} onChange={e => setText(e.target.value)} placeholder={t('search.placeholder')} aria-label="Search" role="combobox" aria-expanded aria-controls="search-hits" className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none" />
          <button onClick={onClose} className="btn-quiet !min-h-0 !px-2 !py-1 text-xs">Close</button>
        </div>
        <div ref={list} id="search-hits" role="listbox" className="min-h-0 flex-1 overflow-y-auto p-2">
          {hits.map((h, i) => {
            const k = KINDS[h.kind], Icon = h.icon || k.icon;
            return (
              <React.Fragment key={h.kind + h.id}>
                {(i === 0 || hits[i - 1].kind !== h.kind) && <p className="px-3 pb-1 pt-2 text-2xs font-semibold text-umurage-subtle">{k.label}</p>}
                <button role="option" aria-selected={i === at} data-i={i} onPointerMove={() => i !== at && setAt(i)} onClick={() => open(h)} onPointerDown={() => prefetch(k.to(h))} className={cn('flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left', i === at && 'bg-umurage-raised')}>
                  <span className={cn('flex h-9 w-9 flex-shrink-0 items-center justify-center overflow-hidden bg-umurage-gold/10 text-umurage-gold', h.kind === 'person' ? 'rounded-full' : 'rounded-lg')}>{h.image ? <img src={mediaUrl(h.image)} alt="" className="h-full w-full object-cover" onError={e => { e.currentTarget.style.display = 'none'; }} /> : <Icon size={17} />}</span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{h.title}</span>{h.detail && <span className="block truncate text-xs text-umurage-muted">{h.detail}</span>}</span>
                </button>
              </React.Fragment>
            );
          })}
          {error && low.length >= 2 && <p className="px-3 py-6 text-center text-sm text-umurage-muted">{(error as Error).message}</p>}
          {!hits.length && low.length >= 2 && !isFetching && !error && <p className="px-3 py-10 text-center text-sm text-umurage-muted">Nothing matches "{text}". Try another word.</p>}
        </div>
      </div>
    </div>, document.body);
};
export default SearchPalette;
