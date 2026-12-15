import { Redirect } from 'expo-router';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { useAuth } from '@/state/AuthContext';
import { PROFESSIONAL_DESIGNATIONS } from '@/types';

export default function AccountRoute() {
  const { status, session, profile, signOut } = useAuth();

  if (status === 'signedOut') return <Redirect href="/sign-in" />;

  const designation = PROFESSIONAL_DESIGNATIONS.find((d) => d.id === profile?.designation)?.label;

  return (
    <Screen>
      {session?.mode === 'guest' ? (
        <Card title="Field mode" rows={[{ label: 'Status', value: 'No account on this device' }]} />
      ) : (
        <Card
          title={profile ? [profile.prefix, profile.fullName].filter(Boolean).join(' ') : session?.email}
          rows={[
            { label: 'Email', value: session?.email ?? '' },
            ...(designation ? [{ label: 'Designation', value: designation }] : []),
          ]}
        />
      )}
      <Button
        label={session?.mode === 'guest' ? 'Leave field mode' : 'Sign out'}
        variant="secondary"
        onPress={signOut}
      />
    </Screen>
  );
}
