import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, radii, spacing, typography } from '@/theme';

/**
 * The study references behind a dose. A local, static list of text: no links,
 * no lookup, no network. Every reference number here resolves -- the importer
 * guarantees it -- so the sheet never shows a number with nothing behind it.
 */
export function CitationSheet({
  visible,
  onClose,
  refs,
  citations,
}: {
  visible: boolean;
  onClose: () => void;
  refs: number[];
  citations: Record<string, string>;
}) {
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close references" />
      <SafeAreaView edges={['bottom']} style={styles.sheet}>
        <View style={styles.head}>
          <Text style={styles.title} accessibilityRole="header">
            {refs.length === 1 ? 'Study reference' : `${refs.length} study references`}
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={12}>
            <Ionicons aria-hidden name="close" size={24} color={colors.textPrimary} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.list}>
          {refs.map((r) => (
            <View key={r} style={styles.card}>
              <Text style={styles.num}>{r}</Text>
              <Text style={styles.text} selectable>
                {citations[String(r)]}
              </Text>
            </View>
          ))}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    maxHeight: '75%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.lg,
  },
  title: { ...typography.heading, color: colors.textPrimary },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, gap: spacing.md },
  card: { flexDirection: 'row', gap: spacing.md },
  num: { ...typography.label, color: colors.accent, minWidth: 28, fontVariant: ['tabular-nums'] },
  text: { ...typography.body, color: colors.textPrimary, flex: 1 },
});
