import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2, Minus, Plus, ShoppingBag } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import type { Product } from '@/hooks/useMarket';
import { api } from '@/lib/api';
import { db } from '@/lib/db';
import { CRAFTS, DISTRICTS } from '@/lib/lists';
import { uploadFile } from '@/lib/uploadMedia';
import { money } from '@/lib/format';
import { Area, Choice, Field } from '@/components/common/Field';
import FilePick from '@/components/common/FilePick';
import { Modal, Picture } from '@/components/common/Page';
import { cn } from '@/lib/utils';

const Alert: React.FC<{ e: unknown }> = ({ e }) => (e ? <p role="alert" className="rounded-xl border border-red-500/40 bg-red-900/15 px-3.5 py-2.5 text-sm text-red-400">{(e as Error).message}</p> : null);
/** A product's picture, or a woven pattern when it has none. */
export const Pic: React.FC<{ src: string | null; alt?: string; className?: string }> = ({ src, alt = '', className }) => (src ? <Picture src={src} alt={alt} className={className} /> : <span className={cn('imigongo flex items-center justify-center text-umurage-gold/70', className)}><ShoppingBag size={28} /></span>);

export const Buy: React.FC<{ p: Product; onClose: () => void; onDone: () => void }> = ({ p, onClose, onDone }) => {
  const { user } = useAuth(); const qc = useQueryClient(); const [n, setN] = useState(1);
  const [f, setF] = useState({ buyer_name: user!.name, phone: user!.phone || '', delivery_address: '', district: 'Gasabo', city: 'Kigali', delivery_instructions: '' }); const set = (k: keyof typeof f) => (v: string) => setF(o => ({ ...o, [k]: v }));
  const buy = useMutation({ mutationFn: () => api('market.php', { do: 'order', product_id: p.id, quantity: n, ...f, email: user!.email }), onSuccess: () => { for (const k of ['orders', 'products']) qc.invalidateQueries({ queryKey: [k] }); toast.success('Your order is with the seller.'); onDone(); } });
  return (
    <Modal onClose={onClose} title="Your order" busy={buy.isPending} footer={<div className="flex w-full items-center justify-between gap-3"><p><span className="block text-xs text-umurage-muted">Total, paid on delivery</span><span className="text-lg font-bold">{money(p.price * n, p.currency)}</span></p><button className="btn-gold" form="buy" disabled={buy.isPending}>{buy.isPending && <Loader2 size={16} className="animate-spin" />} Place order</button></div>}>
      <form id="buy" className="space-y-5" onSubmit={e => { e.preventDefault(); buy.mutate(); }}>
        <div className="flex items-center gap-3 rounded-2xl bg-umurage-surface p-3"><Pic src={p.image_url} className="h-16 w-16 flex-shrink-0 rounded-xl" /><div className="min-w-0 flex-1"><p className="truncate font-semibold">{p.title}</p><p className="text-sm text-umurage-muted">{money(p.price, p.currency)}</p></div>
          <div className="flex items-center"><button type="button" className="btn-icon" aria-label="One less" disabled={n < 2} onClick={() => setN(n - 1)}><Minus size={16} /></button><span className="w-7 text-center font-semibold tabular-nums" aria-live="polite">{n}</span><button type="button" className="btn-icon" aria-label="One more" disabled={n >= p.stock_count} onClick={() => setN(n + 1)}><Plus size={16} /></button></div></div>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Your name" value={f.buyer_name} onChange={set('buyer_name')} required autoComplete="name" /><Field label="Phone for the delivery" type="tel" value={f.phone} onChange={set('phone')} required autoComplete="tel" placeholder="078..." /></div>
        <Field label="Where to bring it" value={f.delivery_address} onChange={set('delivery_address')} required maxLength={300} placeholder="Street, building or a known place nearby" />
        <div className="grid grid-cols-2 gap-4"><Choice label="District" value={f.district} onChange={set('district')} options={DISTRICTS} /><Field label="City or town" value={f.city} onChange={set('city')} required /></div>
        <Field label="Anything the seller should know" value={f.delivery_instructions} onChange={set('delivery_instructions')} maxLength={500} />
        <p className="text-xs text-umurage-subtle">The seller sees your name, phone number and address so they can deliver.</p><Alert e={buy.error} />
      </form>
    </Modal>
  );
};

