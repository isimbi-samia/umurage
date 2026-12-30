import React, { Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { Toaster } from 'sonner';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WifiOff } from 'lucide-react';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { ApiError, BASE } from '@/lib/api';
import { useLook } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { useLiveRefresh } from '@/hooks/useNotifications';
import { PageSkeleton } from '@/components/common/Page';
import Sidebar from '@/components/layout/Sidebar';
import TopBar from '@/components/layout/TopBar';
import BottomNav from '@/components/layout/BottomNav';
import SearchPalette from '@/components/layout/SearchPalette';
import RightSidebar from '@/components/features/RightSidebar';
import AuthModal from '@/components/features/AuthModal';
import NotFound from '@/pages/NotFound';
import { PAGES, PUBLIC_PAGES } from '@/routes';

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, gcTime: 15 * 60_000, refetchOnWindowFocus: false, retry: (n, e) => n < 2 && !(e instanceof ApiError && e.status >= 400 && e.status < 500) } },
});

/** If one page breaks, the rest of the app keeps working. */
class Guard extends React.Component<{ at: string; children: React.ReactNode }, { error: Error | null; at: string }> {
  state = { error: null as Error | null, at: this.props.at };
  static getDerivedStateFromError(error: Error) { return { error }; }
  static getDerivedStateFromProps(p: { at: string }, s: { at: string }) { return p.at !== s.at ? { error: null, at: p.at } : null; }
  componentDidCatch(e: Error) { console.error(e); }
  render() {
    if (!this.state.error) return this.props.children;
    const old = /dynamically imported module|Importing a module|Failed to fetch/i.test(this.state.error.message);   // a newer version was put online while this tab was open
    return (
      <div role="alert" className="umurage-card mx-auto mt-10 max-w-md p-8 text-center">
        <h2 className="text-lg font-semibold">{old ? 'This page needs a refresh' : 'Something went wrong on this page'}</h2>
        <p className="mt-1 text-sm text-umurage-muted">{old ? 'It couldn\'t be loaded. Refresh to get the newest version.' : 'The rest of Umurage Hub still works. Refresh, or open another page.'}</p>
        <button className="btn-gold mt-5" onClick={() => location.reload()}>Refresh</button>
      </div>
    );
  }
}

/** New pages start at the top; going back returns to where you were. */
const spots = new Map<string, number>();
const ScrollKeeper = () => {
  const { pathname, search, key } = useLocation(); const how = useNavigationType();
  useEffect(() => {
    const save = () => spots.set(key, window.scrollY);
    if (how === 'POP') { const y = spots.get(key) ?? 0; let n = 0; const go = () => { window.scrollTo(0, y); if (window.scrollY < y - 4 && n++ < 20) setTimeout(go, 50); }; go(); }
    else window.scrollTo(0, 0);
    window.addEventListener('scroll', save, { passive: true });
    return () => window.removeEventListener('scroll', save);
  }, [pathname, search, key]);   // eslint-disable-line react-hooks/exhaustive-deps
  return null;
};

const LiveRefresh = () => { useLiveRefresh(false); return null; };
const WITH_SIDE = ['/', '/profile', '/stories', '/notifications', '/oral-history'];   // the other pages use the whole width

const Shell: React.FC = () => {
  const { user, loading, offline } = useAuth(); const { shown } = useLook(); const { pathname } = useLocation();
  const [menu, setMenu] = useState(false), [search, setSearch] = useState(false);
  useEffect(() => { setMenu(false); setSearch(false); }, [pathname]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName || '') || (e.target as HTMLElement)?.isContentEditable;
      if ((e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) { e.preventDefault(); setSearch(true); }
    };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, []);

  const outside = PUBLIC_PAGES.includes(pathname);
  const side = !!user && (WITH_SIDE.includes(pathname) || pathname.startsWith('/post/'));
  const chat = pathname === '/messages';
  const pages = (
    <Guard at={pathname}><Suspense fallback={<PageSkeleton />}><Routes>
      {Object.entries(PAGES).map(([path, { View }]) => <Route key={path} path={path} element={PUBLIC_PAGES.includes(path) ? (user && path !== '/forgot-password' ? <GoOn /> : <View />) : <NeedsUser><View /></NeedsUser>} />)}
      <Route path="/events" element={<Move to="/cultural-events" />} /><Route path="/map" element={<Move to="/cultural-map" />} /><Route path="/reset-password" element={<Move to="/forgot-password" />} />
      <Route path="*" element={<NotFound />} />
    </Routes></Suspense></Guard>
  );
  return (
    <div className="relative min-h-dvh">
      <div className="app-backdrop" /><ScrollKeeper />
      {outside || (!user && !loading) ? <main className="relative z-10">{pages}</main> : (
        <>
          <a href="#main" className="sr-only z-[100] rounded-lg bg-umurage-strong px-4 py-2 text-umurage-ongold focus:not-sr-only focus:fixed focus:left-3 focus:top-3" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to the page</a>
          <Sidebar open={menu} onClose={() => setMenu(false)} />
          <TopBar onMenu={() => setMenu(true)} onSearch={() => setSearch(true)} />
          <main id="main" tabIndex={-1} className={cn('relative z-10 pt-16 outline-none lg:pl-64', !chat && 'pb-24 lg:pb-8')}>
            <div className={cn('mx-auto w-full', chat ? 'max-w-6xl lg:px-6 lg:py-5' : 'max-w-6xl px-4 py-5 sm:px-6', side && 'xl:grid xl:grid-cols-[minmax(0,1fr)_320px] xl:gap-7')}>
              <div className={cn('min-w-0', side && 'mx-auto w-full max-w-2xl')}>{pages}</div>
              {side && <div className="hidden xl:block"><div className="scrollbar-hide sticky top-[5.25rem] max-h-[calc(100dvh-6rem)] overflow-y-auto pb-4"><RightSidebar /></div></div>}
            </div>
          </main>
          <BottomNav onMenu={() => setMenu(true)} />
          {search && <SearchPalette onClose={() => setSearch(false)} />}
          {user && !chat && <LiveRefresh />}
        </>
      )}
      {offline && <div role="status" className="fixed inset-x-0 bottom-20 z-[80] mx-auto flex w-fit items-center gap-2 rounded-full border border-umurage-border bg-umurage-card px-4 py-2 text-sm shadow-lift lg:bottom-5"><WifiOff size={15} className="text-umurage-gold" /> No connection to the server</div>}
      <AuthModal />
      <Toaster theme={shown} position="top-center" offset={76} toastOptions={{ style: { background: 'rgb(var(--card))', border: '1px solid rgb(var(--line))', color: 'rgb(var(--ink))', borderRadius: 14 } }} />
    </div>
  );
};

const Move: React.FC<{ to: string }> = ({ to }) => { const { search } = useLocation(); return <Navigate to={to + search} replace />; };
/** After signing in, carry on to the page that was asked for. */
const GoOn = () => { const { state } = useLocation(); const to = (state as any)?.from; return <Navigate to={typeof to === 'string' && to.startsWith('/') ? to : '/'} replace />; };
const NeedsUser: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading, offline } = useAuth(); const { pathname, search } = useLocation();
  if (loading || (offline && !user)) return <PageSkeleton />;
  return user ? <>{children}</> : <Navigate to="/login" replace state={{ from: pathname + search }} />;
};

const App = () => (
  <QueryClientProvider client={queryClient}><LanguageProvider><AuthProvider>
    <BrowserRouter basename={BASE === '/' ? undefined : BASE.replace(/\/$/, '')} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Shell /></BrowserRouter>
  </AuthProvider></LanguageProvider></QueryClientProvider>
);
export default App;
