import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useActivityHierarchy } from '@/hooks/useActivityHierarchy';
import { strings } from '@/localization';
import type { CategoryTreeNode } from '@/services/application';
import { useAppTheme } from '@/theme';

export default function ActivitiesScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const state = useActivityHierarchy();
  const reloadRef = useRef(state.reload);
  const hasMounted = useRef(false);

  useEffect(() => {
    reloadRef.current = state.reload;
  }, [state.reload]);

  useFocusEffect(
    useCallback(() => {
      if (!hasMounted.current) {
        hasMounted.current = true;
        return;
      }
      reloadRef.current();
    }, []),
  );

  const renderCategoryNode = (node: CategoryTreeNode, depth: number) => (
    <View
      key={node.category.id}
      style={[
        styles.categoryBlock,
        {
          marginLeft: depth > 0 ? spacing.md : 0,
          borderLeftColor: colors.border,
          borderLeftWidth: depth > 0 ? StyleSheet.hairlineWidth * 2 : 0,
          paddingLeft: depth > 0 ? spacing.sm : 0,
          gap: spacing.xs,
        },
      ]}
    >
      <View
        style={[
          styles.cardRow,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            padding: spacing.md,
          },
        ]}
      >
        <Text style={[styles.categoryName, { color: colors.textPrimary }]}>
          {node.category.name}
        </Text>
        <View style={[styles.inlineActions, { gap: spacing.sm }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${strings.activities.edit} ${node.category.name}`}
            onPress={() =>
              router.push({ pathname: '/category-form', params: { id: node.category.id } })
            }
          >
            <Text style={[styles.linkText, { color: colors.tint }]}>{strings.activities.edit}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${strings.activities.addSubcategory} in ${node.category.name}`}
            onPress={() =>
              router.push({ pathname: '/category-form', params: { parentId: node.category.id } })
            }
          >
            <Text style={[styles.linkText, { color: colors.tint }]}>
              {`+ ${strings.activities.addSubcategory}`}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${strings.activities.addActivity} in ${node.category.name}`}
            onPress={() =>
              router.push({
                pathname: '/activity-form',
                params: { categoryId: node.category.id },
              })
            }
          >
            <Text style={[styles.linkText, { color: colors.tint }]}>
              {`+ ${strings.activities.activitiesSection}`}
            </Text>
          </Pressable>
        </View>
      </View>

      {node.activities.map((activity) => (
        <Pressable
          key={activity.id}
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/activity-form', params: { id: activity.id } })}
          style={[
            styles.activityRow,
            {
              marginLeft: spacing.md,
              backgroundColor: colors.surface,
              borderColor: colors.border,
              padding: spacing.md,
            },
          ]}
        >
          <Text style={[styles.activityName, { color: colors.textPrimary }]}>{activity.name}</Text>
          <Text style={[styles.linkText, { color: colors.tint }]}>{strings.activities.edit}</Text>
        </Pressable>
      ))}

      {node.subcategories.map((child) => renderCategoryNode(child, depth + 1))}
    </View>
  );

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

  const { categories, rootActivities } = state.data;
  const isEmpty = categories.length === 0 && rootActivities.length === 0;

  return (
    <ScrollView
      contentContainerStyle={[
        styles.listContainer,
        { backgroundColor: colors.background, padding: spacing.lg, gap: spacing.lg },
      ]}
      refreshControl={
        <RefreshControl refreshing={false} onRefresh={state.reload} tintColor={colors.tint} />
      }
    >
      <View style={[styles.toolbar, { gap: spacing.sm }]}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/category-form')}
          style={[
            styles.toolbarButton,
            {
              backgroundColor: colors.surface,
              borderColor: colors.tint,
              paddingVertical: spacing.sm,
              paddingHorizontal: spacing.md,
            },
          ]}
        >
          <Text style={{ color: colors.tint, fontSize: 14, fontWeight: '600' }}>
            {`+ ${strings.activities.addCategory}`}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/activity-form')}
          style={[
            styles.toolbarButton,
            {
              backgroundColor: colors.tint,
              borderColor: colors.tint,
              paddingVertical: spacing.sm,
              paddingHorizontal: spacing.md,
            },
          ]}
        >
          <Text style={styles.buttonText}>{`+ ${strings.activities.addActivity}`}</Text>
        </Pressable>
      </View>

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
          {categories.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <Text
                accessibilityRole="header"
                style={[styles.sectionHeader, { color: colors.textSecondary }]}
              >
                {strings.activities.categoriesSection}
              </Text>
              {categories.map((node) => renderCategoryNode(node, 0))}
            </View>
          ) : null}

          {rootActivities.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <Text
                accessibilityRole="header"
                style={[styles.sectionHeader, { color: colors.textSecondary }]}
              >
                {strings.activities.rootActivitiesSection}
              </Text>
              {rootActivities.map((activity) => (
                <Pressable
                  key={activity.id}
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({ pathname: '/activity-form', params: { id: activity.id } })
                  }
                  style={[
                    styles.activityRow,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      padding: spacing.md,
                    },
                  ]}
                >
                  <Text style={[styles.activityName, { color: colors.textPrimary }]}>
                    {activity.name}
                  </Text>
                  <Text style={[styles.linkText, { color: colors.tint }]}>
                    {strings.activities.edit}
                  </Text>
                </Pressable>
              ))}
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
  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  toolbarButton: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
  },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
  },
  categoryBlock: {
    gap: 8,
  },
  cardRow: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    gap: 6,
  },
  categoryName: {
    fontSize: 16,
    fontWeight: '600',
  },
  inlineActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
  },
  activityName: {
    fontSize: 15,
    fontWeight: '500',
  },
  linkText: {
    fontSize: 13,
    fontWeight: '600',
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
    fontSize: 14,
    fontWeight: '600',
  },
});