export const OpenShop: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { user } = useAuth(); const qc = useQueryClient(); const [f, setF] = useState({ business_name: '', phone: user!.phone || '', email: user!.email, district: 'Gasabo', city: 'Kigali', description: '' }); const set = (k: keyof typeof f) => (v: string) => setF(o => ({ ...o, [k]: v }));
  const go = useMutation({ mutationFn: async () => { const { error } = await db.from('sellers').insert(f); if (error) throw new Error(error.message); }, onSuccess: () => { qc.invalidateQueries({ queryKey: ['my-shop'] }); toast.success('Thank you. Your request will be checked.'); onClose(); } });
  return (
    <Modal onClose={onClose} title="Open a shop" text="An administrator checks each new shop before it can sell." busy={go.isPending} footer={<><button className="btn-quiet" onClick={onClose}>Cancel</button><button className="btn-gold" form="shop" disabled={go.isPending}>{go.isPending && <Loader2 size={16} className="animate-spin" />} Send request</button></>}>
      <form id="shop" className="space-y-5" onSubmit={e => { e.preventDefault(); go.mutate(); }}>
        <Field label="Shop or artisan name" value={f.business_name} onChange={set('business_name')} required maxLength={160} />
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Phone" type="tel" value={f.phone} onChange={set('phone')} required hint="Buyers see it after they order." /><Field label="Email" type="email" value={f.email} onChange={set('email')} /></div>
        <div className="grid grid-cols-2 gap-4"><Choice label="District" value={f.district} onChange={set('district')} options={DISTRICTS} /><Field label="City or town" value={f.city} onChange={set('city')} /></div>
        <Area label="What you make or sell" value={f.description} onChange={set('description')} maxLength={2000} required /><Alert e={go.error} />
      </form>
    </Modal>
  );
};

export const EditProduct: React.FC<{ p: Product | null; onClose: () => void }> = ({ p, onClose }) => {
  const qc = useQueryClient(); const [pic, setPic] = useState<File | null>(null);
  const [f, setF] = useState({ title: p?.title || '', description: p?.description || '', category: p?.category || CRAFTS[0], price: p ? String(p.price) : '', stock_count: p ? String(p.stock_count) : '1' }); const set = (k: keyof typeof f) => (v: string) => setF(o => ({ ...o, [k]: v }));
  const save = useMutation({
    mutationFn: async () => { const v: Record<string, unknown> = { title: f.title.trim(), description: f.description.trim() || null, category: f.category, price: Number(f.price), stock_count: Number(f.stock_count) }; if (pic) v.image_url = await uploadFile(pic); const { error } = p ? await db.from('marketplace_products').update(v).eq('id', p.id) : await db.from('marketplace_products').insert(v); if (error) throw new Error(error.message); },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['products'] }); toast.success(p ? 'Saved.' : 'Your product is in the shop.'); onClose(); },
  });
  return (
    <Modal onClose={onClose} title={p ? 'Edit product' : 'Add a product'} busy={save.isPending} footer={<><button className="btn-quiet" onClick={onClose}>Cancel</button><button className="btn-gold" form="product" disabled={save.isPending}>{save.isPending && <Loader2 size={16} className="animate-spin" />} Save</button></>}>
      <form id="product" className="space-y-5" onSubmit={e => { e.preventDefault(); save.mutate(); }}>
        {p?.image_url && !pic && <Pic src={p.image_url} className="h-40 rounded-2xl" />}
        <FilePick file={pic} accept="image/*" label={p?.image_url ? 'Choose another picture' : 'Choose a picture'} onPick={x => { if (x && !x.type.startsWith('image/')) toast.error('Choose a picture.'); else setPic(x); }} />
        <Field label="Name" value={f.title} onChange={set('title')} required maxLength={200} />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3"><Field label="Price (RWF)" type="number" min={0} value={f.price} onChange={set('price')} required inputMode="numeric" /><Field label="In stock" type="number" min={0} value={f.stock_count} onChange={set('stock_count')} required inputMode="numeric" /><Choice label="Kind" value={f.category} onChange={set('category')} options={CRAFTS.includes(f.category) ? CRAFTS : [f.category, ...CRAFTS]} className="col-span-2 sm:col-span-1" /></div>
        <Area label="About it" value={f.description} onChange={set('description')} maxLength={5000} placeholder="How it's made, what the pattern means, its size" /><Alert e={save.error} />
      </form>
    </Modal>
  );
};
