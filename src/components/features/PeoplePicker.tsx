import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/lib/db';
import type { PostAuthor } from '@/hooks/usePosts';
import { useSuggestedPeople } from '@/hooks/useFollow';
import { Avatar } from '@/components/common/Avatar';
import SearchBox from '@/components/common/SearchBox';
import { Repeat, RowSkeleton } from '@/components/common/Page';
import { nameOf } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Tick people from a search. */
const PeoplePicker: React.FC<{ chosen: string[]; onChange: (ids: string[]) => void; max?: number }> = ({ chosen, onChange, max = 20 }) => {
  const { user } = useAuth(); const [q, setQ] = useState(''); const some = useSuggestedPeople();
  const found = useQuery<PostAuthor[]>({ queryKey: ['pick-people', q], enabled: !!q, queryFn: async () => { const x = `%${q.replace(/^@/, '').replace(/[%_\\]/g, '\\$&')}%`; const { data, error } = await db.from<PostAuthor>('public_profiles').select('id,username,full_name,avatar_url,verified').neq('id', user!.id).or([['full_name', 'ilike', x], ['username', 'ilike', x]]).limit(12); if (error) throw new Error(error.message); return data || []; } });
  const list = q ? found.data : some.data;
  return <div><SearchBox value={q} onChange={setQ} label="Search by name" className="mb-2" />{!list ? <Repeat n={3}><RowSkeleton /></Repeat> : !list.length ? <p className="py-6 text-center text-sm text-umurage-muted">Nobody found.</p> : list.map(p => { const on = chosen.includes(p.id); return <button key={p.id} type="button" role="checkbox" aria-checked={on} disabled={!on && chosen.length >= max} onClick={() => onChange(on ? chosen.filter(i => i !== p.id) : [...chosen, p.id])} className="flex w-full items-center gap-3 rounded-2xl p-2 text-left hover:bg-umurage-raised"><Avatar src={p.avatar_url} name={nameOf(p)} size={40} /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{nameOf(p)}</span><span className="block truncate text-xs text-umurage-subtle">@{p.username}</span></span><span className={cn('flex h-6 w-6 items-center justify-center rounded-full border-2 transition-colors', on ? 'border-umurage-strong bg-umurage-strong text-umurage-ongold' : 'border-umurage-border')}>{on && <Check size={14} />}</span></button>; })}</div>;
};
export default PeoplePicker;
