import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { AuthSession } from '@/services/auth/types';
import type { UserProfile } from '@/types';

/**
 * Where things live on the device, and why:
 *
 *  - The SESSION (it may hold a provider token) goes to SecureStore, which is
 *    backed by the iOS Keychain and Android Keystore.
 *  - The PROFILE goes to AsyncStorage. It is personal data -- phone, licence
 *    number -- but it is not a credential, and it can outgrow the per-value
 *    size SecureStore tolerates. If that trade-off is unacceptable for your
 *    deployment, encrypt it with a SecureStore-held key before writing.
 *
 * Keys are versioned so a schema change can migrate rather than misread.
 */
const KEYS = {
  session: 'apex.session.v1',
  profile: (userId: string) => `apex.profile.v1.${userId}`,
  draft: (userId: string) => `apex.onboarding.draft.v1.${userId}`,
} as const;

/* SecureStore keys may only contain alphanumerics, '.', '-' and '_'. */
const safeKey = (k: string) => k.replace(/[^A-Za-z0-9._-]/g, '_');

/**
 * expo-secure-store has no web implementation. ApexRx ships to iOS and
 * Android only; web exists as a development preview, so there the session
 * falls back to AsyncStorage (localStorage). That is NOT secure storage and
 * must never become a shipped web target without replacing this branch.
 */
const secure = {
  get: (k: string) => (Platform.OS === 'web' ? AsyncStorage.getItem(k) : SecureStore.getItemAsync(k)),
  set: (k: string, v: string) =>
    Platform.OS === 'web' ? AsyncStorage.setItem(k, v) : SecureStore.setItemAsync(k, v),
  del: (k: string) => (Platform.OS === 'web' ? AsyncStorage.removeItem(k) : SecureStore.deleteItemAsync(k)),
};

export async function loadSession(): Promise<AuthSession | null> {
  const raw = await secure.get(KEYS.session);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthSession;
  } catch {
    // A corrupt session is a signed-out session, not a crash on launch.
    await secure.del(KEYS.session);
    return null;
  }
}

export async function saveSession(session: AuthSession): Promise<void> {
  await secure.set(KEYS.session, JSON.stringify(session));
}

export async function clearSession(): Promise<void> {
  await secure.del(KEYS.session);
}

/**
 * The half-finished questionnaire. Saved on every change so a clinician
 * called away mid-form -- which on a ward is the normal case, not the edge
 * case -- comes back to where they were rather than to step one.
 */
export async function loadDraft<T>(userId: string): Promise<T | null> {
  const raw = await AsyncStorage.getItem(safeKey(KEYS.draft(userId)));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function saveDraft(userId: string, draft: unknown): Promise<void> {
  await AsyncStorage.setItem(safeKey(KEYS.draft(userId)), JSON.stringify(draft));
}

export async function clearDraft(userId: string): Promise<void> {
  await AsyncStorage.removeItem(safeKey(KEYS.draft(userId)));
}

export async function loadProfile(userId: string): Promise<UserProfile | null> {
  const raw = await AsyncStorage.getItem(safeKey(KEYS.profile(userId)));
  if (!raw) return null;
  try {
    const profile = JSON.parse(raw) as UserProfile;
    // An older questionnaire version is treated as incomplete, so the user is
    // re-prompted for the new fields instead of carrying on with gaps.
    return profile.schemaVersion === 1 ? profile : null;
  } catch {
    return null;
  }
}

export async function saveProfile(profile: UserProfile): Promise<void> {
  await AsyncStorage.setItem(safeKey(KEYS.profile(profile.userId)), JSON.stringify(profile));
}
