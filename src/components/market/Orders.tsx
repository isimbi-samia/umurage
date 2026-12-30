import React, { useState } from 'react';
import { Loader2, Package, Phone } from 'lucide-react';
import { Order, useOrders, useOrderStatus } from '@/hooks/useMarket';
import { money, timeAgo } from '@/lib/format';
import { Tabs } from '@/components/common/Glide';
import { Confirm, EmptyState, ErrorState, Repeat, RowSkeleton } from '@/components/common/Page';
import { Pic } from './Forms';
import { cn } from '@/lib/utils';

const STATE: Record<Order['status'], [string, string]> = {
  pending: ['Waiting for the seller', 'bg-umurage-raised text-umurage-muted'], confirmed: ['Confirmed', 'bg-blue-900/20 text-blue-300'], on_the_way: ['On the way', 'bg-purple-900/20 text-purple-300'],
  delivered: ['Delivered', 'bg-green-900/20 text-green-300'], cancelled: ['Cancelled', 'bg-red-900/20 text-red-300'],
};
const NEXT: Partial<Record<Order['status'], [string, string]>> = { pending: ['confirmed', 'Confirm order'], confirmed: ['on_the_way', 'It\'s on the way'], on_the_way: ['delivered', 'Delivered and paid'] };

const Orders: React.FC<{ selling: boolean }> = ({ selling }) => {
  const { data, isLoading, error, refetch } = useOrders(); const move = useOrderStatus(); const [ask, setAsk] = useState<Order | null>(null); const [side, setSide] = useState<'bought' | 'sold'>(selling ? 'sold' : 'bought');
  if (isLoading) return <Repeat n={3}><RowSkeleton /></Repeat>;
  if (error || !data) return <ErrorState error={error} onRetry={refetch} />;
  const list = data[side];
  return (
    <div className="mx-auto max-w-3xl">
      {(selling || data.sold.length > 0) && <Tabs<"bought" | "sold"> label="Orders" className="mb-4" value={side} onChange={setSide} size="sm" items={[{ key: 'sold', label: 'To deliver', count: data.sold.filter(o => o.status !== 'delivered' && o.status !== 'cancelled').length }, { key: 'bought', label: 'I bought' }]} />}
      {!list.length ? <EmptyState icon={<Package size={24} />} title={side === 'sold' ? 'No orders to deliver' : 'You haven\'t ordered anything yet'} /> : (
        <ul className="space-y-3">{list.map(o => {
          const [say, tone] = STATE[o.status], next = side === 'sold' ? NEXT[o.status] : undefined, stop = o.status === 'pending' || (side === 'sold' && o.status === 'confirmed'); const busy = move.isPending && move.variables?.order_id === o.id;
          return (
            <li key={o.id} className="umurage-card animate-fade-in p-4">
              <div className="flex gap-3.5"><Pic src={o.image_url} className="h-16 w-16 flex-shrink-0 rounded-xl" /><div className="min-w-0 flex-1"><p className="font-semibold leading-snug">{o.quantity > 1 && `${o.quantity} × `}{o.title}</p><p className="text-sm text-umurage-muted">{money(o.total_amount, o.currency)} · {timeAgo(o.created_at)}</p><span className={cn('mt-1.5 inline-block rounded-lg px-2 py-0.5 text-xs font-medium', tone)}>{say}</span></div></div>
              {o.status !== 'cancelled' && <div className="mt-3 rounded-xl bg-umurage-surface p-3 text-sm">
                {side === 'sold' ? <><p className="font-medium">{o.buyer_name}</p><p className="text-umurage-muted">{o.delivery_address}, {o.city}, {o.district}</p>{o.delivery_instructions && <p className="mt-1 text-umurage-muted">"{o.delivery_instructions}"</p>}</> : <p className="font-medium">{o.shop}</p>}
                {o.phone && <a href={`tel:${o.phone.replace(/[^\d+]/g, '')}`} className="mt-1 inline-flex items-center gap-1.5 text-umurage-gold"><Phone size={14} /> {o.phone}</a>}</div>}
              {(next || stop) && <div className="mt-3 flex justify-end gap-2">{stop && <button className="btn-quiet" disabled={busy} onClick={() => setAsk(o)}>Cancel order</button>}{next && <button className="btn-gold" disabled={busy} onClick={() => move.mutate({ order_id: o.id, status: next[0] })}>{busy && <Loader2 size={16} className="animate-spin" />} {next[1]}</button>}</div>}
            </li>);
        })}</ul>)}
      {ask && <Confirm title="Cancel this order?" text={side === 'sold' ? 'The buyer will be told.' : 'The seller will be told.'} yes="Cancel order" busy={move.isPending} onClose={() => setAsk(null)} onYes={() => move.mutate({ order_id: ask.id, status: 'cancelled' }, { onSettled: () => setAsk(null) })} />}
    </div>
  );
};
export default Orders;
