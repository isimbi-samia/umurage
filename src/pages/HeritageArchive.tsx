import React, { useMemo, useState } from 'react';
import { Landmark, Plus, SearchX } from 'lucide-react';
import { useRecordings } from '@/hooks/useRecordings';
import { useLanguage } from '@/contexts/LanguageContext';
import { RECORDING_KINDS } from '@/lib/lists';
import { count } from '@/lib/format';
import RecordingCard from '@/components/features/RecordingCard';
import AddRecording from '@/components/features/AddRecording';
import SearchBox from '@/components/common/SearchBox';
import { Tabs } from '@/components/common/Glide';
import { EmptyState, ErrorState, PageHeader, PostSkeleton, Repeat } from '@/components/common/Page';

const HeritageArchive: React.FC = () => {
  const { t } = useLanguage(); const { data = [], isLoading, error, refetch } = useRecordings(); const [kind, setKind] = useState('All'), [find, setFind] = useState(''), [add, setAdd] = useState(false);
  const stats = useMemo(() => [[data.length, 'Stories kept'], [new Set(data.map(r => r.elder_name || r.storyteller_name).filter(Boolean)).size, 'Storytellers'], [new Set(data.map(r => r.language)).size, 'Languages'], [new Set(data.map(r => r.user_id)).size, 'Contributors']] as [number, string][], [data]);
  const x = find.toLowerCase(); const shown = data.filter(r => (kind === 'All' || r.category === kind) && (!x || [r.title, r.description, r.elder_name, r.region, r.language, r.transcript].some(v => v?.toLowerCase().includes(x))));
  const button = <button className="btn-gold" onClick={() => setAdd(true)}><Plus size={17} /> Add to the archive</button>;
  return (
    <div className="animate-fade-in">
      <PageHeader icon={<Landmark size={24} />} title={t('nav.archive')} text="Stories, songs, customs and proverbs, spoken or written down by the community." actions={button} />
      {data.length > 0 && <dl className="umurage-card mb-5 grid grid-cols-2 divide-umurage-border sm:grid-cols-4 sm:divide-x">{stats.map(([n, l]) => <div key={l} className="px-4 py-4 text-center"><dd className="text-2xl font-bold text-umurage-gold">{count(n)}</dd><dt className="text-xs text-umurage-muted">{l}</dt></div>)}</dl>}
      <div className="mb-5 space-y-3"><SearchBox value={find} onChange={setFind} label="Search the archive" wait={120} /><Tabs label="Kind" value={kind} onChange={setKind} size="sm" items={['All', ...RECORDING_KINDS].map(k => ({ key: k, label: k }))} /></div>
      {isLoading ? <Repeat n={4} className="grid gap-4 lg:grid-cols-2"><PostSkeleton /></Repeat> : error ? <ErrorState error={error} onRetry={refetch} /> : !shown.length ? (data.length ? <EmptyState icon={<SearchX size={24} />} title="Nothing here matches" action={<button className="btn-outline-gold" onClick={() => { setKind('All'); setFind(''); }}>Show everything</button>} /> : <EmptyState icon={<Landmark size={24} />} title="The archive is waiting for its first story" text="Record a voice, upload a file, or write down a proverb." action={button} />)
        : <div className="grid items-start gap-4 lg:grid-cols-2">{shown.map(r => <RecordingCard key={r.id} item={r} />)}</div>}
      {add && <AddRecording onClose={() => setAdd(false)} start="write" />}
    </div>
  );
};
export default HeritageArchive;
