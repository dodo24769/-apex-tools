import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { devLocalAdapter } from '@/services/auth/devLocalAdapter';
import type { AuthAdapter, AuthSession } from '@/services/auth/types';
import { clearSession, loadProfile, loadSession, saveProfile, saveSession } from '@/services/storage/persist';
import type { UserProfile } from '@/types';

/**
 * The single value routing decisions are made from.
 *
 *   loading       reading the stored session -- render nothing, splash stays up
 *   signedOut     -> (auth)
 *   needsProfile  signed in, questionnaire not complete -> (onboarding)
 *   guest         offline field mode, no profile required -> (tabs)
 *   ready         signed in with a complete profile -> (tabs)
 *
 * Guest mode skips onboarding on purpose: the point of it is getting to a
 * CPR sheet in seconds, and a questionnaire in the way defeats that.
 */
export type AuthStatus = 'loading' | 'signedOut' | 'needsProfile' | 'guest' | 'ready';

interface AuthContextValue {
  status: AuthStatus;
  session: AuthSession | null;
  profile: UserProfile | null;
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string): Promise<void>;
  continueAsGuest(): Promise<void>;
  completeProfile(profile: UserProfile): Promise<void>;
  signOut(): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function resolveAdapter(): AuthAdapter {
  // The dev adapter accepts any credentials. It must never reach a user.
  if (!__DEV__) {
    throw new Error(
      'No production AuthAdapter is configured. Implement one against ' +
        'src/services/auth/types.ts before building a release.',
    );
  }
  return devLocalAdapter;
}

const GUEST_SESSION = (): AuthSession => ({
  userId: 'guest',
  email: '',
  mode: 'guest',
  issuedAt: new Date().toISOString(),
});

export function AuthProvider({ children, adapter }: { children: ReactNode; adapter?: AuthAdapter }) {
  const auth = useMemo(() => adapter ?? resolveAdapter(), [adapter]);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stored = await loadSession();
        const restored = stored?.mode === 'account' ? await auth.restore(stored) : stored;
        const p = restored?.mode === 'account' ? await loadProfile(restored.userId) : null;
        if (!cancelled) {
          setSession(restored);
          setProfile(p);
        }
      } catch {
        // Storage or network failure on launch: fall back to signed out rather
        // than hanging on the splash screen. Guest mode is one tap away.
        if (!cancelled) setSession(null);
      } finally {
        if (!cancelled) setHydrated(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [auth]);

  const adopt = useCallback(async (next: AuthSession) => {
    await saveSession(next);
    setSession(next);
    setProfile(next.mode === 'account' ? await loadProfile(next.userId) : null);
  }, []);

  const value = useMemo<AuthContextValue>(() => {
    let status: AuthStatus;
    if (!hydrated) status = 'loading';
    else if (!session) status = 'signedOut';
    else if (session.mode === 'guest') status = 'guest';
    else status = profile ? 'ready' : 'needsProfile';

    return {
      status,
      session,
      profile,
      signIn: async (email, password) => adopt(await auth.signIn(email, password)),
      signUp: async (email, password) => adopt(await auth.signUp(email, password)),
      continueAsGuest: async () => adopt(GUEST_SESSION()),
      completeProfile: async (p) => {
        await saveProfile(p);
        setProfile(p);
      },
      signOut: async () => {
        // Signing out on this device must always work, even when the provider
        // call fails (no signal on a ward): the local session goes regardless.
        try {
          if (session) await auth.signOut(session);
        } catch {
          // The provider session expires on its own; nothing to show here.
        } finally {
          await clearSession().catch(() => undefined);
          setSession(null);
          setProfile(null);
        }
      },
    };
  }, [hydrated, session, profile, auth, adopt]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>.');
  return ctx;
}
