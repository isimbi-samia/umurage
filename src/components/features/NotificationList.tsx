import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AtSign, Bell, BookOpen, CalendarDays, CheckCheck, Heart, MapPin, MessageCircle, Package, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { Notification, notificationLink, useDeleteNotification, useMarkAllRead, useMarkOneRead, useNotifications } from '@/hooks/useNotifications';
import { useLanguage } from '@/contexts/LanguageContext';
import { Avatar } from '@/components/common/Avatar';
import { EmptyState, ErrorState, Repeat, RowSkeleton } from '@/components/common/Page';
import { nameOf, timeAgo, dayLabel } from '@/lib/format';
import { prefetch } from '@/routes';
import { cn } from '@/lib/utils';

const ICONS: Record<string, [React.ElementType, string]> = {
  like: [Heart, 'bg-red-600'], follow: [UserPlus, 'bg-blue-600'], comment: [MessageCircle, 'bg-umurage-strong'], reply: [MessageCircle, 'bg-green-600'], invite: [AtSign, 'bg-purple-600'], post: [BookOpen, 'bg-umurage-strong'],
  event: [CalendarDays, 'bg-green-600'], order: [Package, 'bg-green-600'], verification: [ShieldCheck, 'bg-purple-600'], place: [MapPin, 'bg-green-600'],
};
export const NotificationList: React.FC<{ compact?: boolean; onOpen?: () => void }> = ({ compact, onOpen }) => {
  const { t } = useLanguage(); const go = useNavigate(); const { data = [], isLoading, error, refetch } = useNotifications(compact ? 8 : 60);
  const all = useMarkAllRead(), one = useMarkOneRead(), del = useDeleteNotification();
  const open = (n: Notification) => { if (!n.read) one.mutate(n.id); const to = notificationLink(n); if (to) { go(to); onOpen?.(); } };
  return (
    <div>
      {compact && <div className="flex items-center justify-between px-2 pb-1"><h2 className="text-sm font-semibold">{t('notif.title')}</h2>{data.some(n => !n.read) && <button onClick={() => all.mutate()} className="btn-quiet !min-h-[34px] text-xs"><CheckCheck size={14} /> {t('notif.markAllRead')}</button>}</div>}
      {isLoading ? <Repeat n={compact ? 4 : 7}><RowSkeleton /></Repeat> : error ? <ErrorState error={error} onRetry={refetch} /> : !data.length ? (compact ? <p className="px-4 py-10 text-center text-sm text-umurage-muted">{t('notif.noNotifs')}</p> : <EmptyState icon={<Bell size={24} />} title="You're all caught up" text="Likes, comments, follows and replies will show here." />) : (
        <ul className={cn(compact && 'max-h-[60vh] overflow-y-auto')}>
          {data.map((n, i) => {
            const [Icon, tone] = ICONS[n.type] || [Bell, 'bg-umurage-strong']; const day = dayLabel(n.created_at);
            return (
              <React.Fragment key={n.id}>
                {!compact && (i === 0 || dayLabel(data[i - 1].created_at) !== day) && <li className="px-1 pb-2 pt-5 text-xs font-semibold text-umurage-subtle first:pt-0">{day}</li>}
                <li className={cn('group relative flex items-center rounded-2xl transition-colors hover:bg-umurage-raised', !n.read && 'bg-umurage-gold/[0.07]')}>
                  <button onClick={() => open(n)} onPointerEnter={() => { const to = notificationLink(n); if (to) prefetch(to); }} className="flex min-w-0 flex-1 items-center gap-3 p-3 text-left">
                    <span className="relative flex-shrink-0"><Avatar src={n.author?.avatar_url} name={n.actor_id ? nameOf(n.author) : 'Umurage Hub'} size={42} /><span className={cn('absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-umurage-card text-white', tone)}><Icon size={10} strokeWidth={2.6} /></span></span>
                    <span className="min-w-0 flex-1"><span className={cn('line-clamp-2 text-sm leading-snug', n.read ? 'text-umurage-muted' : 'text-umurage-cream')}>{n.message}</span><span className="text-xs text-umurage-subtle">{timeAgo(n.created_at)}</span></span>
                    {!n.read && <span className="h-2 w-2 flex-shrink-0 rounded-full bg-umurage-strong" aria-label="New" />}
                  </button>
                  {!compact && <button onClick={() => del.mutate(n.id)} className="btn-icon mr-1 opacity-60 transition-opacity hover:!text-red-400 hover:opacity-100 focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100" aria-label="Remove"><Trash2 size={15} /></button>}
                </li>
              </React.Fragment>
            );
          })}
        </ul>
      )}
    </div>
  );
};
