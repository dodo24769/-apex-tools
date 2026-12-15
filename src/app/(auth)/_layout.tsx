import { Redirect, Stack } from 'expo-router';

import { useAuth } from '@/state/AuthContext';
import { colors } from '@/theme';

export default function AuthLayout() {
  const { status } = useAuth();

  if (status === 'needsProfile') return <Redirect href="/profile-setup" />;
  if (status === 'guest' || status === 'ready') return <Redirect href="/" />;

  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />;
}
