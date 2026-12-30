import React, { useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

/**
 * A group of buttons with one highlight that slides to the chosen one, as in StockMS.
 * Mark the chosen button with data-on={true}; the highlight follows it by itself.
 */
export const GlideBox: React.FC<React.HTMLAttributes<HTMLDivElement> & { highlight?: string; as?: 'div' | 'nav' }> = ({ children, className, highlight = 'rounded-lg bg-umurage-raised', as: Tag = 'div', ...rest }) => {
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [still, setStill] = useState(true);   // the first time it simply appears

  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    const place = () => {
      const on = el.querySelector<HTMLElement>('[data-on="true"]');
      if (!on || !on.offsetWidth) { setAt(null); return; }
      let x = on.offsetLeft, y = on.offsetTop, p = on.offsetParent as HTMLElement | null;
      while (p && p !== el) { x += p.offsetLeft; y += p.offsetTop; p = p.offsetParent as HTMLElement | null; }
      setAt(o => (o && o.x === x && o.y === y && o.w === on.offsetWidth && o.h === on.offsetHeight ? o : { x, y, w: on.offsetWidth, h: on.offsetHeight }));
    };
    place();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place);
    ro?.observe(el);
    const mo = new MutationObserver(place);
    mo.observe(el, { attributes: true, attributeFilter: ['data-on'], subtree: true, childList: true });
    return () => { ro?.disconnect(); mo.disconnect(); };
  }, []);
  useLayoutEffect(() => { if (at && still) { const t = setTimeout(() => setStill(false), 60); return () => clearTimeout(t); } }, [at, still]);

  return (
    <Tag ref={box as any} className={cn('glide-box', className)} {...rest}>
      <span aria-hidden className={cn('glide', highlight)} style={{ width: at?.w ?? 0, height: at?.h ?? 0, transform: `translate(${at?.x ?? 0}px, ${at?.y ?? 0}px)`, opacity: at ? 1 : 0, ...(still ? { transition: 'none' } : {}) }} />
      {children}
    </Tag>
  );
};

/** Tabs or filter chips with the sliding highlight. */
export function Tabs<T extends string>({ items, value, onChange, className, label, size = 'md' }: {
  items: { key: T; label: React.ReactNode; icon?: React.ReactNode; count?: number }[]; value: T; onChange: (k: T) => void; className?: string; label?: string; size?: 'sm' | 'md';
}) {
  return (
    <GlideBox role="tablist" aria-label={label} highlight="rounded-xl bg-umurage-strong shadow-sm" className={cn('scrollbar-hide flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl border border-umurage-border bg-umurage-surface p-1', className)}>
      {items.map(i => (
        <button key={i.key} role="tab" aria-selected={value === i.key} data-on={value === i.key} onClick={e => { onChange(i.key); (e.currentTarget as HTMLElement).scrollIntoView?.({ inline: 'nearest', block: 'nearest', behavior: 'smooth' }); }}
          className={cn('flex flex-shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl font-medium transition-colors duration-300', size === 'sm' ? 'min-h-[34px] px-3 text-xs' : 'min-h-[38px] px-4 text-sm',
            value === i.key ? 'text-umurage-ongold' : 'text-umurage-muted hover:text-umurage-cream')}>
          {i.icon}{i.label}{!!i.count && <span className={cn('rounded-full px-1.5 text-2xs font-semibold', value === i.key ? 'bg-black/15' : 'bg-umurage-raised')}>{i.count}</span>}
        </button>
      ))}
    </GlideBox>
  );
}
