/**
 * Reads and changes data through api/data.php.
 *   const { data, error } = await db.from('posts').select('id, title').eq('type', 'video').order('created_at', { ascending: false }).limit(10);
 * Reads asked for at the same moment travel in one request, so a page with eight lists makes one trip.
 * What each person may see or change is decided on the server (api/config/tables.php).
 */
import { api, ApiError, withMedia, withoutBase } from './api';

export interface DbError { message: string; code: string }
export interface DbResult<T> { data: T; error: DbError | null; count: number | null }
type Filter = [string, string, unknown];

const asError = (e: unknown): DbError => (e instanceof ApiError ? { message: e.message, code: e.code } : { message: (e as Error)?.message || 'That didn\'t work.', code: 'error' });

type Waiting = { query: object; done: (r: any) => void };
let waiting: Waiting[] = [];
function read(query: object): Promise<any> {
  return new Promise(done => {
    waiting.push({ query, done });
    if (waiting.length === 1) setTimeout(async () => {
      const all = waiting; waiting = [];
      for (let i = 0; i < all.length; i += 30) {
        const some = all.slice(i, i + 30);
        try { const r = await api('data.php', { queries: some.map(w => w.query) }); some.forEach((w, n) => w.done(r.results[n] ?? { error: { message: 'No answer.', code: 'error' } })); }
        catch (e) { some.forEach(w => w.done({ error: asError(e) })); }
      }
    }, 0);
  });
}

class Query<T = any> implements PromiseLike<DbResult<T>> {
  private op: 'select' | 'insert' | 'upsert' | 'update' | 'delete' = 'select';
  private cols = '*'; private filters: Filter[] = []; private ors: Filter[][] = []; private sort: [string, boolean][] = [];
  private max?: number; private skip?: number; private values: unknown; private wantCount = false; private headOnly = false; private one: '' | 'single' | 'maybe' = '';
  constructor(private table: string) {}

  select(cols = '*', o?: { count?: 'exact'; head?: boolean }): Query<T> { this.cols = cols.replace(/\s+/g, ''); if (o?.count) this.wantCount = true; if (o?.head) this.headOnly = true; return this; }
  insert(values: unknown): Query<T> { this.op = 'insert'; this.values = values; return this; }
  upsert(values: unknown, _o?: { onConflict?: string }): Query<T> { this.op = 'upsert'; this.values = values; return this; }
  update(values: object): Query<T> { this.op = 'update'; this.values = values; return this; }
  delete(): Query<T> { this.op = 'delete'; return this; }
  private add(c: string, op: string, v: unknown) { this.filters.push([c, op, v]); return this; }
  eq(c: string, v: unknown) { return this.add(c, 'eq', v); }
  neq(c: string, v: unknown) { return this.add(c, 'neq', v); }
  gt(c: string, v: unknown) { return this.add(c, 'gt', v); }
  gte(c: string, v: unknown) { return this.add(c, 'gte', v); }
  lt(c: string, v: unknown) { return this.add(c, 'lt', v); }
  lte(c: string, v: unknown) { return this.add(c, 'lte', v); }
  in(c: string, v: unknown[]) { return this.add(c, 'in', v); }
  ilike(c: string, v: string) { return this.add(c, 'ilike', v); }
  or(any: Filter[]) { this.ors.push(any); return this; }
  order(c: string, o?: { ascending?: boolean }) { this.sort.push([c, o?.ascending !== false]); return this; }
  limit(n: number) { this.max = n; return this; }
  range(from: number, to: number) { this.skip = from; this.max = to - from + 1; return this; }
  single(): Query<T extends (infer U)[] ? U : T> { this.one = 'single'; return this as any; }
  maybeSingle(): Query<(T extends (infer U)[] ? U : T) | null> { this.one = 'maybe'; return this as any; }

  private async run(): Promise<DbResult<T>> {
    let r: any;
    if (this.op === 'select') r = await read({ table: this.table, select: this.cols, filters: this.filters, or: this.ors, order: this.sort, limit: this.one ? 1 : this.max, offset: this.skip, count: this.wantCount, head: this.headOnly });
    else try { r = await api('data.php', { op: this.op, table: this.table, values: withoutBase(this.values), filters: this.filters }); } catch (e) { r = { error: asError(e) }; }
    if (r.error) return { data: null as T, error: r.error, count: null };
    let data = withMedia(r.data);
    if (this.one) {
      data = data?.[0] ?? null;
      if (!data && this.one === 'single') return { data: null as T, error: { message: 'That is no longer there.', code: 'not_found' }, count: null };
    }
    return { data, error: null, count: r.count ?? null };
  }
  then<A = DbResult<T>, B = never>(ok?: ((v: DbResult<T>) => A | PromiseLike<A>) | null, no?: ((e: unknown) => B | PromiseLike<B>) | null) { return this.run().then(ok, no); }
}

export const db = { from: <T = any>(table: string) => new Query<T[]>(table) };
