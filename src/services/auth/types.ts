/**
 * Authentication contract.
 *
 * Screens and state depend on this interface, never on a provider. Real
 * authentication needs a server: a password that only ever lives on the
 * device protects nothing, because whoever holds the phone can create or
 * reset the "account". Plug in Supabase, Firebase or your own API by writing
 * an adapter against this interface; nothing above it changes.
 */

export interface AuthSession {
  userId: string;
  email: string;
  /** 'guest' is offline field mode: no account, no profile. */
  mode: 'account' | 'guest';
  /** Opaque token from the provider. Stored in SecureStore, never AsyncStorage. */
  token?: string;
  issuedAt: string;
  expiresAt?: string;
}

export interface AuthAdapter {
  signIn(email: string, password: string): Promise<AuthSession>;
  signUp(email: string, password: string): Promise<AuthSession>;
  signOut(session: AuthSession): Promise<void>;
  /** Re-validate a stored session on launch. Resolve null if it is no longer valid. */
  restore(session: AuthSession): Promise<AuthSession | null>;
}

export class AuthError extends Error {
  constructor(
    message: string,
    readonly code: 'invalid_credentials' | 'email_in_use' | 'network' | 'not_configured',
  ) {
    super(message);
    this.name = 'AuthError';
  }
}
