import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, ApiError, hasToken, onOtherTab, onSignedOut, setToken, withMedia } from '@/lib/api';
import { db } from '@/lib/db';
import { initialsAvatar } from '@/components/common/Avatar';

export interface NotifySettings { likes?: boolean; comments?: boolean; follows?: boolean; invites?: boolean; new_posts?: boolean; events?: boolean }
export interface AuthUser {
  id: string; name: string; username: string; avatar: string; avatarUrl: string | null; cover: string | null; email: string; bio: string;
  role: string; verified: boolean; verifiedType?: string; isAdmin: boolean;
  followers: number; following: number; posts: number; location?: string; interests: string[]; joinedAt: string; phone?: string;
  notify: NotifySettings; showActivity: boolean;
}
export interface RegisterData { full_name: string; username: string; email: string; phone_number: string; password: string; confirmPassword: string; role: string; acceptTerms: boolean }
export type ProfileUpdates = Partial<{ bio: string; location: string; interests: string[]; phone: string; username: string; full_name: string; role: string; avatar_url: string | null; cover_image_url: string | null; notify: NotifySettings; showActivity: boolean }>;

interface AuthContextType {
  user: AuthUser | null; isAuthenticated: boolean; loading: boolean; offline: boolean;
  /** The largest file this server accepts, in bytes. */ uploadMax: number; aiOn: boolean;
  registerUser: (d: RegisterData) => Promise<{ success: boolean; error?: string; field?: string }>;
  loginWithPassword: (identifier: string, password: string) => Promise<void>;
  sendResetCode: (identifier: string) => Promise<string>;
  checkResetCode: (identifier: string, code: string) => Promise<void>;
  resetPassword: (identifier: string, code: string, password: string) => Promise<void>;
  changePassword: (current: string, password: string) => Promise<string>;
  logout: (everywhere?: boolean) => Promise<void>;
  showAuthModal: boolean; authMode: 'login' | 'signup'; openAuth: (m: 'login' | 'signup') => void; closeAuth: () => void;
  updateProfile: (u: ProfileUpdates, quiet?: boolean) => Promise<void>;
  refreshUser: () => Promise<void>;
}

function toUser(p: any): AuthUser {
  withMedia(p);
  const name = p.full_name || p.username;
  return {
    id: p.id, name, username: p.username, avatar: p.avatar_url || initialsAvatar(name), avatarUrl: p.avatar_url, cover: p.cover_image_url, email: p.email || '', bio: p.bio || '',
    role: p.role, verified: p.verified, verifiedType: p.verified_type || undefined, isAdmin: p.is_admin, followers: p.followers_count, following: p.following_count, posts: p.posts_count,
    location: p.location || undefined, interests: Array.isArray(p.interests) ? p.interests : [], joinedAt: p.created_at, phone: p.phone_number || undefined, notify: p.settings?.notify || {}, showActivity: p.show_activity,
  };
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const qc = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [server, setServer] = useState({ uploadMax: 0, aiOn: false });
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');

  const refreshUser = useCallback(async () => {
    try {
      const r = await api('auth/me.php');
      if (!r.user && hasToken()) setToken(null);
      setUser(r.user ? toUser(r.user) : null); setServer({ uploadMax: r.upload_max_bytes, aiOn: r.ai }); setOffline(false);
    } catch { setOffline(true); }   // no connection is not the same as being signed out
    setLoading(false);
  }, []);

  useEffect(() => {
    onSignedOut(() => { setUser(null); qc.clear(); toast.info('Please sign in again.'); });
    refreshUser();
    const off = onOtherTab(() => { qc.clear(); refreshUser(); });
    const online = () => refreshUser();
    window.addEventListener('online', online);
    return () => { off(); window.removeEventListener('online', online); };
  }, [refreshUser, qc]);

  const enter = useCallback((r: any) => { setToken(r.token); qc.clear(); setUser(toUser(r.user)); setShowAuthModal(false); }, [qc]);

  const value = useMemo<AuthContextType>(() => ({
    user, isAuthenticated: !!user, loading, offline, ...server,
    registerUser: async d => {
      if (!d.acceptTerms) return { success: false, error: 'Please accept the terms and privacy policy to continue.', field: 'acceptTerms' };
      if (d.password !== d.confirmPassword) return { success: false, error: 'The two passwords are different.', field: 'confirmPassword' };
      try { enter(await api('auth/register.php', { full_name: d.full_name, username: d.username, email: d.email, phone_number: d.phone_number, password: d.password, role: d.role })); return { success: true }; }
      catch (e) { return { success: false, error: (e as Error).message, field: (e as ApiError).code }; }
    },
    loginWithPassword: async (identifier, password) => { const r = await api('auth/login.php', { identifier, password }); enter(r); toast.success(`Murakaza neza, ${(r.user.full_name || r.user.username).split(' ')[0]}!`); },
    sendResetCode: async identifier => (await api('auth/forgot-password.php', { identifier })).message,
    checkResetCode: async (identifier, code) => { await api('auth/reset-password.php', { identifier, code, check: true }); },
    resetPassword: async (identifier, code, password) => { await api('auth/reset-password.php', { identifier, code, password }); setToken(null); setUser(null); qc.clear(); },
    changePassword: async (current, password) => (await api('auth/change-password.php', { current, password })).message,
    logout: async everywhere => { try { await api('auth/logout.php', { everywhere: !!everywhere }); } catch { /* signed out on this device anyway */ } setToken(null); setUser(null); qc.clear(); },
    showAuthModal, authMode, openAuth: m => { setAuthMode(m); setShowAuthModal(true); }, closeAuth: () => setShowAuthModal(false),
    updateProfile: async (u, quiet) => {
      if (!user) return;
      const v: Record<string, unknown> = {};
      for (const k of ['bio', 'location', 'interests', 'username', 'full_name', 'role', 'avatar_url', 'cover_image_url'] as const) if (u[k] !== undefined) v[k] = u[k];
      if (u.phone !== undefined) v.phone_number = u.phone;
      if (u.showActivity !== undefined) v.show_activity = u.showActivity;
      if (u.notify) v.settings = { notify: { ...user.notify, ...u.notify } };
      const { data, error } = await db.from('profiles').update(v).eq('id', user.id);
      if (error) throw new Error(error.message);
      if (data?.[0]) setUser(toUser(data[0]));
      qc.invalidateQueries({ queryKey: ['profile', user.id] });
      if (!quiet) toast.success('Your profile is saved.');
    },
    refreshUser,
  }), [user, loading, offline, server, showAuthModal, authMode, enter, refreshUser, qc]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const c = useContext(AuthContext);
  if (!c) throw new Error('useAuth must be used within AuthProvider');
  return c;
};
