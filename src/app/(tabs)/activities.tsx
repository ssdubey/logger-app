import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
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
import { useAppDependencies } from '@/providers';
import {
  flattenActivityHierarchy,
  reorderActivities,
  reorderCategories,
  type CategoryTreeNode,
} from '@/services/application';
import { useAppTheme } from '@/theme';

type ViewMode = 'hierarchy' | 'flat';

export default function ActivitiesScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const appDependencies = useAppDependencies();
  const state = useActivityHierarchy();
  const reloadRef = useRef(state.reload);
  const hasMounted = useRef(false);

  const [viewMode, setViewMode] = useState<ViewMode>('hierarchy');
  const [collapsedIds, setCollapsedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [actionError, setActionError] = useState<string | null>(null);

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

  const toggleExpanded = (categoryId: string) => {
    setCollapsedIds((current) => {
      const next = new Set(current);
      if (next.has(categoryId)) {
        next.delete(categoryId);
      } else {
        next.add(categoryId);
      }
      return next;
    });
  };

  const handleReorderCategory = async (
    parentId: string | null,
    siblings: readonly CategoryTreeNode[],
    index: number,
    direction: -1 | 1,
  ) => {
    const targetIndex = index + direction;
    if (appDependencies.status !== 'ready' || targetIndex < 0 || targetIndex >= siblings.length) {
      return;
    }

    const ids = siblings.map((item) => item.category.id);
    const [movedId] = ids.splice(index, 1);
    if (!movedId) {
      return;
    }
    ids.splice(targetIndex, 0, movedId);

    setActionError(null);
    try {
      await reorderCategories(appDependencies.dependencies.transactions, {
        parentId,
        orderedCategoryIds: ids,
      });
      state.reload();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to reorder categories.');
    }
  };

  const handleReorderActivity = async (
    categoryId: string | null,
    siblings: readonly { readonly id: string }[],
    index: number,
    direction: -1 | 1,
  ) => {
    const targetIndex = index + direction;
    if (appDependencies.status !== 'ready' || targetIndex < 0 || targetIndex >= siblings.length) {
      return;
    }

    const ids = siblings.map((item) => item.id);
    const [movedId] = ids.splice(index, 1);
    if (!movedId) {
      return;
    }
    ids.splice(targetIndex, 0, movedId);

    setActionError(null);
    try {
      await reorderActivities(appDependencies.dependencies.transactions, {
        categoryId,
        orderedActivityIds: ids,
      });
      state.reload();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to reorder activities.');
    }
  };

  const renderCategoryNode = (
    node: CategoryTreeNode,
    siblings: readonly CategoryTreeNode[],
    index: number,
    depth: number,
  ) => {
    const isExpanded = !collapsedIds.has(node.category.id);

    return (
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
          <View style={styles.categoryHeaderRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${isExpanded ? strings.activities.collapse : strings.activities.expand} ${node.category.name}`}
              accessibilityState={{ expanded: isExpanded }}
              onPress={() => toggleExpanded(node.category.id)}
              style={styles.expandToggle}
            >
              <Text style={{ color: colors.tint, fontSize: 13, fontWeight: '600' }}>
                {isExpanded ? '▼' : '▶'}
              </Text>
              <Text style={[styles.categoryName, { color: colors.textPrimary }]}>
                {node.category.name}
              </Text>
            </Pressable>
          </View>

          <View style={[styles.inlineActions, { gap: spacing.sm }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${strings.activities.moveUp} ${node.category.name}`}
              disabled={index === 0}
              onPress={() =>
                void handleReorderCategory(node.category.parentId, siblings, index, -1)
              }
              style={{ opacity: index === 0 ? 0.35 : 1 }}
            >
              <Text style={[styles.linkText, { color: colors.tint }]}>
                {strings.activities.moveUp}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${strings.activities.moveDown} ${node.category.name}`}
              disabled={index === siblings.length - 1}
              onPress={() => void handleReorderCategory(node.category.parentId, siblings, index, 1)}
              style={{ opacity: index === siblings.length - 1 ? 0.35 : 1 }}
            >
              <Text style={[styles.linkText, { color: colors.tint }]}>
                {strings.activities.moveDown}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${strings.activities.edit} ${node.category.name}`}
              onPress={() =>
                router.push({ pathname: '/category-form', params: { id: node.category.id } })
              }
            >
              <Text style={[styles.linkText, { color: colors.tint }]}>
                {strings.activities.edit}
              </Text>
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

        {isExpanded ? (
          <>
            {node.activities.map((activity, activityIndex) => (
              <View
                key={activity.id}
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
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({ pathname: '/activity-form', params: { id: activity.id } })
                  }
                  style={{ flex: 1 }}
                >
                  <Text style={[styles.activityName, { color: colors.textPrimary }]}>
                    {activity.name}
                  </Text>
                </Pressable>
                <View style={[styles.inlineActions, { gap: spacing.sm }]}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${strings.activities.moveUp} ${activity.name}`}
                    disabled={activityIndex === 0}
                    onPress={() =>
                      void handleReorderActivity(
                        node.category.id,
                        node.activities,
                        activityIndex,
                        -1,
                      )
                    }
                    style={{ opacity: activityIndex === 0 ? 0.35 : 1 }}
                  >
                    <Text style={[styles.linkText, { color: colors.tint }]}>
                      {strings.activities.moveUp}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${strings.activities.moveDown} ${activity.name}`}
                    disabled={activityIndex === node.activities.length - 1}
                    onPress={() =>
                      void handleReorderActivity(
                        node.category.id,
                        node.activities,
                        activityIndex,
                        1,
                      )
                    }
                    style={{ opacity: activityIndex === node.activities.length - 1 ? 0.35 : 1 }}
                  >
                    <Text style={[styles.linkText, { color: colors.tint }]}>
                      {strings.activities.moveDown}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${strings.activities.edit} ${activity.name}`}
                    onPress={() =>
                      router.push({ pathname: '/activity-form', params: { id: activity.id } })
                    }
                  >
                    <Text style={[styles.linkText, { color: colors.tint }]}>
                      {strings.activities.edit}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ))}

            {node.subcategories.map((child, childIndex) =>
              renderCategoryNode(child, node.subcategories, childIndex, depth + 1),
            )}
          </>
        ) : null}
      </View>
    );
  };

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
  const flatItems = viewMode === 'flat' ? flattenActivityHierarchy(state.data) : [];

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

      {!isEmpty ? (
        <View style={[styles.viewToggle, { gap: spacing.xs }]}>
          {(
            [
              ['hierarchy', strings.activities.hierarchyView],
              ['flat', strings.activities.flatView],
            ] as const
          ).map(([mode, label]) => {
            const selected = viewMode === mode;
            return (
              <Pressable
                key={mode}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setViewMode(mode)}
                style={[
                  styles.toggleButton,
                  {
                    backgroundColor: selected ? colors.tint : colors.surface,
                    borderColor: selected ? colors.tint : colors.border,
                    paddingVertical: spacing.xs,
                    paddingHorizontal: spacing.md,
                  },
                ]}
              >
                <Text
                  style={{
                    color: selected ? '#FFFFFF' : colors.textPrimary,
                    fontSize: 13,
                    fontWeight: '600',
                  }}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {actionError ? (
        <Text style={[styles.bodyText, { color: colors.error }]}>{actionError}</Text>
      ) : null}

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
      ) : viewMode === 'flat' ? (
        <View style={{ gap: spacing.sm }}>
          {flatItems.map((item) => (
            <Pressable
              key={`${item.kind}-${item.id}`}
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: item.kind === 'category' ? '/category-form' : '/activity-form',
                  params: { id: item.id },
                })
              }
              style={[
                styles.flatRow,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  padding: spacing.md,
                },
              ]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.activityName, { color: colors.textPrimary }]}>
                  {item.name}
                </Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                  {`${item.kind === 'category' ? strings.activities.categoryBadge : strings.activities.activityBadge} · ${item.path}`}
                </Text>
              </View>
              <Text style={[styles.linkText, { color: colors.tint }]}>
                {strings.activities.edit}
              </Text>
            </Pressable>
          ))}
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
              {categories.map((node, index) => renderCategoryNode(node, categories, index, 0))}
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
              {rootActivities.map((activity, index) => (
                <View
                  key={activity.id}
                  style={[
                    styles.activityRow,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      padding: spacing.md,
                    },
                  ]}
                >
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      router.push({ pathname: '/activity-form', params: { id: activity.id } })
                    }
                    style={{ flex: 1 }}
                  >
                    <Text style={[styles.activityName, { color: colors.textPrimary }]}>
                      {activity.name}
                    </Text>
                  </Pressable>
                  <View style={[styles.inlineActions, { gap: spacing.sm }]}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${strings.activities.moveUp} ${activity.name}`}
                      disabled={index === 0}
                      onPress={() => void handleReorderActivity(null, rootActivities, index, -1)}
                      style={{ opacity: index === 0 ? 0.35 : 1 }}
                    >
                      <Text style={[styles.linkText, { color: colors.tint }]}>
                        {strings.activities.moveUp}
                      </Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${strings.activities.moveDown} ${activity.name}`}
                      disabled={index === rootActivities.length - 1}
                      onPress={() => void handleReorderActivity(null, rootActivities, index, 1)}
                      style={{ opacity: index === rootActivities.length - 1 ? 0.35 : 1 }}
                    >
                      <Text style={[styles.linkText, { color: colors.tint }]}>
                        {strings.activities.moveDown}
                      </Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${strings.activities.edit} ${activity.name}`}
                      onPress={() =>
                        router.push({ pathname: '/activity-form', params: { id: activity.id } })
                      }
                    >
                      <Text style={[styles.linkText, { color: colors.tint }]}>
                        {strings.activities.edit}
                      </Text>
                    </Pressable>
                  </View>
                </View>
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
  viewToggle: {
    flexDirection: 'row',
  },
  toggleButton: {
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
  categoryHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  expandToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
  },
  flatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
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
