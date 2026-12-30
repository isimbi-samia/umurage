import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Check, Clock, Gamepad2, GraduationCap, Loader2, SearchX, UserRound, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { db } from '@/lib/db';
import { plural } from '@/lib/format';
import { Tabs } from '@/components/common/Glide';
import Quiz from '@/components/features/Quiz';
import { CardSkeleton, Confirm, EmptyState, ErrorState, PageHeader, PageSkeleton, Picture, Repeat } from '@/components/common/Page';
import { cn } from '@/lib/utils';

interface Course { id: string; title: string; description: string | null; category: string; level: string; duration: string | null; instructor_name: string | null; thumbnail_url: string | null; lessons_count: number; enrolled_count: number }
interface Lesson { id: string; lesson_order: number; title: string; content: string; media_url: string | null; media_type: string; duration: string | null }
const LEVEL: Record<string, string> = { beginner: 'For beginners', intermediate: 'Intermediate', advanced: 'Advanced' };
const Bar: React.FC<{ v: number }> = ({ v }) => <span role="progressbar" aria-label="Progress" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} className="block h-1.5 overflow-hidden rounded-full bg-umurage-border"><span className="block h-full rounded-full bg-umurage-strong transition-[width] duration-700 ease-smooth" style={{ width: `${v}%` }} /></span>;
function useMine() {
  const { user } = useAuth();
  return useQuery<Record<string, number>>({ queryKey: ['my-courses', user!.id], staleTime: 60_000, queryFn: async () => { const { data, error } = await db.from('enrollments').select('course_id,progress').eq('user_id', user!.id); if (error) throw new Error(error.message); return Object.fromEntries((data || []).map((e: any) => [e.course_id, e.progress])); } });
}
const useCourses = () => useQuery<Course[]>({ queryKey: ['courses'], staleTime: 120_000, queryFn: async () => { const { data, error } = await db.from<Course>('courses').select().order('created_at'); if (error) throw new Error(error.message); return data || []; } });

const CourseView: React.FC<{ c: Course; progress?: number; onBack: () => void }> = ({ c, progress, onBack }) => {
  const { user } = useAuth(); const qc = useQueryClient(); const [leave, setLeave] = useState(false), [at, setAt] = useState<number | null>(null); const joined = progress !== undefined;
  const lessons = useQuery<Lesson[]>({ queryKey: ['lessons', c.id], staleTime: 300_000, queryFn: async () => { const { data, error } = await db.from<Lesson>('course_lessons').select().eq('course_id', c.id).order('lesson_order'); if (error) throw new Error(error.message); return data || []; } });
  const list = lessons.data || [], done = Math.round(((progress || 0) / 100) * list.length), now = at ?? Math.min(done, Math.max(0, list.length - 1)), l = list[now];
  const set = useMutation({
    mutationFn: async (p: number | null) => { const r = p === null ? await db.from('enrollments').delete().eq('course_id', c.id).eq('user_id', user!.id) : joined ? await db.from('enrollments').update({ progress: p }).eq('course_id', c.id).eq('user_id', user!.id) : await db.from('enrollments').insert({ course_id: c.id, progress: p }); if (r.error) throw new Error(r.error.message); },
    onSuccess: (_d, p) => { qc.setQueryData<Record<string, number>>(['my-courses', user!.id], m => { const n = { ...m }; if (p === null) delete n[c.id]; else n[c.id] = p; return n; }); qc.invalidateQueries({ queryKey: ['courses'] }); if (p === null) { setLeave(false); setAt(null); } if (p === 100) toast.success('You finished the course. Urakoze!'); },
    onError: (e: Error) => toast.error(e.message),
  });
  const finish = () => set.mutate(Math.round((Math.max(done, now + 1) / list.length) * 100), { onSuccess: () => { if (now + 1 < list.length) { setAt(now + 1); document.getElementById('lesson')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } } });
  return (
    <div className="animate-fade-in"><button onClick={onBack} className="btn-quiet -ml-3 mb-2"><ArrowLeft size={17} /> All courses</button>
      <section className="umurage-card mb-5 overflow-hidden sm:flex">{c.thumbnail_url && <Picture src={c.thumbnail_url} alt="" hideIfBroken className="h-44 sm:h-auto sm:w-72 sm:flex-shrink-0" />}
        <div className="flex-1 p-5 sm:p-6"><h1 className="text-2xl font-bold leading-tight">{c.title}</h1>{c.description && <p className="mt-2 text-sm leading-relaxed text-umurage-muted">{c.description}</p>}<p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-umurage-subtle"><span>{LEVEL[c.level] || c.level}</span><span>{plural(c.lessons_count, 'lesson')}</span>{c.duration && <span>{c.duration}</span>}{c.instructor_name && <span>By {c.instructor_name}</span>}</p>
          <div className="mt-5">{joined ? <><Bar v={progress} /><div className="mt-2 flex items-center justify-between text-sm text-umurage-muted">{progress === 100 ? 'Finished' : `${progress}% done`}<button className="text-xs hover:text-red-400" onClick={() => setLeave(true)}>Leave the course</button></div></> : <button className="btn-gold" disabled={set.isPending || !list.length} onClick={() => set.mutate(0)}>{set.isPending && <Loader2 size={16} className="animate-spin" />} Start the course</button>}</div></div></section>
      {lessons.isLoading ? <PageSkeleton /> : lessons.error ? <ErrorState error={lessons.error} onRetry={() => lessons.refetch()} /> : !list.length ? <EmptyState icon={<GraduationCap size={24} />} title="The lessons aren't ready yet" /> : (
        <div className="grid items-start gap-5 lg:grid-cols-[300px_1fr]">
          <ol className="umurage-card p-2">{list.map((x, i) => <li key={x.id}><button disabled={!joined} aria-current={joined && i === now} onClick={() => setAt(i)} className={cn('flex w-full items-center gap-3 rounded-xl p-2.5 text-left text-sm transition-colors disabled:cursor-default', joined && i === now ? 'bg-umurage-gold/15 font-semibold' : joined && 'hover:bg-umurage-raised')}><span className={cn('flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-xs font-semibold', i < done ? 'bg-umurage-strong text-umurage-ongold' : 'bg-umurage-raised text-umurage-muted')}>{i < done ? <Check size={14} /> : i + 1}</span><span className="min-w-0 flex-1">{x.title}</span>{x.duration && <span className="text-2xs text-umurage-subtle">{x.duration}</span>}</button></li>)}</ol>
          {joined && l && <article id="lesson" key={l.id} className="umurage-card animate-fade-in scroll-mt-24 p-5 sm:p-7"><p className="text-xs text-umurage-subtle">Lesson {now + 1} of {list.length}</p><h2 className="mt-1 text-xl font-bold">{l.title}</h2>
            {l.media_url && (l.media_type === 'video' ? <video src={l.media_url} controls className="mt-4 w-full rounded-2xl bg-black" /> : l.media_type === 'audio' ? <audio src={l.media_url} controls className="mt-4 w-full" /> : <Picture src={l.media_url} alt="" className="mt-4 max-h-96 rounded-2xl" />)}
            <p className="mt-4 whitespace-pre-line leading-[1.8] text-umurage-cream/90">{l.content}</p>
            <div className="mt-7 flex items-center justify-between"><button className="btn-quiet" disabled={now === 0} onClick={() => setAt(now - 1)}><ArrowLeft size={16} /> Before</button>{now < done && now + 1 < list.length ? <button className="btn-outline-gold" onClick={() => setAt(now + 1)}>Next <ArrowRight size={16} /></button> : now < done ? <span className="flex items-center gap-1.5 text-sm text-umurage-gold"><Check size={16} /> All done</span> : <button className="btn-gold" onClick={finish} disabled={set.isPending}>{now + 1 < list.length ? <>Done, next lesson <ArrowRight size={16} /></> : <>Finish the course <Check size={16} /></>}</button>}</div></article>}
        </div>)}
      {leave && <Confirm title="Leave this course?" text="Your progress in it is lost." yes="Leave" busy={set.isPending} onClose={() => setLeave(false)} onYes={() => set.mutate(null)} />}
    </div>
  );
};

