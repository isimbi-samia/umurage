import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, ImageOff, RefreshCw, X } from 'lucide-react';
import { cn } from '@/lib/utils';

/** The top of a page: icon, name, one line about it, and its main button. */
export const PageHeader: React.FC<{ icon?: React.ReactNode; title: React.ReactNode; text?: React.ReactNode; actions?: React.ReactNode; className?: string }> = ({ icon, title, text, actions, className }) => (
  <header className={cn('mb-5 flex flex-wrap items-end justify-between gap-3', className)}>
    <div className="min-w-0">
      <h1 className="flex items-center gap-2.5 font-cinzel text-2xl font-bold leading-tight text-umurage-gold sm:text-3xl">{icon}{title}</h1>
      {text && <p className="mt-1.5 max-w-xl text-sm text-umurage-muted">{text}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </header>
);

export const EmptyState: React.FC<{ icon: React.ReactNode; title: string; text?: React.ReactNode; action?: React.ReactNode; className?: string }> = ({ icon, title, text, action, className }) => (
  <div className={cn('umurage-card animate-fade-in px-6 py-12 text-center', className)}>
    <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-umurage-gold/10 text-umurage-gold">{icon}</div>
    <h3 className="text-base font-semibold text-umurage-cream">{title}</h3>
    {text && <p className="mx-auto mt-1 max-w-sm text-sm text-umurage-muted">{text}</p>}
    {action && <div className="mt-5 flex justify-center gap-2">{action}</div>}
  </div>
);

export const ErrorState: React.FC<{ error?: unknown; onRetry?: () => void; busy?: boolean; title?: string }> = ({ error, onRetry, busy, title = 'This didn\'t load' }) => (
  <div role="alert" className="umurage-card animate-fade-in px-6 py-10 text-center">
    <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-900/20 text-red-400"><AlertCircle size={24} /></div>
    <h3 className="text-base font-semibold text-umurage-cream">{title}</h3>
    <p className="mx-auto mt-1 max-w-md text-sm text-umurage-muted">{(error as Error)?.message || 'Please try again.'}</p>
    {onRetry && <button onClick={onRetry} disabled={busy} className="btn-gold mt-5"><RefreshCw size={15} className={busy ? 'animate-spin' : ''} /> Try again</button>}
  </div>
);

export const Skeleton: React.FC<{ className?: string; style?: React.CSSProperties }> = ({ className, style }) => <div aria-hidden className={cn('skeleton', className)} style={style} />;
export const PostSkeleton = () => (
  <div className="umurage-card p-4"><div className="flex items-center gap-3"><Skeleton className="h-10 w-10 !rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-3 w-32" /><Skeleton className="h-2.5 w-20" /></div></div>
    <Skeleton className="mt-4 h-4 w-3/4" /><Skeleton className="mt-2 h-3 w-full" /><Skeleton className="mt-4 h-52 w-full !rounded-xl" /></div>
);
export const CardSkeleton = () => <div className="umurage-card overflow-hidden"><Skeleton className="h-40 w-full !rounded-none" /><div className="space-y-2 p-4"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-3 w-1/2" /></div></div>;
export const RowSkeleton = () => <div className="flex items-center gap-3 p-3"><Skeleton className="h-11 w-11 !rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-3 w-1/2" /><Skeleton className="h-2.5 w-3/4" /></div></div>;
export const Repeat: React.FC<{ n: number; children: React.ReactNode; className?: string }> = ({ n, children, className }) => <div className={className} aria-busy="true" aria-label="Loading">{Array.from({ length: n }, (_, i) => <React.Fragment key={i}>{children}</React.Fragment>)}</div>;
export const PageSkeleton = () => <div aria-busy="true" aria-label="Loading"><Skeleton className="mb-3 h-8 w-56" /><Skeleton className="mb-6 h-4 w-80 max-w-full" /><Repeat n={2} className="space-y-4"><PostSkeleton /></Repeat></div>;

/** A picture that says so when it can't be shown, instead of leaving an empty dark box. */
export const Picture: React.FC<{ src?: string | null; alt?: string; className?: string; imgClassName?: string; onClick?: () => void; hideIfBroken?: boolean; children?: React.ReactNode }> = ({ src, alt = '', className, imgClassName, hideIfBroken, children, onClick }) => {
  const [state, setState] = useState<'wait' | 'ok' | 'bad'>('wait');
  useEffect(() => setState('wait'), [src]);
  if (!src || (state === 'bad' && hideIfBroken)) return null;
  return (
    <div className={cn('relative overflow-hidden bg-umurage-raised', className)} onClick={onClick}>
      {state === 'bad' ? <div className="flex h-full min-h-[120px] flex-col items-center justify-center gap-2 text-umurage-subtle"><ImageOff size={24} /><span className="text-xs">This picture is no longer available</span></div>
        : <><img src={src} alt={alt} loading="lazy" decoding="async" onLoad={() => setState('ok')} onError={() => setState('bad')} className={cn('h-full w-full object-cover transition-opacity duration-300', state === 'ok' ? 'opacity-100' : 'opacity-0', imgClassName)} />
          {state === 'wait' && <Skeleton className="absolute inset-0 !rounded-none" />}{children}</>}
    </div>
  );
};

/** Long text, cut after a few lines, with a button to open the rest. */
export const ReadMore: React.FC<{ text: string; lines?: number; className?: string }> = ({ text, lines = 4, className }) => {
  const [open, setOpen] = useState(false); const [long, setLong] = useState(text.length > 420);
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => { const el = ref.current; if (el && !open && el.clientHeight) setLong(el.scrollHeight > el.clientHeight + 4); }, [text, open]);
  return (
    <div>
      <p ref={ref} className={cn('whitespace-pre-line break-words text-sm leading-relaxed text-umurage-muted', className)} style={open ? undefined : { display: '-webkit-box', WebkitLineClamp: lines, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{text}</p>
      {long && <button type="button" onClick={e => { e.stopPropagation(); setOpen(o => !o); }} aria-expanded={open} className="mt-1 text-sm font-medium text-umurage-gold hover:underline">{open ? 'Show less' : 'Read more'}</button>}
    </div>
  );
};

/** A window over the page: a sheet from the bottom on phones, centred on computers. Closes with Escape, the X, or a tap outside. */
export const Modal: React.FC<{ open?: boolean; onClose: () => void; title?: React.ReactNode; text?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean; busy?: boolean }> = ({ open = true, onClose, title, text, children, footer, wide, busy }) => {
  const box = useRef<HTMLDivElement>(null); const close = useRef(onClose); close.current = busy ? () => {} : onClose;
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null, old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (!box.current?.contains(document.activeElement)) box.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); close.current(); }
      if (e.key !== 'Tab' || !box.current) return;
      const f = [...box.current.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex="0"]')].filter(x => !(x as any).disabled && x.offsetParent);
      if (!f.length) return;
      if (e.shiftKey && (document.activeElement === f[0] || document.activeElement === box.current)) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    };
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = old; before?.focus?.(); };
  }, [open]);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-4" onClick={e => e.stopPropagation()}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => close.current()} />
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined}
        className={cn('animate-sheet relative flex max-h-[92dvh] w-full flex-col rounded-t-3xl border border-umurage-border bg-umurage-card text-umurage-cream shadow-lift outline-none sm:rounded-3xl', wide ? 'sm:max-w-3xl' : 'sm:max-w-lg')}>
        <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-5">
          <div className="min-w-0">{title && <h2 className="text-lg font-semibold leading-snug">{title}</h2>}{text && <p className="mt-0.5 text-sm text-umurage-muted">{text}</p>}</div>
          <button onClick={() => close.current()} className="btn-icon -mr-2 -mt-2" aria-label="Close"><X size={19} /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">{children}</div>
        {footer && <div className="safe-b flex flex-wrap justify-end gap-2 border-t border-umurage-border px-5 py-3">{footer}</div>}
      </div>
    </div>, document.body);
};

/** Ask before something that can't be undone. */
export const Confirm: React.FC<{ title: string; text?: string; yes?: string; onYes: () => void; onClose: () => void; busy?: boolean }> = ({ title, text, yes = 'Delete', onYes, onClose, busy }) => (
  <Modal onClose={onClose} title={title} text={text} busy={busy} footer={<><button className="btn-quiet" onClick={onClose} disabled={busy}>Cancel</button><button className="btn-gold !bg-red-600 !text-white" onClick={onYes} disabled={busy}>{yes}</button></>}><span /></Modal>
);

export const Toggle: React.FC<{ on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }> = ({ on, onChange, label, disabled }) => (
  <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)} className={cn('relative h-7 w-12 flex-shrink-0 rounded-full transition-colors duration-300 disabled:opacity-50', on ? 'bg-umurage-strong' : 'bg-umurage-border')}>
    <span className={cn('absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow transition-transform duration-300 ease-smooth', on && 'translate-x-5')} />
  </button>
);
