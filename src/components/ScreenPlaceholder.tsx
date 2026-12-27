import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '@/theme';

export interface ScreenPlaceholderProps {
  title: string;
  description: string;
  milestoneNote: string;
}

/**
 * Temporary Milestone 1 shell component verifying routing, theming,
 * safe-area layout, and dynamic text scaling across all four primary sections.
 */
export function ScreenPlaceholder({ title, description, milestoneNote }: ScreenPlaceholderProps) {
  const { colors, spacing } = useAppTheme();

  return (
    <ScrollView
      contentContainerStyle={[
        styles.container,
        { backgroundColor: colors.background, padding: spacing.lg },
      ]}
    >
      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            padding: spacing.lg,
          },
        ]}
      >
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: colors.textPrimary, marginBottom: spacing.sm }]}
        >
          {title}
        </Text>
        <Text
          style={[styles.description, { color: colors.textSecondary, marginBottom: spacing.md }]}
        >
          {description}
        </Text>
        <Text style={[styles.note, { color: colors.tint }]}>{milestoneNote}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: '600',
  },
  description: {
    fontSize: 16,
    lineHeight: 22,
  },
  note: {
    fontSize: 14,
    fontWeight: '500',
  },
});
