import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Mic, SearchX } from 'lucide-react';
import { useRecordings } from '@/hooks/useRecordings';
import { useLanguage } from '@/contexts/LanguageContext';
import RecordingCard from '@/components/features/RecordingCard';
import AddRecording from '@/components/features/AddRecording';
import SearchBox from '@/components/common/SearchBox';
import { EmptyState, ErrorState, PageHeader, PostSkeleton, Repeat } from '@/components/common/Page';

/** Voices to listen to. The Heritage Archive holds these and the written ones. */
const OralHistory: React.FC = () => {
  const { t } = useLanguage(); const [q, setQ] = useSearchParams(); const [find, setFind] = useState(''); const { data = [], isLoading, error, refetch } = useRecordings();
  const adding = q.has('record'); const open = (on: boolean) => setQ(on ? { record: '1' } : {}, { replace: true });
  const voices = useMemo(() => data.filter(r => r.audio_url), [data]); const x = find.toLowerCase();
  const shown = x ? voices.filter(r => [r.title, r.description, r.elder_name, r.storyteller_name, r.region, r.category, r.transcript].some(v => v?.toLowerCase().includes(x))) : voices;
  const add = <button className="btn-gold" onClick={() => open(true)}><Mic size={17} /> Record a story</button>;
  return (
    <div className="animate-fade-in">
      <PageHeader icon={<Mic size={24} />} title={t('nav.oral')} text="Elders, singers and storytellers in their own voices." actions={add} />
      {voices.length > 3 && <SearchBox value={find} onChange={setFind} label="Search by title, teller or region" className="mb-5" wait={120} />}
      {isLoading ? <Repeat n={3} className="space-y-4"><PostSkeleton /></Repeat> : error ? <ErrorState error={error} onRetry={refetch} /> : !voices.length ? <EmptyState icon={<Mic size={24} />} title="No recordings yet" text="Ask an elder for a story and record it with your phone. It takes a minute to add." action={add} />
        : !shown.length ? <EmptyState icon={<SearchX size={24} />} title="Nothing matches" action={<button className="btn-outline-gold" onClick={() => setFind('')}>Show all</button>} /> : <div className="space-y-4">{shown.map(r => <RecordingCard key={r.id} item={r} />)}</div>}
      {adding && <AddRecording onClose={() => open(false)} />}
    </div>
  );
};
export default OralHistory;
