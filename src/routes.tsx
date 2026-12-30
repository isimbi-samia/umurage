import React from 'react';
import { BookOpen, CalendarDays, Clapperboard, GraduationCap, HeartHandshake, Home, Landmark, Map, MessageCircle, MessagesSquare, Mic, Settings, ShieldCheck, ShoppingBag, Sparkles } from 'lucide-react';

/** Each page is its own small file, loaded when it is first needed (or when you point at its link). */
type Load = () => Promise<{ default: React.ComponentType }>;
const page = (load: Load) => { let p: ReturnType<Load> | null = null; const get = () => (p ??= load().catch(e => { p = null; throw e; })); return { View: React.lazy(get), load: get }; };

export const PAGES = {
  '/': page(() => import('@/pages/Home')), '/library': page(() => import('@/pages/Library')), '/stories': page(() => import('@/pages/StoriesPage')), '/oral-history': page(() => import('@/pages/OralHistory')),
  '/cultural-map': page(() => import('@/pages/CulturalMap')), '/discussions': page(() => import('@/pages/Discussions')), '/cultural-events': page(() => import('@/pages/CulturalEvents')), '/marketplace': page(() => import('@/pages/Marketplace')),
  '/courses': page(() => import('@/pages/Courses')), '/my-heritage': page(() => import('@/pages/MyHeritage')), '/ai-guide': page(() => import('@/pages/AIGuide')), '/settings': page(() => import('@/pages/Settings')),
  '/profile': page(() => import('@/pages/Profile')), '/upload': page(() => import('@/pages/Upload')), '/messages': page(() => import('@/pages/Messages')), '/heritage-archive': page(() => import('@/pages/HeritageArchive')),
  '/notifications': page(() => import('@/pages/Notifications')), '/post/:id': page(() => import('@/pages/PostDetail')), '/verification': page(() => import('@/pages/Verification')), '/profile/edit': page(() => import('@/pages/EditProfile')),
  '/profile/followers': page(() => import('@/pages/FollowersList')), '/profile/following': page(() => import('@/pages/FollowingList')), '/review': page(() => import('@/pages/Review')),
  '/login': page(() => import('@/pages/Login')), '/register': page(() => import('@/pages/Register')), '/forgot-password': page(() => import('@/pages/ForgotPassword')),
} as const;
export const PUBLIC_PAGES = ['/login', '/register', '/forgot-password'];

/** Start loading a page before it is opened, so it is there when the click comes. */
export function prefetch(path: string) { const p = path.split('?')[0]; const hit = (PAGES as any)[p] || (p.startsWith('/post/') ? PAGES['/post/:id'] : null); hit?.load().catch(() => {}); }

export interface NavItem { key: string; path: string; icon: React.ElementType; badge?: 'messages'; admin?: boolean }
export const NAV: { key: string; items: NavItem[] }[] = [
  { key: 'nav.discover', items: [
    { key: 'nav.home', path: '/', icon: Home }, { key: 'nav.library', path: '/library', icon: BookOpen }, { key: 'nav.stories', path: '/stories', icon: Clapperboard }, { key: 'nav.oral', path: '/oral-history', icon: Mic },
    { key: 'nav.archive', path: '/heritage-archive', icon: Landmark }, { key: 'nav.map', path: '/cultural-map', icon: Map }, { key: 'nav.ai', path: '/ai-guide', icon: Sparkles }] },
  { key: 'nav.community', items: [
    { key: 'nav.messages', path: '/messages', icon: MessageCircle, badge: 'messages' }, { key: 'nav.discussions', path: '/discussions', icon: MessagesSquare }, { key: 'nav.events', path: '/cultural-events', icon: CalendarDays },
    { key: 'nav.marketplace', path: '/marketplace', icon: ShoppingBag }, { key: 'nav.courses', path: '/courses', icon: GraduationCap }] },
  { key: 'nav.you', items: [{ key: 'nav.heritage', path: '/my-heritage', icon: HeartHandshake }, { key: 'nav.settings', path: '/settings', icon: Settings }, { key: 'nav.review', path: '/review', icon: ShieldCheck, admin: true }] },
];
