import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  TrackingFieldEditorModal,
  type TrackingFieldFormValue,
} from '@/components/activities/TrackingFieldEditorModal';
import type { Category, TrackingField } from '@/domain/entities';
import { UNIT_CATALOGUE } from '@/domain/units/catalogue';
import { strings } from '@/localization';
import { useAppDependencies } from '@/providers';
import {
  createActivity,
  createTrackingField,
  deleteTrackingField,
  loadActivityDetail,
  loadActivityHierarchy,
  moveActivity,
  renameActivity,
  reorderTrackingFields,
  updateTrackingField,
} from '@/services/application';
import { useAppTheme } from '@/theme';

function formatFieldSubtitle(field: TrackingFieldFormValue): string {
  const typeLabel = strings.activities.activityForm.fieldTypeShort[field.fieldType];
  if (field.unit.kind === 'predefined') {
    const unitCode = field.unit.code;
    const unit = UNIT_CATALOGUE.find((item) => item.code === unitCode);
    return unit ? `${typeLabel} · ${unit.symbol}` : typeLabel;
  }
  if (field.unit.kind === 'custom') {
    return `${typeLabel} · ${field.unit.label}`;
  }
  return typeLabel;
}

export default function ActivityFormScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; categoryId?: string }>();
  const isEditing = typeof params.id === 'string' && params.id.length > 0;
  const initialCategoryId =
    typeof params.categoryId === 'string' && params.categoryId.length > 0
      ? params.categoryId
      : null;

  const { colors, spacing } = useAppTheme();
  const appDependencies = useAppDependencies();

  const [name, setName] = useState('');
  const [originalCategoryId, setOriginalCategoryId] = useState<string | null>(initialCategoryId);
  const [categoryId, setCategoryId] = useState<string | null>(initialCategoryId);
  const [allCategories, setAllCategories] = useState<readonly Category[]>([]);
  const [persistedFields, setPersistedFields] = useState<readonly TrackingField[]>([]);
  const [draftFields, setDraftFields] = useState<readonly TrackingFieldFormValue[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [editorVisible, setEditorVisible] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [editorInitialValue, setEditorInitialValue] = useState<TrackingFieldFormValue | null>(null);

  const reloadDetail = useCallback(async () => {
    if (appDependencies.status !== 'ready' || !isEditing || !params.id) {
      return;
    }

    const detail = await loadActivityDetail(appDependencies.dependencies.repositories, params.id);
    setName(detail.activity.name);
    setCategoryId(detail.activity.categoryId);
    setPersistedFields(detail.fields);
  }, [appDependencies, isEditing, params.id]);

  useEffect(() => {
    if (appDependencies.status !== 'ready') {
      return;
    }

    let isMounted = true;
    void (async () => {
      try {
        const hierarchy = await loadActivityHierarchy(appDependencies.dependencies.repositories);
        if (!isMounted) {
          return;
        }
        setAllCategories(hierarchy.allCategories);

        if (isEditing && params.id) {
          const detail = await loadActivityDetail(
            appDependencies.dependencies.repositories,
            params.id,
          );
          if (!isMounted) {
            return;
          }
          setName(detail.activity.name);
          setCategoryId(detail.activity.categoryId);
          setOriginalCategoryId(detail.activity.categoryId);
          setPersistedFields(detail.fields);
        }
      } catch (loadError) {
        if (isMounted) {
          setError(loadError instanceof Error ? loadError.message : 'Unable to load activity.');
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

  const handleSaveActivity = async () => {
    if (appDependencies.status !== 'ready' || saving) {
      return;
    }

    setError(null);
    setSaving(true);
    try {
      const { transactions, idGenerator } = appDependencies.dependencies;
      if (isEditing && params.id) {
        await renameActivity(transactions, { id: params.id, name });
        if (categoryId !== originalCategoryId) {
          await moveActivity(transactions, { id: params.id, destinationCategoryId: categoryId });
        }
      } else {
        await createActivity(transactions, idGenerator, {
          name,
          categoryId,
          fields: draftFields,
        });
      }
      router.back();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : strings.activities.activityForm.nameRequired,
      );
    } finally {
      setSaving(false);
    }
  };

  const openAddField = () => {
    setEditingIndex(null);
    setEditingFieldId(null);
    setEditorInitialValue(null);
    setEditorVisible(true);
  };

  const openEditField = (field: TrackingFieldFormValue, index: number, id?: string) => {
    setEditingIndex(index);
    setEditingFieldId(id ?? null);
    setEditorInitialValue(field);
    setEditorVisible(true);
  };

  const handleSubmitField = async (value: TrackingFieldFormValue) => {
    setEditorVisible(false);
    setError(null);

    if (!isEditing || !params.id) {
      setDraftFields((current) => {
        if (editingIndex === null) {
          return [...current, value];
        }
        return current.map((item, idx) => (idx === editingIndex ? value : item));
      });
      return;
    }

    if (appDependencies.status !== 'ready') {
      return;
    }

    try {
      const { transactions, idGenerator } = appDependencies.dependencies;
      if (editingFieldId) {
        await updateTrackingField(transactions, {
          id: editingFieldId,
          name: value.name,
          fieldType: value.fieldType,
          unit: value.unit,
        });
      } else {
        await createTrackingField(transactions, idGenerator, {
          activityId: params.id,
          name: value.name,
          fieldType: value.fieldType,
          unit: value.unit,
        });
      }
      await reloadDetail();
    } catch (fieldError) {
      setError(fieldError instanceof Error ? fieldError.message : 'Unable to save tracking field.');
    }
  };

  const handleDeleteField = async (index: number, id?: string) => {
    setError(null);
    if (!isEditing || !params.id) {
      setDraftFields((current) => current.filter((_, idx) => idx !== index));
      return;
    }

    if (appDependencies.status !== 'ready' || !id) {
      return;
    }

    try {
      await deleteTrackingField(appDependencies.dependencies.transactions, { id });
      await reloadDetail();
    } catch (fieldError) {
      setError(
        fieldError instanceof Error ? fieldError.message : 'Unable to delete tracking field.',
      );
    }
  };

  const handleMoveField = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (!isEditing || !params.id) {
      if (targetIndex < 0 || targetIndex >= draftFields.length) {
        return;
      }
      setDraftFields((current) => {
        const next = [...current];
        const [moved] = next.splice(index, 1);
        if (moved) {
          next.splice(targetIndex, 0, moved);
        }
        return next;
      });
      return;
    }

    if (
      appDependencies.status !== 'ready' ||
      targetIndex < 0 ||
      targetIndex >= persistedFields.length
    ) {
      return;
    }

    const ids = persistedFields.map((field) => field.id);
    const [movedId] = ids.splice(index, 1);
    if (!movedId) {
      return;
    }
    ids.splice(targetIndex, 0, movedId);

    setError(null);
    try {
      await reorderTrackingFields(appDependencies.dependencies.transactions, {
        activityId: params.id,
        orderedFieldIds: ids,
      });
      await reloadDetail();
    } catch (reorderError) {
      setError(
        reorderError instanceof Error ? reorderError.message : 'Unable to reorder tracking fields.',
      );
    }
  };

  const displayFields: readonly (TrackingFieldFormValue & { readonly id?: string })[] = isEditing
    ? persistedFields
    : draftFields;

  return (
    <>
      <Stack.Screen
        options={{
          title: isEditing
            ? strings.activities.activityForm.editTitle
            : strings.activities.activityForm.createTitle,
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
            { backgroundColor: colors.background, padding: spacing.lg, gap: spacing.lg },
          ]}
        >
          <View style={{ gap: spacing.xs }}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>
              {strings.activities.activityForm.nameLabel}
            </Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={strings.activities.activityForm.namePlaceholder}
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
              {strings.activities.activityForm.parentLabel}
            </Text>
            <View style={styles.chipGroup}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: categoryId === null }}
                onPress={() => setCategoryId(null)}
                style={[
                  styles.chip,
                  {
                    borderColor: categoryId === null ? colors.tint : colors.border,
                    backgroundColor: categoryId === null ? colors.tint : colors.surface,
                    paddingVertical: spacing.xs,
                    paddingHorizontal: spacing.sm,
                  },
                ]}
              >
                <Text
                  style={{
                    color: categoryId === null ? '#FFFFFF' : colors.textPrimary,
                    fontSize: 14,
                  }}
                >
                  {strings.activities.activityForm.rootOption}
                </Text>
              </Pressable>
              {allCategories.map((category) => {
                const selected = categoryId === category.id;
                return (
                  <Pressable
                    key={category.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setCategoryId(category.id)}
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

          <View style={{ gap: spacing.sm }}>
            <View style={styles.sectionHeaderRow}>
              <Text
                accessibilityRole="header"
                style={[styles.sectionTitle, { color: colors.textPrimary }]}
              >
                {strings.activities.activityForm.fieldsTitle}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={openAddField}
                style={[
                  styles.smallButton,
                  {
                    borderColor: colors.tint,
                    borderWidth: StyleSheet.hairlineWidth,
                    paddingVertical: spacing.xs,
                    paddingHorizontal: spacing.sm,
                  },
                ]}
              >
                <Text style={{ color: colors.tint, fontSize: 13, fontWeight: '600' }}>
                  {strings.activities.activityForm.addField}
                </Text>
              </Pressable>
            </View>

            {displayFields.length === 0 ? (
              <Text style={{ color: colors.textSecondary, fontSize: 14 }}>
                {strings.activities.activityForm.fieldsEmpty}
              </Text>
            ) : (
              <View
                style={[
                  styles.sectionCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                {displayFields.map((field, index) => (
                  <View
                    key={field.id ?? `draft-${index}`}
                    style={[
                      styles.fieldRow,
                      {
                        padding: spacing.md,
                        borderTopColor: colors.border,
                        borderTopWidth: index === 0 ? 0 : StyleSheet.hairlineWidth,
                        gap: spacing.xs,
                      },
                    ]}
                  >
                    <View style={styles.fieldInfo}>
                      <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '500' }}>
                        {field.name}
                      </Text>
                      <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                        {formatFieldSubtitle(field)}
                      </Text>
                    </View>
                    <View style={[styles.fieldActions, { gap: spacing.xs }]}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`${strings.activities.moveUp} ${field.name}`}
                        disabled={index === 0}
                        onPress={() => void handleMoveField(index, -1)}
                        style={{ opacity: index === 0 ? 0.35 : 1, padding: spacing.xs }}
                      >
                        <Text style={{ color: colors.tint, fontSize: 13 }}>
                          {strings.activities.moveUp}
                        </Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`${strings.activities.moveDown} ${field.name}`}
                        disabled={index === displayFields.length - 1}
                        onPress={() => void handleMoveField(index, 1)}
                        style={{
                          opacity: index === displayFields.length - 1 ? 0.35 : 1,
                          padding: spacing.xs,
                        }}
                      >
                        <Text style={{ color: colors.tint, fontSize: 13 }}>
                          {strings.activities.moveDown}
                        </Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`${strings.activities.edit} ${field.name}`}
                        onPress={() => openEditField(field, index, field.id)}
                        style={{ padding: spacing.xs }}
                      >
                        <Text style={{ color: colors.tint, fontSize: 13 }}>
                          {strings.activities.edit}
                        </Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`${strings.activities.delete} ${field.name}`}
                        onPress={() => void handleDeleteField(index, field.id)}
                        style={{ padding: spacing.xs }}
                      >
                        <Text style={{ color: colors.error, fontSize: 13 }}>
                          {strings.activities.delete}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>

          {error ? <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text> : null}

          <View style={[styles.actions, { gap: spacing.sm }]}>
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
              onPress={() => void handleSaveActivity()}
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

      <TrackingFieldEditorModal
        visible={editorVisible}
        initialValue={editorInitialValue}
        onCancel={() => setEditorVisible(false)}
        onSubmit={(value) => void handleSubmitField(value)}
      />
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
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  smallButton: {
    borderRadius: 8,
  },
  sectionCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    overflow: 'hidden',
  },
  fieldRow: {
    flexDirection: 'column',
  },
  fieldInfo: {
    gap: 2,
  },
  fieldActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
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
