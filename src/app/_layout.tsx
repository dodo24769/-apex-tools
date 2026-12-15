import { Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from '@/state/AuthContext';
import { colors, navigationTheme } from '@/theme';

SplashScreen.preventAutoHideAsync();

/**
 * Navigation hierarchy
 *
 *   Root Stack
 *   ├── (auth)         sign-in, sign-up           status: signedOut
 *   ├── (onboarding)   profile-setup              status: needsProfile
 *   ├── (app)          guest | ready; owns the guard and patient weight
 *   │   ├── (tabs)     species, formulary, emergency, tools, ward
 *   │   ├── taxon/…    a species and its sections
 *   │   └── agent/…    one drug across every species
 *   └── account        modal                      status: guest | ready
 *
 * Access is decided in ONE place per group -- each group's _layout reads the
 * auth status and redirects anyone who does not belong. Screens never
 * navigate on sign-in or sign-out themselves; they change state, and the
 * layouts move the user. That removes a whole class of double-navigation bugs.
 */
function RootNavigator() {
  const { status } = useAuth();

  // Keep the splash up until the stored session has been read, so a signed-in
  // user never sees a flash of the sign-in screen on launch.
  useEffect(() => {
    if (status !== 'loading') void SplashScreen.hideAsync();
  }, [status]);

  if (status === 'loading') return null;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: 'fade',
      }}>
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(onboarding)" />
      <Stack.Screen name="(app)" />
      <Stack.Screen
        name="account"
        options={{
          presentation: 'modal',
          headerShown: true,
          title: 'Account',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
        }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider value={navigationTheme}>
        <AuthProvider>
          <StatusBar style="light" />
          <RootNavigator />
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
