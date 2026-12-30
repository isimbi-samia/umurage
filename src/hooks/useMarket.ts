import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { api, withMedia } from '@/lib/api';
import { db } from '@/lib/db';

export interface Product { id: string; seller_id: string; title: string; description: string | null; category: string; price: number; currency: string; stock_count: number; image_url: string | null; location: string | null; available: boolean; is_featured: boolean; created_at: string; shop?: Shop }
export interface Shop { user_id: string; business_name: string; district: string; city: string; description: string | null }
export interface Seller { id: string; business_name: string; status: 'pending' | 'approved' | 'rejected' }
export interface Order { id: string; title: string; quantity: number; unit_price: number; total_amount: number; currency: string; status: 'pending' | 'confirmed' | 'on_the_way' | 'delivered' | 'cancelled'; image_url: string | null; created_at: string; shop: string | null; buyer_name: string; delivery_address: string; district: string; city: string; delivery_instructions: string | null; phone: string }

export function useProducts() {
  return useQuery<Product[]>({
    queryKey: ['products'], staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await db.from<Product>('marketplace_products').select().order('is_featured', { ascending: false }).order('created_at', { ascending: false }).limit(300);
      if (error) throw new Error(error.message);
      if (!data.length) return [];
      const s = await db.from<Shop>('public_sellers').select().in('user_id', [...new Set(data.map(p => p.seller_id))]);
      const m = new Map((s.data || []).map(x => [x.user_id, x]));
      return data.map(p => ({ ...p, shop: m.get(p.seller_id) }));
    },
  });
}
export function useMyShop() {
  const { user } = useAuth();
  return useQuery<Seller | null>({ queryKey: ['my-shop', user?.id], enabled: !!user, staleTime: 60_000, queryFn: async () => { const { data, error } = await db.from<Seller>('sellers').select('id,business_name,status').eq('user_id', user!.id).maybeSingle(); if (error) throw new Error(error.message); return data; } });
}
export const useOrders = () => useQuery<{ bought: Order[]; sold: Order[] }>({ queryKey: ['orders'], refetchInterval: 60_000, queryFn: async () => withMedia(await api('market.php')) });
export function useOrderStatus() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (v: { order_id: string; status: string }) => api('market.php', { do: 'status', ...v }), onSettled: () => { qc.invalidateQueries({ queryKey: ['orders'] }); qc.invalidateQueries({ queryKey: ['products'] }); }, onError: (e: Error) => toast.error(e.message) });
}
/** Products kept for later, remembered on this device. */
const KEY = 'umurage-wishlist';
export const readWishes = (): string[] => { try { const l = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(l) ? l : []; } catch { return []; } };
export const keepWishes = (l: string[]) => { try { localStorage.setItem(KEY, JSON.stringify(l.slice(-300))); } catch { /* not kept */ } };
