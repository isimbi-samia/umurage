import React from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useMarkAllRead, useUnreadCount } from '@/hooks/useNotifications';
import { useLanguage } from '@/contexts/LanguageContext';
import { NotificationList } from '@/components/features/NotificationList';
import { PageHeader } from '@/components/common/Page';

const Notifications: React.FC = () => {
  const { t } = useLanguage(); const unread = useUnreadCount(), all = useMarkAllRead();
  return (
    <div className="animate-fade-in">
      <PageHeader icon={<Bell size={24} />} title={t('notif.title')} actions={unread > 0 && <button className="btn-outline-gold" onClick={() => all.mutate()}><CheckCheck size={16} /> {t('notif.markAllRead')}</button>} />
      <NotificationList />
    </div>
  );
};
export default Notifications;
