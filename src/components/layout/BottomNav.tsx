import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BookOpen, Home, Menu, MessageCircle, Plus } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useUnreadMessages } from '@/hooks/useNotifications';
import { GlideBox } from '@/components/common/Glide';
import { prefetch } from '@/routes';
import { cn } from '@/lib/utils';

/** The bar at the bottom of a phone: the pages people open most, within reach of a thumb. */
const BottomNav: React.FC<{ onMenu: () => void }> = ({ onMenu }) => {
  const { t } = useLanguage(); const { pathname, search } = useLocation(); const unread = useUnreadMessages();
  if (pathname === '/messages' && search.includes('chat=')) return null;   // the typing box needs the room
  const item = (path: string, Icon: React.ElementType, label: string, badge = 0) => {
    const on = path === '/' ? pathname === '/' : pathname.startsWith(path);
    return (
      <Link key={path} to={path} data-on={on} aria-current={on ? 'page' : undefined} onPointerDown={() => prefetch(path)} className={cn('flex h-[52px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-2xs font-medium transition-colors duration-300', on ? 'text-umurage-gold' : 'text-umurage-muted')}>
        <span className="relative"><Icon size={21} />{badge > 0 && <span className="absolute -right-2.5 -top-1.5 min-w-[17px] rounded-full bg-umurage-strong px-1 text-center text-2xs font-bold leading-[17px] text-umurage-ongold">{badge > 9 ? '9+' : badge}</span>}</span>
        <span className="max-w-[72px] truncate">{label}</span>
      </Link>
    );
  };
  return (
    <GlideBox as="nav" aria-label="Quick menu" highlight="rounded-2xl bg-umurage-gold/15" className="safe-b fixed inset-x-0 bottom-0 z-40 flex items-center gap-1 border-t border-umurage-border bg-umurage-surface/95 px-2 pt-1 backdrop-blur-md lg:hidden" style={{ position: 'fixed' }}>
      {item('/', Home, t('nav.home'))}
      {item('/library', BookOpen, t('nav.library'))}
      <Link to="/upload" aria-label={t('nav.upload')} onPointerDown={() => prefetch('/upload')} className="mx-1 flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-umurage-strong text-umurage-ongold shadow-lift transition-transform active:scale-95"><Plus size={24} /></Link>
      {item('/messages', MessageCircle, t('nav.messages'), unread)}
      <button onClick={onMenu} className="flex h-[52px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-2xs font-medium text-umurage-muted"><Menu size={21} />{t('nav.more')}</button>
    </GlideBox>
  );
};
export default BottomNav;
