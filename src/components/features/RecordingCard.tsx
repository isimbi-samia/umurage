import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Clapperboard, Languages, Lock, MapPin, Mic, ShieldCheck, Trash2, UserRound } from 'lucide-react';
import { Recording, useDeleteRecording } from '@/hooks/useRecordings';
import { useAddStory } from '@/hooks/useStories';
import { useAuth } from '@/contexts/AuthContext';
import { Confirm, ReadMore } from '@/components/common/Page';
import { nameOf, timeAgo } from '@/lib/format';
import { cn } from '@/lib/utils';

const RecordingCard: React.FC<{ item: Recording }> = ({ item: r }) => {
  const { user } = useAuth(); const [words, setWords] = useState(false), [ask, setAsk] = useState(false); const del = useDeleteRecording(), story = useAddStory();
  const teller = r.elder_name || r.storyteller_name; const mine = user?.id === r.user_id || user?.isAdmin;
  return (
    <article className="umurage-card animate-fade-in p-4 sm:p-5">
      <div className="flex items-start gap-3.5">
        <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-umurage-gold/15 text-umurage-gold"><Mic size={21} /></span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold leading-snug">{r.title}</h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-umurage-muted">{teller && <span className="flex items-center gap-1"><UserRound size={12} /> Told by {teller}{r.elder_age ? `, ${r.elder_age}` : ''}</span>}{r.region && <span className="flex items-center gap-1"><MapPin size={12} /> {r.region}</span>}<span className="flex items-center gap-1"><Languages size={12} /> {r.language}</span>{r.visibility === 'private' && <span className="flex items-center gap-1 text-umurage-gold"><Lock size={12} /> Only you</span>}{r.verified && <span className="flex items-center gap-1 text-umurage-verified"><ShieldCheck size={12} /> Checked</span>}</p>
        </div>
        {r.category && <span className="type-badge hidden flex-shrink-0 sm:inline-flex">{r.category}</span>}
      </div>
      {r.description && <div className="mt-3"><ReadMore text={r.description} lines={3} /></div>}
      {r.audio_url ? <audio src={r.audio_url} controls preload="none" className="mt-3 h-11 w-full" /> : <p className="mt-3 rounded-xl bg-umurage-surface px-3.5 py-2.5 text-xs text-umurage-subtle">Written down only, with no sound.</p>}
      {(r.transcript || r.ai_translation) && <div className="mt-3 rounded-xl border border-umurage-border bg-umurage-surface"><button onClick={() => setWords(w => !w)} aria-expanded={words} className="flex w-full items-center justify-between px-3.5 py-2.5 text-sm font-medium">Read the words <ChevronDown size={16} className={cn('transition-transform duration-300', words && 'rotate-180')} /></button>{words && <div className="space-y-3 border-t border-umurage-border px-3.5 py-3 text-sm leading-relaxed text-umurage-muted">{r.transcript && <p className="whitespace-pre-line">{r.transcript}</p>}{r.ai_translation && <div><p className="mb-1 text-xs font-semibold text-umurage-gold">Automatic translation</p><p className="whitespace-pre-line">{r.ai_translation}</p></div>}</div>}</div>}
      <div className="mt-3 flex items-center justify-between gap-2 text-xs text-umurage-subtle"><Link to={`/profile?user=${r.user_id}`} className="truncate hover:text-umurage-gold">{nameOf(r.author)} · {timeAgo(r.created_at)}</Link>
        <span className="flex flex-shrink-0 items-center">{r.audio_url && r.visibility !== 'private' && <button className="btn-quiet !min-h-[36px] !px-2.5 text-xs" disabled={story.isPending} onClick={() => story.mutate({ type: 'audio', media_url: r.audio_url!, caption: r.title })}><Clapperboard size={15} /> Add to story</button>}{mine && <button className="btn-icon !h-9 !w-9 hover:!text-red-400" aria-label="Delete recording" onClick={() => setAsk(true)}><Trash2 size={15} /></button>}</span></div>
      {ask && <Confirm title="Delete this recording?" text="This can't be undone." busy={del.isPending} onClose={() => setAsk(false)} onYes={() => del.mutate(r.id)} />}
    </article>
  );
};
export default RecordingCard;
