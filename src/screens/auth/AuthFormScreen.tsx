import { Link } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { useAuth } from '@/state/AuthContext';
import { colors, spacing, typography } from '@/theme';

/**
 * Sign in and sign up share one form. Routing out of this screen is NOT done
 * here: on success the auth status changes, and the group layouts redirect.
 * A screen that also navigated would race the redirect.
 */
export function AuthFormScreen({ mode }: { mode: 'signIn' | 'signUp' }) {
  const { signIn, signUp, continueAsGuest } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError(undefined);
    setBusy(true);
    try {
      await (mode === 'signIn' ? signIn : signUp)(email.trim(), password);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const signingIn = mode === 'signIn';

  return (
    <Screen title="ApexRx" subtitle={signingIn ? 'Sign in to continue' : 'Create your account'}>
      <View style={styles.form}>
        <TextField
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
        />
        <TextField
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete={signingIn ? 'current-password' : 'new-password'}
          textContentType={signingIn ? 'password' : 'newPassword'}
          error={error}
        />
        <Button label={signingIn ? 'Sign in' : 'Create account'} onPress={submit} loading={busy} />

        <Link href={signingIn ? '/sign-up' : '/sign-in'} style={styles.link}>
          {signingIn ? 'New here? Create an account' : 'Already registered? Sign in'}
        </Link>
      </View>

      <View style={styles.guest}>
        <Text style={styles.guestHint}>
          Emergency or no signal? Field mode opens the app immediately. The ward log stays on this
          device and no profile is needed.
        </Text>
        <Button label="Continue in field mode" variant="secondary" onPress={continueAsGuest} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg, paddingTop: spacing.lg },
  link: { ...typography.label, color: colors.textSecondary, textAlign: 'center', paddingVertical: spacing.md },
  guest: {
    gap: spacing.md,
    marginTop: spacing.xl,
    paddingTop: spacing.xl,
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  guestHint: { ...typography.caption, color: colors.textSecondary },
});
