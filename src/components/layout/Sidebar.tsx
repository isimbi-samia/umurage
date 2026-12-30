import React, { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Download, Plus, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useUnreadMessages } from '@/hooks/useNotifications';
import { GlideBox } from '@/components/common/Glide';
import { NAV, prefetch } from '@/routes';
import { BASE } from '@/lib/api';
import { cn } from '@/lib/utils';

export const Brand: React.FC<{ small?: boolean }> = ({ small }) => (
  <span className="flex items-center gap-3">
    <img src={`${BASE}img/logo-128.webp`} alt="" width={38} height={38} className="h-[38px] w-[38px] rounded-xl border border-umurage-gold/30 object-cover" />
    <span className={cn('min-w-0', small && 'hidden')}><span className="block font-cinzel text-[15px] font-bold leading-tight tracking-wide text-umurage-gold">Umurage Hub</span><span className="block text-2xs text-umurage-subtle">Preserve. Connect. Celebrate.</span></span>
  </span>
);

const Sidebar: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const { user } = useAuth(); const { t } = useLanguage(); const { pathname } = useLocation(); const unread = useUnreadMessages();
  const [install, setInstall] = useState<any>(() => (window as any).__installPrompt);
  useEffect(() => { const f = () => setInstall((window as any).__installPrompt); window.addEventListener('umurage-can-install', f); return () => window.removeEventListener('umurage-can-install', f); }, []);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); document.addEventListener('keydown', key); const old = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = old; };
  }, [open, onClose]);

  return (
    <>
      <div aria-hidden onClick={onClose} className={cn('fixed inset-0 z-50 bg-black/60 backdrop-blur-sm transition-opacity duration-300 lg:hidden', open ? 'opacity-100' : 'pointer-events-none opacity-0')} />
      <aside className={cn('fixed inset-y-0 left-0 z-50 flex w-[17rem] flex-col border-r border-umurage-border bg-umurage-surface transition-[transform,visibility] duration-300 ease-smooth lg:visible lg:w-64 lg:translate-x-0', open ? 'visible translate-x-0' : 'invisible -translate-x-full')} aria-label="Main menu">
        <div className="flex h-16 flex-shrink-0 items-center justify-between px-4"><NavLink to="/" aria-label="Umurage Hub, home"><Brand /></NavLink><button className="btn-icon lg:hidden" onClick={onClose} aria-label="Close the menu"><X size={19} /></button></div>
        <div className="divider-imigongo mx-4 flex-shrink-0 opacity-60" />
        <GlideBox as="nav" highlight="rounded-xl bg-umurage-gold/15 shadow-[inset_3px_0_0_rgb(var(--gold))]" className="scrollbar-hide flex-1 overflow-y-auto px-3 py-3">
          {NAV.map(g => (
            <div key={g.key} className="mb-3 last:mb-0">
              <p className="px-3 pb-1 pt-1 text-2xs font-semibold text-umurage-subtle">{t(g.key)}</p>
              {g.items.filter(i => !i.admin || user?.isAdmin).map(i => {
                const on = i.path === '/' ? pathname === '/' || pathname.startsWith('/post/') : pathname.startsWith(i.path);
                return (
                  <NavLink key={i.path} to={i.path} data-on={on} onClick={onClose} onPointerEnter={() => prefetch(i.path)} onFocus={() => prefetch(i.path)}
                    className={cn('flex min-h-[42px] items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors duration-200', on ? 'text-umurage-gold' : 'text-umurage-muted hover:bg-umurage-raised/60 hover:text-umurage-cream')}>
                    <i.icon size={18} className="flex-shrink-0" /><span className="flex-1 truncate">{t(i.key)}</span>
                    {i.badge === 'messages' && unread > 0 && <span className="rounded-full bg-umurage-strong px-2 text-2xs font-bold text-umurage-ongold">{unread > 99 ? '99+' : unread}</span>}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </GlideBox>
        <div className="safe-b space-y-2 border-t border-umurage-border p-3">
          <NavLink to="/upload" onClick={onClose} onPointerEnter={() => prefetch('/upload')} className="btn-gold w-full"><Plus size={17} /> {t('nav.upload')}</NavLink>
          {install && <button className="btn-quiet w-full" onClick={async () => { install.prompt(); await install.userChoice; (window as any).__installPrompt = null; setInstall(null); }}><Download size={16} /> Install the app</button>}
        </div>
      </aside>
    </>
  );
};
export default Sidebar;
