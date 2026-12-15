import { Redirect, Stack } from 'expo-router';

import { useAuth } from '@/state/AuthContext';
import { PatientWeightProvider } from '@/state/PatientWeightContext';
import { StrengthsProvider } from '@/state/StrengthsContext';
import { WardProvider } from '@/state/WardContext';
import { colors } from '@/theme';

/**
 * Everything behind sign-in: the tabs, and the detail screens reachable from
 * several tabs at once (a species section opens from Species, Formulary and
 * Emergency alike).
 *
 * The guard lives here, once, and the patient weight is provided here so the
 * tabs and every detail screen agree on the animal being treated.
 */
export default function AppLayout() {
  const { status } = useAuth();

  if (status === 'signedOut') return <Redirect href="/sign-in" />;
  if (status === 'needsProfile') return <Redirect href="/profile-setup" />;

  return (
    <PatientWeightProvider>
      <StrengthsProvider>
      <WardProvider>
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: colors.background },
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.textPrimary,
          headerShadowVisible: false,
          headerBackTitle: 'Back',
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="taxon/[taxon]/index" options={{ title: '' }} />
        <Stack.Screen name="taxon/[taxon]/[section]" options={{ title: '' }} />
        <Stack.Screen name="taxon/[taxon]/normals" options={{ title: 'Normal values' }} />
        <Stack.Screen name="agent/[agent]" options={{ title: '' }} />
        <Stack.Screen name="ward/new" options={{ title: 'Admit patient' }} />
        <Stack.Screen name="ward/[patient]/index" options={{ title: '' }} />
        <Stack.Screen name="ward/[patient]/add" options={{ title: '' }} />
      </Stack>
      </WardProvider>
      </StrengthsProvider>
    </PatientWeightProvider>
  );
}
