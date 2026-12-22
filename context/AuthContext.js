'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getSupabase } from '@/lib/supabase/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const supabase = useMemo(() => getSupabase(), []);
  const router = useRouter();
  const [user, setUser] = useState(null);       // Supabase auth user
  const [profile, setProfile] = useState(null); // row from public.profiles
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (id) => {
    if (!id) return setProfile(null);
    const { data } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle();
    setProfile(data);
  }, [supabase]);

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(async ({ data }) => {
      if (!active) return;
      setUser(data.user ?? null);
      await loadProfile(data.user?.id);
      if (active) setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const next = session?.user ?? null;
      setUser((prev) => (prev?.id === next?.id ? prev : next));
      // Defer: never await Supabase calls inside this callback.
      setTimeout(() => loadProfile(next?.id), 0);
    });
    return () => { active = false; sub.subscription.unsubscribe(); };
  }, [supabase, loadProfile]);

  const signIn = async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error ? { error: error.message } : {};
  };

  const signUp = async (name, email, password) => {
    const { data, error } = await supabase.auth.signUp({
      email, password,
      options: { data: { name }, emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) return { error: error.message };
    // With email confirmation enabled there is no session yet.
    return { needsConfirmation: !data.session };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null); setProfile(null);
    router.push('/login');
    router.refresh();
  };

  const updateProfile = async (updates) => {
    const { data, error } = await supabase
      .from('profiles').update(updates).eq('id', user.id).select().single();
    if (error) return { error: error.message };
    setProfile(data);
    return {};
  };

  const value = { user, profile, loading, signIn, signUp, signOut, updateProfile, refreshProfile: () => loadProfile(user?.id) };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};
