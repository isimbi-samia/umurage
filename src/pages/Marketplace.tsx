import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Clock, Heart, MapPin, MessageCircle, Pencil, Plus, SearchX, Share2, ShoppingBag, Store, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { keepWishes, Product, readWishes, useMyShop, useProducts } from '@/hooks/useMarket';
import { startChat } from '@/hooks/useMessages';
import { db } from '@/lib/db';
import { money, share } from '@/lib/format';
import { Tabs } from '@/components/common/Glide';
import SearchBox from '@/components/common/SearchBox';
import { Buy, EditProduct, OpenShop, Pic } from '@/components/market/Forms';
import Orders from '@/components/market/Orders';
import { CardSkeleton, Confirm, EmptyState, ErrorState, Modal, PageHeader, Repeat } from '@/components/common/Page';
import { cn } from '@/lib/utils';

type View = 'shop' | 'saved' | 'orders' | 'mine';
const Marketplace: React.FC = () => {
  const { t } = useLanguage(); const { user } = useAuth(); const go = useNavigate(); const qc = useQueryClient(); const [params, setParams] = useSearchParams();
  const view = (['saved', 'orders', 'mine'].includes(params.get('view') || '') ? params.get('view') : 'shop') as View, id = params.get('product'); const here: Record<string, string> = view === 'shop' ? {} : { view };
  const { data = [], isLoading, error, refetch } = useProducts(); const shop = useMyShop(); const seller = shop.data?.status === 'approved'; const p = id ? data.find(x => x.id === id) : undefined;
  const [find, setFind] = useState(''), [kind, setKind] = useState('All'), [sort, setSort] = useState('new'), [wish, setWish] = useState(readWishes);
  const [buy, setBuy] = useState<Product | null>(null), [open, setOpen] = useState(false), [edit, setEdit] = useState<Product | 'new' | null>(null), [ask, setAsk] = useState<Product | null>(null);
  const flip = (x: string) => setWish(w => { const n = w.includes(x) ? w.filter(i => i !== x) : [...w, x]; keepWishes(n); return n; });
  const del = useMutation({ mutationFn: async (x: string) => { const { error } = await db.from('marketplace_products').delete().eq('id', x); if (error) throw new Error(error.message); }, onSuccess: () => { qc.invalidateQueries({ queryKey: ['products'] }); setAsk(null); toast.success('Product removed.'); }, onError: (e: Error) => toast.error(e.message) });
  const kinds = useMemo(() => ['All', ...new Set(data.map(x => x.category))], [data]); const x = find.toLowerCase(), narrowed = !!x || kind !== 'All';
  const list = data.filter(i => (view === 'mine' ? i.seller_id === user!.id : view === 'saved' ? wish.includes(i.id) : true) && (kind === 'All' || i.category === kind) && (!x || [i.title, i.description, i.category, i.shop?.business_name].some(v => v?.toLowerCase().includes(x)))).sort((a, b) => (sort === 'low' ? a.price - b.price : sort === 'high' ? b.price - a.price : 0));
  const heart = (i: Product, cls = '') => <button aria-pressed={wish.includes(i.id)} aria-label={wish.includes(i.id) ? 'Remove from saved' : 'Save for later'} onClick={() => flip(i.id)} className={cn('flex h-10 w-10 items-center justify-center rounded-full transition active:scale-90', cls)}><Heart size={18} fill={wish.includes(i.id) ? 'currentColor' : 'none'} /></button>;
  const ask1 = async (to: string) => { try { go(`/messages?chat=${await startChat(to)}`); } catch (e) { toast.error((e as Error).message); } };
  return (
    <div className="animate-fade-in">
      <PageHeader icon={<ShoppingBag size={24} />} title={t('nav.marketplace')} text="Baskets, imigongo, instruments and more, from the people who make them."
        actions={seller ? <button className="btn-gold" onClick={() => setEdit('new')}><Plus size={17} /> Add a product</button> : !shop.data && !shop.isLoading ? <button className="btn-outline-gold" onClick={() => setOpen(true)}><Store size={17} /> Open a shop</button> : undefined} />
      {shop.data?.status === 'pending' && <p className="mb-4 flex items-center gap-2.5 rounded-2xl border border-umurage-gold/30 bg-umurage-gold/10 px-4 py-3 text-sm"><Clock size={16} className="flex-shrink-0 text-umurage-gold" /> {shop.data.business_name} is waiting to be checked. You'll get a notification.</p>}
      {shop.data?.status === 'rejected' && <p className="mb-4 rounded-2xl border border-umurage-border bg-umurage-surface px-4 py-3 text-sm text-umurage-muted">{shop.data.business_name} wasn't approved. The reason is in your notifications.</p>}
      <Tabs<View> label="Show" value={view} onChange={v => setParams(v === 'shop' ? {} : { view: v })} className="mb-4" items={[{ key: 'shop', label: 'Shop' }, { key: 'saved', label: 'Saved', count: data.filter(i => wish.includes(i.id)).length }, { key: 'orders', label: 'Orders' }, ...(seller ? [{ key: 'mine' as const, label: 'My products' }] : [])]} />
      {view === 'orders' ? <Orders key={String(seller)} selling={seller} /> : <>
        <div className="mb-5 space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row"><SearchBox value={find} onChange={setFind} label="Search the marketplace" className="flex-1" wait={120} /><select aria-label="Order" value={sort} onChange={e => setSort(e.target.value)} className="field cursor-pointer sm:!w-48"><option value="new">Newest first</option><option value="low">Lowest price</option><option value="high">Highest price</option></select></div>
          {kinds.length > 2 && <Tabs label="Kind" value={kind} onChange={setKind} size="sm" items={kinds.map(k => ({ key: k, label: k }))} />}
        </div>
        {isLoading ? <Repeat n={8} className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4"><CardSkeleton /></Repeat> : error ? <ErrorState error={error} onRetry={refetch} />
          : !list.length ? <EmptyState icon={narrowed ? <SearchX size={24} /> : view === 'saved' ? <Heart size={24} /> : <ShoppingBag size={24} />} title={narrowed ? 'Nothing matches' : view === 'saved' ? 'Nothing saved yet' : view === 'mine' ? 'Your shop is empty' : 'Nothing is for sale yet'} text={view === 'shop' && !narrowed && !seller ? 'Do you make baskets, imigongo or clothes? Open the first shop.' : undefined}
            action={narrowed ? <button className="btn-outline-gold" onClick={() => { setFind(''); setKind('All'); }}>Show everything</button> : seller && view !== 'saved' ? <button className="btn-gold" onClick={() => setEdit('new')}>Add a product</button> : undefined} />
            : <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">{list.map(i => (
              <article key={i.id} className="umurage-card card-link group relative flex animate-fade-in flex-col overflow-hidden">
                <Link to={`/marketplace?${new URLSearchParams({ ...here, product: i.id })}`} className="flex flex-1 flex-col"><Pic src={i.image_url} className="aspect-square" />
                  <span className="flex flex-1 flex-col p-3"><span className="line-clamp-2 text-sm font-semibold leading-snug group-hover:text-umurage-gold">{i.title}</span><span className="mt-0.5 truncate text-xs text-umurage-subtle">{i.shop?.business_name}</span><span className="mt-auto pt-2 font-bold text-umurage-gold">{money(i.price, i.currency)}</span>{i.stock_count < 1 ? <span className="text-xs text-red-400">Sold out</span> : i.stock_count < 4 && <span className="text-xs text-umurage-muted">Only {i.stock_count} left</span>}</span></Link>
                {view === 'mine' ? <span className="flex border-t border-umurage-border p-1"><button className="btn-quiet flex-1 !px-2 text-xs" onClick={() => setEdit(i)}><Pencil size={14} /> Edit</button><button className="btn-icon hover:!text-red-400" aria-label={`Remove ${i.title}`} onClick={() => setAsk(i)}><Trash2 size={15} /></button></span> : heart(i, 'absolute right-2 top-2 bg-black/45 text-white')}
              </article>))}</div>}
      </>}
      {id && !isLoading && !error && !buy && !edit && (p ? (
        <Modal wide onClose={() => setParams(here)}>
          <div className="grid gap-5 sm:grid-cols-2"><Pic src={p.image_url} alt={p.title} className="aspect-square rounded-2xl" />
            <div className="flex flex-col"><span className="type-badge w-fit">{p.category}</span><h2 className="mt-2 text-2xl font-bold leading-tight">{p.title}</h2><p className="mt-1 text-xl font-bold text-umurage-gold">{money(p.price, p.currency)}</p>
              <Link to={`/profile?user=${p.seller_id}`} className="mt-3 flex items-center gap-2 text-sm hover:text-umurage-gold"><Store size={16} /> {p.shop?.business_name || 'The seller'}</Link>
              {p.shop && (p.shop.city || p.shop.district) && <p className="mt-1 flex items-center gap-2 text-sm text-umurage-muted"><MapPin size={16} /> {[...new Set([p.shop.city, p.shop.district].filter(Boolean))].join(', ')}</p>}
              {p.description && <p className="mt-4 whitespace-pre-line break-words text-sm leading-relaxed text-umurage-muted">{p.description}</p>}
              <div className="mt-auto pt-6">
                {p.seller_id === user!.id ? <button className="btn-outline-gold w-full" onClick={() => setEdit(p)}><Pencil size={16} /> Edit</button> : <><button className="btn-gold w-full !min-h-[46px]" disabled={p.stock_count < 1} onClick={() => setBuy(p)}>{p.stock_count < 1 ? 'Sold out' : 'Order'}</button><p className="mt-1.5 text-center text-xs text-umurage-subtle">You pay when it's delivered.</p></>}
                <div className="mt-2 flex justify-center">{p.seller_id !== user!.id && <button className="btn-quiet" onClick={() => ask1(p.seller_id)}><MessageCircle size={16} /> Ask the seller</button>}<button className="btn-quiet" onClick={async () => { if (await share(`/marketplace?product=${p.id}`, p.title) === 'copied') toast.success('Link copied.'); }}><Share2 size={16} /> Share</button>{heart(p, 'text-umurage-gold')}</div>
              </div></div></div>
        </Modal>) : <Modal onClose={() => setParams(here)}><EmptyState icon={<SearchX size={24} />} title="This product is no longer for sale" className="!border-0 !shadow-none" /></Modal>)}
      {buy && <Buy p={buy} onClose={() => setBuy(null)} onDone={() => { setBuy(null); setParams({ view: 'orders' }); }} />}
      {open && <OpenShop onClose={() => setOpen(false)} />}
      {edit && <EditProduct p={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
      {ask && <Confirm title={`Remove ${ask.title}?`} text="Orders already placed stay as they are." yes="Remove" busy={del.isPending} onClose={() => setAsk(null)} onYes={() => del.mutate(ask.id)} />}
    </div>
  );
};
export default Marketplace;
