import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';

import { colors, typography } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

/**
 * Five tabs. Order follows how often a clinician reaches for each under
 * pressure -- Emergency sits in the centre, the easiest thumb position.
 * The sign-in guard and the shared patient weight live one level up, in
 * src/app/(app)/_layout.tsx.
 */
const TABS: { name: string; title: string; icon: IconName; iconActive: IconName }[] = [
  { name: 'index', title: 'Species', icon: 'paw-outline', iconActive: 'paw' },
  { name: 'formulary', title: 'Formulary', icon: 'flask-outline', iconActive: 'flask' },
  { name: 'emergency', title: 'Emergency', icon: 'pulse-outline', iconActive: 'pulse' },
  { name: 'tools', title: 'Tools', icon: 'calculator-outline', iconActive: 'calculator' },
  { name: 'icu', title: 'Ward', icon: 'bed-outline', iconActive: 'bed' },
];

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
        },
        tabBarLabelStyle: { ...typography.caption, fontWeight: '600' },
        sceneStyle: { backgroundColor: colors.background },
      }}>
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons aria-hidden name={focused ? t.iconActive : t.icon} color={color} size={size} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
