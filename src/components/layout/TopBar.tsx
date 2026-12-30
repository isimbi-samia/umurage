import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bell, ChevronDown, LogOut, Menu, Moon, Pencil, Search, ShieldCheck, Sun, UserRound } from 'lucide-react';
import { LangCode, useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { useUnreadCount } from '@/hooks/useNotifications';
import { NotificationList } from '@/components/features/NotificationList';
import { Avatar } from '@/components/common/Avatar';
import { setLook, useLook } from '@/lib/theme';
import { cn } from '@/lib/utils';

export const LANGUAGES: { code: LangCode; short: string; name: string }[] = [{ code: 'en', short: 'EN', name: 'English' }, { code: 'rw', short: 'RW', name: 'Ikinyarwanda' }, { code: 'fr', short: 'FR', name: 'Français' }, { code: 'sw', short: 'SW', name: 'Kiswahili' }];

export const LanguagePicker: React.FC<{ className?: string }> = ({ className }) => {
  const { lang, setLang } = useLanguage();
  return (
    <label className={cn('relative inline-flex items-center', className)}><span className="sr-only">Language</span>
      <select value={lang} onChange={e => setLang(e.target.value as LangCode)} className="h-10 cursor-pointer appearance-none rounded-xl bg-transparent pl-2.5 pr-6 text-xs font-semibold text-umurage-muted transition-colors hover:bg-umurage-raised hover:text-umurage-cream focus-visible:outline focus-visible:outline-2">
        {LANGUAGES.map(l => <option key={l.code} value={l.code} title={l.name} className="bg-umurage-card text-umurage-cream">{l.short}</option>)}
      </select><ChevronDown size={12} className="pointer-events-none absolute right-2 text-umurage-subtle" /></label>
  );
};
export const LookButton: React.FC = () => {
  const { shown } = useLook();
  return <button className="btn-icon" aria-label={shown === 'dark' ? 'Use the light look' : 'Use the dark look'} title={shown === 'dark' ? 'Light look' : 'Dark look'} onClick={e => setLook(shown === 'dark' ? 'light' : 'dark', e.currentTarget)}>{shown === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button>;
};

const TopBar: React.FC<{ onMenu: () => void; onSearch: () => void }> = ({ onMenu, onSearch }) => {
  const { user, logout } = useAuth(); const { t } = useLanguage(); const go = useNavigate(); const { pathname, search } = useLocation(); const unread = useUnreadCount();
  const [open, setOpen] = useState<'' | 'bell' | 'me'>(''); const box = useRef<HTMLDivElement>(null);
  useEffect(() => setOpen(''), [pathname, search]);
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(''); }, key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen('');
    document.addEventListener('pointerdown', out); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', out); document.removeEventListener('keydown', key); };
  }, [open]);
  const row = 'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-umurage-muted transition-colors hover:bg-umurage-raised hover:text-umurage-cream';
  const panel = 'animate-fade-in absolute right-0 top-[calc(100%+8px)] rounded-2xl border border-umurage-border bg-umurage-card p-2 shadow-lift';
  return (
    <header className="fixed inset-x-0 top-0 z-40 flex h-16 items-center gap-2 border-b border-umurage-border bg-umurage-surface/90 px-3 backdrop-blur-md sm:px-5 lg:left-64">
      <button onClick={onMenu} className="btn-icon lg:hidden" aria-label="Open the menu"><Menu size={20} /></button>
      <Link to="/" className="font-cinzel text-[15px] font-bold text-umurage-gold lg:hidden">Umurage</Link>
      <button onClick={onSearch} className="ml-1 hidden h-10 w-full max-w-md items-center gap-3 rounded-xl border border-umurage-border bg-umurage-card px-3.5 text-sm text-umurage-subtle transition-colors hover:border-umurage-gold/40 sm:flex">
        <Search size={16} /><span className="flex-1 truncate text-left">{t('search.placeholder')}</span><kbd className="hidden rounded-md border border-umurage-border px-1.5 text-2xs md:block">/</kbd></button>
      <div className="ml-auto flex items-center gap-0.5" ref={box}>
        <button onClick={onSearch} className="btn-icon sm:hidden" aria-label={t('nav.search')}><Search size={19} /></button>
        <LanguagePicker className="hidden sm:inline-flex" /><LookButton />
        {user && <>
          <div className="relative">
            <button className="btn-icon" aria-expanded={open === 'bell'} aria-label={unread ? `${t('notif.title')}: ${unread} new` : t('notif.title')} onClick={() => (window.innerWidth < 640 ? go('/notifications') : setOpen(o => (o === 'bell' ? '' : 'bell')))}><Bell size={18} />
              {unread > 0 && <span className="absolute right-1 top-1 min-w-[17px] rounded-full bg-umurage-strong px-1 text-center text-2xs font-bold leading-[17px] text-umurage-ongold">{unread > 9 ? '9+' : unread}</span>}</button>
            {open === 'bell' && <div className={cn(panel, 'w-96')}><NotificationList compact onOpen={() => setOpen('')} /><Link to="/notifications" className="mt-1 block rounded-xl py-2.5 text-center text-sm font-medium text-umurage-gold hover:bg-umurage-raised">See all</Link></div>}
          </div>
          <div className="relative ml-1">
            <button onClick={() => setOpen(o => (o === 'me' ? '' : 'me'))} aria-expanded={open === 'me'} aria-label="Your menu" className="flex items-center gap-1.5 rounded-xl p-1 transition-colors hover:bg-umurage-raised"><Avatar src={user.avatarUrl} name={user.name} size={34} /><ChevronDown size={14} className={cn('hidden text-umurage-subtle transition-transform duration-300 sm:block', open === 'me' && 'rotate-180')} /></button>
            {open === 'me' && <div className={cn(panel, 'w-60')}>
              <div className="border-b border-umurage-border px-3 pb-3 pt-1"><p className="truncate text-sm font-semibold">{user.name}</p><p className="truncate text-xs text-umurage-muted">@{user.username}</p></div>
              <div className="pt-1"><Link to="/profile" className={row}><UserRound size={16} /> {t('nav.profile')}</Link><Link to="/profile/edit" className={row}><Pencil size={16} /> Edit profile</Link>{!user.verified && <Link to="/verification" className={row}><ShieldCheck size={16} /> {t('nav.verify')}</Link>}
                <div className="px-3 py-1 sm:hidden"><LanguagePicker className="-ml-2.5" /></div>
                <button className={cn(row, '!text-red-400')} onClick={() => logout()}><LogOut size={16} /> {t('auth.logout')}</button></div>
            </div>}
          </div>
        </>}
      </div>
    </header>
  );
};
export default TopBar;
