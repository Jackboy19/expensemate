import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  fetchProfile,
  loginWithUsn,
  logoutUser,
  registerWithUsn,
} from '../services/authService';
import { toUserFriendlyError } from '../lib/errors';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);

  const loadSessionAndProfile = useCallback(async (activeSession) => {
    if (!activeSession?.user) {
      setSession(null);
      setUser(null);
      setProfile(null);
      return;
    }

    setSession(activeSession);
    setUser(activeSession.user);

    try {
      const userProfile = await fetchProfile(activeSession.user.id);
      if (!userProfile) {
        await supabase.auth.signOut();
        setSession(null);
        setUser(null);
        setProfile(null);
        setAuthError('User profile is incomplete. Please register again.');
        return;
      }
      setProfile(userProfile);
      setAuthError(null);
    } catch (err) {
      setAuthError(toUserFriendlyError(err, 'Unable to load your profile.'));
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!mounted) return;
        if (error) {
          setAuthError(toUserFriendlyError(error));
          setLoading(false);
          return;
        }
        return loadSessionAndProfile(data?.session || null).finally(() => {
          if (mounted) setLoading(false);
        });
      })
      .catch((err) => {
        if (!mounted) return;
        setAuthError(toUserFriendlyError(err));
        setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      loadSessionAndProfile(nextSession);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadSessionAndProfile]);

  const register = useCallback(async ({ fullName, usn, password }) => {
    const result = await registerWithUsn({ fullName, usn, password });
    setSession(result.session);
    setUser(result.user);
    setProfile(result.profile);
    setAuthError(null);
    return result;
  }, []);

  const login = useCallback(async ({ usn, password }) => {
    const result = await loginWithUsn({ usn, password });
    setSession(result.session);
    setUser(result.user);
    setProfile(result.profile);
    setAuthError(null);
    return result;
  }, []);

  const logout = useCallback(async () => {
    await logoutUser();
    setSession(null);
    setUser(null);
    setProfile(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!user?.id) return null;
    const updated = await fetchProfile(user.id);
    if (updated) setProfile(updated);
    return updated;
  }, [user?.id]);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        loading,
        authError,
        isConfigured: isSupabaseConfigured,
        isAuthenticated: Boolean(session && user && profile),
        register,
        login,
        logout,
        refreshProfile,
        setProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
