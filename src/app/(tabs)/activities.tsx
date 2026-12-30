import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useActivitiesOverview } from '@/hooks/useActivitiesOverview';
import { strings } from '@/localization';
import { useAppTheme } from '@/theme';

export default function ActivitiesScreen() {
  const { colors, spacing } = useAppTheme();
  const state = useActivitiesOverview();

  if (state.status === 'loading') {
    return (
      <View
        style={[
          styles.centered,
          { backgroundColor: colors.background, padding: spacing.lg, gap: spacing.md },
        ]}
      >
        <ActivityIndicator color={colors.tint} />
        <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
          {strings.activities.loading}
        </Text>
      </View>
    );
  }

  if (state.status === 'error') {
    return (
      <ScrollView
        contentContainerStyle={[
          styles.centered,
          { backgroundColor: colors.background, padding: spacing.lg },
        ]}
      >
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.error,
              padding: spacing.lg,
              gap: spacing.sm,
            },
          ]}
        >
          <Text accessibilityRole="header" style={[styles.title, { color: colors.error }]}>
            {strings.activities.errorTitle}
          </Text>
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>{state.error}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={state.reload}
            style={[
              styles.button,
              {
                backgroundColor: colors.tint,
                marginTop: spacing.sm,
                paddingVertical: spacing.sm,
                paddingHorizontal: spacing.md,
              },
            ]}
          >
            <Text style={styles.buttonText}>{strings.activities.retry}</Text>
          </Pressable>
        </View>
      </ScrollView>
    );
  }

  const { rootCategories, rootActivities } = state.data;
  const isEmpty = rootCategories.length === 0 && rootActivities.length === 0;

  return (
    <ScrollView
      contentContainerStyle={[
        isEmpty ? styles.centered : styles.listContainer,
        { backgroundColor: colors.background, padding: spacing.lg, gap: spacing.lg },
      ]}
      refreshControl={
        <RefreshControl refreshing={false} onRefresh={state.reload} tintColor={colors.tint} />
      }
    >
      {isEmpty ? (
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              padding: spacing.lg,
              gap: spacing.sm,
            },
          ]}
        >
          <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>
            {strings.activities.emptyTitle}
          </Text>
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            {strings.activities.emptyDescription}
          </Text>
        </View>
      ) : (
        <>
          {rootCategories.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <Text
                accessibilityRole="header"
                style={[styles.sectionHeader, { color: colors.textSecondary }]}
              >
                {strings.activities.categoriesSection}
              </Text>
              <View
                style={[
                  styles.sectionCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                {rootCategories.map((category, index) => (
                  <View
                    key={category.id}
                    style={[
                      styles.row,
                      {
                        padding: spacing.md,
                        borderTopColor: colors.border,
                        borderTopWidth: index === 0 ? 0 : StyleSheet.hairlineWidth,
                      },
                    ]}
                  >
                    <Text style={[styles.rowText, { color: colors.textPrimary }]}>
                      {category.name}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {rootActivities.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <Text
                accessibilityRole="header"
                style={[styles.sectionHeader, { color: colors.textSecondary }]}
              >
                {strings.activities.activitiesSection}
              </Text>
              <View
                style={[
                  styles.sectionCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                {rootActivities.map((activity, index) => (
                  <View
                    key={activity.id}
                    style={[
                      styles.row,
                      {
                        padding: spacing.md,
                        borderTopColor: colors.border,
                        borderTopWidth: index === 0 ? 0 : StyleSheet.hairlineWidth,
                      },
                    ]}
                  >
                    <Text style={[styles.rowText, { color: colors.textPrimary }]}>
                      {activity.name}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  centered: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  listContainer: {
    flexGrow: 1,
  },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
  },
  sectionCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    overflow: 'hidden',
  },
  row: {
    justifyContent: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
  },
  sectionHeader: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  rowText: {
    fontSize: 16,
  },
  bodyText: {
    fontSize: 15,
    lineHeight: 22,
  },
  button: {
    alignSelf: 'flex-start',
    borderRadius: 8,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
});
