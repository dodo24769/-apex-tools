import { Redirect, Stack, useLocalSearchParams } from 'expo-router';
import { KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';

import { Screen } from '@/components/ui/Screen';
import { findTool } from '@/features/tools/registry';
import { TOOL_SCREENS } from '@/screens/tools';
import { colors } from '@/theme';

export default function ToolRoute() {
  const { tool } = useLocalSearchParams<{ tool: string }>();
  const meta = findTool(tool);

  // An unknown id (a stale deep link, a mistyped URL) goes back to the list
  // rather than rendering an empty calculator.
  if (!meta) return <Redirect href="/tools" />;

  const ToolScreen = TOOL_SCREENS[meta.id];

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: meta.title }} />
      <Screen subtitle={meta.summary} insetTop={false}>
        <ToolScreen />
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background },
});
