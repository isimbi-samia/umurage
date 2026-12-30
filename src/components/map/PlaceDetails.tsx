import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, BookOpen, ExternalLink, MapPin, Navigation, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { useLanguage } from '@/contexts/LanguageContext';
import { db } from '@/lib/db';
import { share } from '@/lib/format';
import { Picture } from '@/components/common/Page';
import { CATS, Place } from './parts';

interface Source { id: string; source_title: string; source_organization: string | null; source_url: string | null }
const PlaceDetails: React.FC<{ p: Place; onBack: () => void }> = ({ p, onBack }) => {
  const { t } = useLanguage();
  const src = useQuery<Source[]>({ queryKey: ['place-sources', p.id], staleTime: 300_000, queryFn: async () => { const { data, error } = await db.from<Source>('public_cultural_place_sources').select().eq('place_id', p.id); if (error) throw new Error(error.message); return data || []; } });
  const where = [p.sector, p.district, p.province && (p.province === 'Kigali' ? 'Kigali City' : `${p.province} ${t('map.province')}`)].filter(Boolean).join(', ');
  return (
    <div className="animate-fade-in"><button className="btn-quiet m-2" onClick={onBack}><ArrowLeft size={17} /> All places</button>
      {p.image_url && <Picture src={p.image_url} alt={p.name} className="h-48" hideIfBroken />}
      <div className="space-y-4 p-5 pt-3">
        <div><span className="type-badge">{t(CATS[p.category] || CATS.other)}</span><h2 className="mt-2 text-xl font-bold leading-tight">{p.name}</h2>{p.kinyarwanda_name && p.kinyarwanda_name !== p.name && <p className="text-sm italic text-umurage-muted">{p.kinyarwanda_name}</p>}{where && <p className="mt-1.5 flex items-start gap-1.5 text-sm text-umurage-muted"><MapPin size={15} className="mt-0.5 flex-shrink-0" /> {where}</p>}</div>
        <div className="flex flex-wrap gap-2"><a className="btn-gold" target="_blank" rel="noopener noreferrer" href={`https://www.openstreetmap.org/directions?to=${p.latitude}%2C${p.longitude}`}><Navigation size={16} /> Directions</a><button className="btn-outline-gold" onClick={async () => { if (await share(`/cultural-map?place=${p.id}`, p.name) === 'copied') toast.success('Link copied.'); }}><Share2 size={16} /> Share</button></div>
        {p.description && <p className="whitespace-pre-line text-sm leading-relaxed">{p.description}</p>}{p.historical_context && <p className="whitespace-pre-line text-sm leading-relaxed text-umurage-muted">{p.historical_context}</p>}
        {!!src.data?.length && <div className="border-t border-umurage-border pt-4"><h3 className="mb-2 flex items-center gap-2 text-sm font-semibold"><BookOpen size={15} className="text-umurage-gold" /> {t('map.sources')}</h3><ul className="space-y-1.5 text-sm text-umurage-muted">{src.data.map(s => <li key={s.id}>{s.source_url && /^https?:/i.test(s.source_url) ? <a href={s.source_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-umurage-gold hover:underline">{s.source_title} <ExternalLink size={12} /></a> : s.source_title}{s.source_organization && `, ${s.source_organization}`}</li>)}</ul></div>}
      </div>
    </div>
  );
};
export default PlaceDetails;
