import { useCallback, useEffect, useRef, useState } from 'react';

import { clearDraft, loadDraft, saveDraft } from '@/services/storage/persist';
import { ONBOARDING_STEPS, type OnboardingDraft, type OnboardingStep } from '@/types';

const isStep = (s: unknown): s is OnboardingStep =>
  typeof s === 'string' && (ONBOARDING_STEPS as readonly string[]).includes(s);

/** Nested sections are merged key by key, so updating one field keeps its siblings. */
type Patch = { [K in keyof OnboardingDraft]?: OnboardingDraft[K] };

const NESTED = ['phone', 'location', 'credentials', 'affiliation'] as const;

export function useOnboardingDraft(userId: string, email: string) {
  const [draft, setDraft] = useState<OnboardingDraft>({ step: 'identity', email });
  const [hydrated, setHydrated] = useState(false);
  const loadedFor = useRef<string | null>(null);

  // Restore a half-finished questionnaire for THIS user only.
  useEffect(() => {
    let cancelled = false;
    loadedFor.current = null;
    setHydrated(false);
    (async () => {
      const saved = await loadDraft<OnboardingDraft>(userId).catch(() => null);
      if (cancelled) return;
      // A draft from an older or corrupt schema restarts rather than resuming
      // on a step that no longer exists.
      setDraft(saved && isStep(saved.step) ? saved : { step: 'identity', email });
      loadedFor.current = userId;
      setHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, email]);

  // Persist every change -- but never before hydration, or the empty initial
  // state would overwrite the saved draft it is about to load.
  useEffect(() => {
    if (!hydrated || loadedFor.current !== userId) return;
    void saveDraft(userId, draft).catch(() => {
      // Losing an autosave is recoverable; crashing the form is not.
    });
  }, [draft, hydrated, userId]);

  const update = useCallback((patch: Patch) => {
    setDraft((prev) => {
      const next: OnboardingDraft = { ...prev, ...patch };
      for (const key of NESTED) {
        if (patch[key]) (next as any)[key] = { ...(prev as any)[key], ...patch[key] };
      }
      return next;
    });
  }, []);

  const goTo = useCallback((step: OnboardingStep) => update({ step }), [update]);

  const discard = useCallback(() => clearDraft(userId), [userId]);

  return { draft, hydrated, update, goTo, discard };
}
