import React, { useRef, useState } from 'react';
import { Check, Music, Pause, Play } from 'lucide-react';
import { useCulturalMusic } from '@/hooks/useCulturalMusic';
import type { RwandanCulturalMusic } from '@/data/rwandaCulturalMusic';
import { ErrorState, Modal, Repeat, RowSkeleton } from '@/components/common/Page';
import SearchBox from '@/components/common/SearchBox';
import { cn } from '@/lib/utils';

/** Choose music for a post or story. Only songs marked as free to use here can be picked. */
const SoundPicker: React.FC<{ chosen: RwandanCulturalMusic | null; onPick: (s: RwandanCulturalMusic | null) => void; onClose: () => void }> = ({ chosen, onPick, onClose }) => {
  const { data = [], isLoading, error, refetch } = useCulturalMusic(); const [find, setFind] = useState(''), [on, setOn] = useState<string | null>(null); const player = useRef<HTMLAudioElement>(null);
  const x = find.toLowerCase(); const shown = data.filter(s => !x || [s.title, s.artist, s.category].some(v => v?.toLowerCase().includes(x)));
  const play = (s: RwandanCulturalMusic) => { const a = player.current; if (!a || !s.audio_url) return; if (on === s.id) { a.pause(); setOn(null); return; } a.src = s.audio_url; a.play().then(() => setOn(s.id)).catch(() => setOn(null)); };
  return (
    <Modal onClose={onClose} title="Add music" footer={chosen ? <button className="btn-quiet" onClick={() => { onPick(null); onClose(); }}>Remove the music</button> : undefined}>
      <audio ref={player} onEnded={() => setOn(null)} />
      {data.length > 6 && <SearchBox value={find} onChange={setFind} label="Search songs" className="mb-3" wait={100} />}
      {isLoading ? <Repeat n={4}><RowSkeleton /></Repeat> : error ? <ErrorState error={error} onRetry={refetch} /> : !shown.length ? <p className="py-10 text-center text-sm text-umurage-muted">{data.length ? 'No song matches.' : 'No music has been added to Umurage Hub yet.'}</p> : (
        <ul className="space-y-1">{shown.map(s => { const free = s.permission_status === 'AVAILABLE_TO_USE' && !!s.audio_url; const mine = chosen?.id === s.id; return (
          <li key={s.id} className={cn('flex items-center gap-3 rounded-2xl p-2.5', mine && 'bg-umurage-gold/10')}>
            <button type="button" onClick={() => play(s)} disabled={!s.audio_url} aria-label={on === s.id ? `Pause ${s.title}` : `Play ${s.title}`} className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-umurage-raised text-umurage-gold disabled:opacity-40">{on === s.id ? <Pause size={18} /> : s.audio_url ? <Play size={18} /> : <Music size={18} />}</button>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{s.title}</p><p className="truncate text-xs text-umurage-muted">{[s.artist, s.duration].filter(Boolean).join(' · ')}</p>{!free && <p className="text-xs text-umurage-subtle">Needs the artist's permission</p>}</div>
            {free && <button type="button" className={mine ? 'btn-gold' : 'btn-outline-gold'} onClick={() => { onPick(s); onClose(); }}>{mine ? <><Check size={16} /> Chosen</> : 'Use'}</button>}
          </li>); })}</ul>)}
    </Modal>
  );
};
export default SoundPicker;
