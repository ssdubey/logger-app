import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import type { Category } from '@/domain/entities';
import { strings } from '@/localization';
import { useAppDependencies } from '@/providers';
import {
  collectDescendantCategoryIds,
  createCategory,
  loadActivityHierarchy,
  moveCategory,
  renameCategory,
} from '@/services/application';
import { useAppTheme } from '@/theme';

export default function CategoryFormScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; parentId?: string }>();
  const isEditing = typeof params.id === 'string' && params.id.length > 0;
  const initialParentId =
    typeof params.parentId === 'string' && params.parentId.length > 0 ? params.parentId : null;

  const { colors, spacing } = useAppTheme();
  const appDependencies = useAppDependencies();

  const [name, setName] = useState('');
  const [originalParentId, setOriginalParentId] = useState<string | null>(initialParentId);
  const [parentId, setParentId] = useState<string | null>(initialParentId);
  const [allCategories, setAllCategories] = useState<readonly Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (appDependencies.status !== 'ready') {
      return;
    }

    let isMounted = true;
    const { repositories } = appDependencies.dependencies;

    void (async () => {
      try {
        const hierarchy = await loadActivityHierarchy(repositories);
        if (!isMounted) {
          return;
        }
        setAllCategories(hierarchy.allCategories);

        if (isEditing && params.id) {
          const category = await repositories.categories.findById(params.id);
          if (!isMounted) {
            return;
          }
          if (!category || category.archivedAt !== null || category.deletedAt !== null) {
            setError('Category was not found or is inactive.');
          } else {
            setName(category.name);
            setParentId(category.parentId);
            setOriginalParentId(category.parentId);
          }
        }
      } catch (loadError) {
        if (isMounted) {
          setError(loadError instanceof Error ? loadError.message : 'Unable to load category.');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [appDependencies, isEditing, params.id]);

  const handleSave = async () => {
    if (appDependencies.status !== 'ready' || saving) {
      return;
    }

    setError(null);
    setSaving(true);
    try {
      const { transactions, idGenerator } = appDependencies.dependencies;
      if (isEditing && params.id) {
        await renameCategory(transactions, { id: params.id, name });
        if (parentId !== originalParentId) {
          await moveCategory(transactions, { id: params.id, destinationParentId: parentId });
        }
      } else {
        await createCategory(transactions, idGenerator, { name, parentId });
      }
      router.back();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : strings.activities.categoryForm.nameRequired,
      );
    } finally {
      setSaving(false);
    }
  };

  const excludedIds =
    isEditing && params.id
      ? collectDescendantCategoryIds(allCategories, params.id)
      : new Set<string>();
  const availableParents = allCategories.filter((category) => !excludedIds.has(category.id));

  return (
    <>
      <Stack.Screen
        options={{
          title: isEditing
            ? strings.activities.categoryForm.editTitle
            : strings.activities.categoryForm.createTitle,
        }}
      />
      {loading || appDependencies.status === 'initializing' ? (
        <View style={[styles.centered, { backgroundColor: colors.background }]}>
          <ActivityIndicator color={colors.tint} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.container,
            { backgroundColor: colors.background, padding: spacing.lg, gap: spacing.md },
          ]}
        >
          <View style={{ gap: spacing.xs }}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>
              {strings.activities.categoryForm.nameLabel}
            </Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={strings.activities.categoryForm.namePlaceholder}
              placeholderTextColor={colors.textSecondary}
              style={[
                styles.input,
                {
                  color: colors.textPrimary,
                  borderColor: colors.border,
                  backgroundColor: colors.surface,
                  padding: spacing.md,
                },
              ]}
            />
          </View>

          <View style={{ gap: spacing.xs }}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>
              {strings.activities.categoryForm.parentLabel}
            </Text>
            <View style={styles.chipGroup}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: parentId === null }}
                onPress={() => setParentId(null)}
                style={[
                  styles.chip,
                  {
                    borderColor: parentId === null ? colors.tint : colors.border,
                    backgroundColor: parentId === null ? colors.tint : colors.surface,
                    paddingVertical: spacing.xs,
                    paddingHorizontal: spacing.sm,
                  },
                ]}
              >
                <Text
                  style={{
                    color: parentId === null ? '#FFFFFF' : colors.textPrimary,
                    fontSize: 14,
                  }}
                >
                  {strings.activities.categoryForm.rootOption}
                </Text>
              </Pressable>
              {availableParents.map((category) => {
                const selected = parentId === category.id;
                return (
                  <Pressable
                    key={category.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setParentId(category.id)}
                    style={[
                      styles.chip,
                      {
                        borderColor: selected ? colors.tint : colors.border,
                        backgroundColor: selected ? colors.tint : colors.surface,
                        paddingVertical: spacing.xs,
                        paddingHorizontal: spacing.sm,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: selected ? '#FFFFFF' : colors.textPrimary,
                        fontSize: 14,
                      }}
                    >
                      {category.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {error ? <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text> : null}

          <View style={[styles.actions, { gap: spacing.sm, marginTop: spacing.sm }]}>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.back()}
              style={[
                styles.button,
                {
                  borderColor: colors.border,
                  borderWidth: StyleSheet.hairlineWidth,
                  paddingVertical: spacing.sm,
                  paddingHorizontal: spacing.md,
                },
              ]}
            >
              <Text style={{ color: colors.textPrimary, fontSize: 15, fontWeight: '500' }}>
                {strings.activities.cancel}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={() => void handleSave()}
              style={[
                styles.button,
                {
                  backgroundColor: colors.tint,
                  opacity: saving ? 0.6 : 1,
                  paddingVertical: spacing.sm,
                  paddingHorizontal: spacing.md,
                },
              ]}
            >
              <Text style={styles.primaryText}>
                {saving ? strings.activities.saving : strings.activities.save}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: {
    flexGrow: 1,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
  },
  input: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
    fontSize: 16,
  },
  chipGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
  },
  errorText: {
    fontSize: 14,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  button: {
    borderRadius: 8,
  },
  primaryText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
});
