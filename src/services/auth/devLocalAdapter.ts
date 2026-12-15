import { AuthError, type AuthAdapter, type AuthSession } from './types';

/**
 * DEVELOPMENT ONLY. Lets the navigation and onboarding flow be exercised
 * before a backend exists.
 *
 * It accepts any well-formed email and any password of 8+ characters, and it
 * NEVER stores the password -- not hashed, not encrypted, not at all. That is
 * deliberate: a locally stored password would look like security while
 * providing none. Replace this adapter before any build leaves a developer's
 * machine; `src/state/AuthContext.tsx` refuses to use it in a release build.
 */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function makeSession(email: string): AuthSession {
  return {
    userId: `dev-${email.toLowerCase()}`,
    email: email.toLowerCase(),
    mode: 'account',
    issuedAt: new Date().toISOString(),
  };
}

function check(email: string, password: string) {
  if (!EMAIL.test(email)) throw new AuthError('Enter a valid email address.', 'invalid_credentials');
  if (password.length < 8) {
    throw new AuthError('Password must be at least 8 characters.', 'invalid_credentials');
  }
}

export const devLocalAdapter: AuthAdapter = {
  async signIn(email, password) {
    check(email, password);
    return makeSession(email);
  },
  async signUp(email, password) {
    check(email, password);
    return makeSession(email);
  },
  async signOut() {},
  async restore(session) {
    return session;
  },
};
