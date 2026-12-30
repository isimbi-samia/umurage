import React, { useState } from 'react';
import { Check, RotateCcw, Trophy, X } from 'lucide-react';
import { QUIZ } from '@/data/quiz';
import { cn } from '@/lib/utils';

const mix = <T,>(l: T[]) => l.map(x => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map(x => x[1]);
const deal = () => mix(QUIZ).slice(0, 8).map(q => ({ ...q, right: q.answers[0], shown: mix(q.answers) }));

const Quiz: React.FC = () => {
  const [set, setSet] = useState(deal), [at, setAt] = useState(0), [pick, setPick] = useState<string | null>(null), [score, setScore] = useState(0); const q = set[at];
  const again = () => { setSet(deal()); setAt(0); setPick(null); setScore(0); };
  if (!q) return (
    <div className="umurage-card animate-fade-in mx-auto max-w-xl px-6 py-12 text-center"><Trophy size={40} className="mx-auto text-umurage-gold" /><p className="mt-4 text-3xl font-bold">{score} out of {set.length}</p>
      <p className="mt-1 text-sm text-umurage-muted">{score === set.length ? 'Every one right. Urakoze cyane!' : score > set.length / 2 ? 'Well done.' : 'Now you know a few more. Try again?'}</p><button className="btn-gold mt-6" onClick={again}><RotateCcw size={16} /> Play again</button></div>
  );
  return (
    <div className="umurage-card mx-auto max-w-xl p-5 sm:p-7">
      <div className="mb-5 flex items-center gap-3 text-xs text-umurage-muted"><span className="tabular-nums">{at + 1} of {set.length}</span><span className="h-1.5 flex-1 overflow-hidden rounded-full bg-umurage-border"><span className="block h-full rounded-full bg-umurage-strong transition-[width] duration-500 ease-smooth" style={{ width: `${((at + Number(!!pick)) / set.length) * 100}%` }} /></span><span>{score} right</span></div>
      <div key={q.id} className="animate-fade-in"><h2 className="text-xl font-semibold leading-snug">{q.q}</h2>
        <div className="mt-5 space-y-2.5">{q.shown.map(a => { const right = a === q.right; return (
          <button key={a} disabled={!!pick} onClick={() => { setPick(a); if (right) setScore(s => s + 1); }} className={cn('flex min-h-[52px] w-full items-center justify-between rounded-2xl border px-4 text-left text-sm font-medium transition-colors duration-300', !pick ? 'border-umurage-border bg-umurage-surface hover:border-umurage-gold' : right ? 'border-green-500 bg-green-900/15' : pick === a ? 'border-red-500 bg-red-900/15' : 'border-umurage-border opacity-60')}>{a}{pick && right && <Check size={18} className="text-green-400" />}{pick === a && !right && <X size={18} className="text-red-400" />}</button>); })}</div>
        <div aria-live="polite">{pick && <div className="animate-fade-in mt-5 flex flex-wrap items-center justify-between gap-3"><p className="min-w-0 flex-1 basis-60 text-sm text-umurage-muted">{q.why}</p><button autoFocus className="btn-gold" onClick={() => { setPick(null); setAt(at + 1); }}>{at + 1 < set.length ? 'Next' : 'See your score'}</button></div>}</div>
      </div>
    </div>
  );
};
export default Quiz;