const Courses: React.FC = () => {
  const { t } = useLanguage(); const [params, setParams] = useSearchParams(); const id = params.get('id'), view = params.get('view') === 'quiz' ? 'quiz' : 'courses'; const { data = [], isLoading, error, refetch } = useCourses(); const { data: mine = {} } = useMine(); const c = data.find(x => x.id === id);
  if (id) return c ? <CourseView key={id} c={c} progress={mine[c.id]} onBack={() => setParams({})} /> : isLoading ? <PageSkeleton /> : error ? <ErrorState error={error} onRetry={refetch} /> : <EmptyState icon={<SearchX size={24} />} title="This course is no longer here" action={<Link to="/courses" className="btn-gold">All courses</Link>} />;
  return (
    <div className="animate-fade-in"><PageHeader icon={<GraduationCap size={24} />} title={t('nav.courses')} text="Learn at your own pace, or test what you already know." />
      <Tabs<'courses' | 'quiz'> label="Show" className="mb-5" value={view} onChange={v => setParams(v === 'quiz' ? { view: 'quiz' } : {}, { replace: true })} items={[{ key: 'courses', label: 'Courses', icon: <GraduationCap size={15} /> }, { key: 'quiz', label: 'Quiz', icon: <Gamepad2 size={15} /> }]} />
      {view === 'quiz' ? <Quiz /> : isLoading ? <Repeat n={3} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><CardSkeleton /></Repeat> : error ? <ErrorState error={error} onRetry={refetch} />
        : !data.length ? <EmptyState icon={<GraduationCap size={24} />} title="No courses yet" text="The quiz is open meanwhile." action={<button className="btn-gold" onClick={() => setParams({ view: 'quiz' })}>Take the quiz</button>} />
          : <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{data.map(x => { const p = mine[x.id]; return (
            <Link key={x.id} to={`/courses?id=${x.id}`} className="umurage-card card-link flex flex-col overflow-hidden"><div className="imigongo relative flex h-36 items-center justify-center text-umurage-gold/70">{x.thumbnail_url ? <Picture src={x.thumbnail_url} alt="" className="!absolute inset-0" /> : <GraduationCap size={36} />}</div>
              <div className="flex flex-1 flex-col p-4"><h2 className="font-semibold leading-snug">{x.title}</h2>{x.description && <p className="mt-1 line-clamp-2 text-sm text-umurage-muted">{x.description}</p>}
                <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-umurage-subtle"><span>{plural(x.lessons_count, 'lesson')}</span>{x.duration && <span className="flex items-center gap-1"><Clock size={12} /> {x.duration}</span>}<span className="flex items-center gap-1"><Users size={12} /> {plural(x.enrolled_count, 'learner')}</span>{x.instructor_name && <span className="flex items-center gap-1"><UserRound size={12} /> {x.instructor_name}</span>}</p>
                <div className="mt-auto pt-4">{p !== undefined ? <><Bar v={p} /><span className="mt-1.5 block text-xs text-umurage-gold">{p === 100 ? 'Finished' : `${p}% done`}</span></> : <span className="text-sm font-medium text-umurage-gold">See the course</span>}</div></div></Link>); })}</div>}
    </div>
  );
};
export default Courses;
