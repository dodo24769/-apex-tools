import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { NavPressable } from '@/components/ui/NavPressable';
import { Screen } from '@/components/ui/Screen';
import { TOOL_SECTIONS } from '@/features/tools/registry';
import { colors, layout, radii, spacing, typography } from '@/theme';

/** The Tools tab: sections of stacked tool cards. */
export function ToolsDirectoryScreen() {
  return (
    <Screen title="Tools">
      {TOOL_SECTIONS.map((section) => (
        <View key={section.id} style={styles.section}>
          <Text style={styles.sectionTitle} accessibilityRole="header">
            {section.title}
          </Text>
          {section.tools.map((tool) => (
            <NavPressable
              key={tool.id}
              href={{ pathname: '/tools/[tool]', params: { tool: tool.id } }}
              accessibilityHint={tool.summary}
              style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
                <View style={styles.cardText}>
                  <Text style={styles.cardTitle}>{tool.title}</Text>
                  <Text style={styles.cardSummary}>{tool.summary}</Text>
                </View>
                <Ionicons aria-hidden name="chevron-forward" size={20} color={colors.textSecondary} />
            </NavPressable>
          ))}
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm, marginTop: spacing.md },
  sectionTitle: {
    ...typography.caption,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    fontWeight: '700',
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
  },
  cardPressed: { backgroundColor: colors.surfaceRaised },
  cardText: { flex: 1, gap: spacing.xxs },
  cardTitle: { ...typography.heading, color: colors.textPrimary },
  cardSummary: { ...typography.caption, color: colors.textSecondary },
});
