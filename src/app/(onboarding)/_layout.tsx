import { Redirect, Stack } from 'expo-router';

import { useAuth } from '@/state/AuthContext';
import { colors } from '@/theme';

export default function OnboardingLayout() {
  const { status } = useAuth();

  if (status === 'signedOut') return <Redirect href="/sign-in" />;
  // Guests never see the questionnaire: field mode exists to skip it.
  if (status === 'guest' || status === 'ready') return <Redirect href="/" />;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        // The profile is mandatory; do not let a swipe dismiss it.
        gestureEnabled: false,
      }}
    />
  );
}
