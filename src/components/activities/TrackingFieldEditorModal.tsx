import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { TrackingFieldType, UnitKind } from '@/domain/enums';
import { UNIT_CATALOGUE, type UnitCode } from '@/domain/units/catalogue';
import { normalizeRequiredName, normalizeTrackingFieldUnit } from '@/domain/validation';
import type { UnitReference } from '@/domain/value-objects';
import { strings } from '@/localization';
import { useAppTheme } from '@/theme';

export interface TrackingFieldFormValue {
  readonly name: string;
  readonly fieldType: TrackingFieldType;
  readonly unit: UnitReference;
}

export interface TrackingFieldEditorModalProps {
  readonly visible: boolean;
  readonly initialValue?: TrackingFieldFormValue | null;
  readonly onCancel: () => void;
  readonly onSubmit: (value: TrackingFieldFormValue) => void;
}

const FIELD_TYPES: readonly TrackingFieldType[] = [
  TrackingFieldType.BOOLEAN,
  TrackingFieldType.NUMERIC,
  TrackingFieldType.TEXT,
  TrackingFieldType.TIME,
];

const DEFAULT_PREDEFINED_UNIT: UnitCode = 'mass.gram';

function TrackingFieldEditorForm({
  initialValue,
  onCancel,
  onSubmit,
}: Omit<TrackingFieldEditorModalProps, 'visible'>) {
  const { colors, spacing } = useAppTheme();
  const [name, setName] = useState(initialValue?.name ?? '');
  const [fieldType, setFieldType] = useState<TrackingFieldType>(
    initialValue?.fieldType ?? TrackingFieldType.NUMERIC,
  );
  const [unitKind, setUnitKind] = useState<UnitKind>(initialValue?.unit.kind ?? UnitKind.NONE);
  const [predefinedCode, setPredefinedCode] = useState<UnitCode>(
    initialValue?.unit.kind === UnitKind.PREDEFINED
      ? (initialValue.unit.code as UnitCode)
      : DEFAULT_PREDEFINED_UNIT,
  );
  const [customLabel, setCustomLabel] = useState(
    initialValue?.unit.kind === UnitKind.CUSTOM ? initialValue.unit.label : '',
  );
  const [error, setError] = useState<string | null>(null);

  const handleSave = () => {
    try {
      const normalizedName = normalizeRequiredName(name, 'Tracking field name');
      const rawUnit: UnitReference =
        fieldType !== TrackingFieldType.NUMERIC || unitKind === UnitKind.NONE
          ? { kind: 'none' }
          : unitKind === UnitKind.PREDEFINED
            ? { kind: 'predefined', code: predefinedCode }
            : { kind: 'custom', label: customLabel };
      const normalizedUnit = normalizeTrackingFieldUnit(fieldType, rawUnit);

      setError(null);
      onSubmit({
        name: normalizedName,
        fieldType,
        unit: normalizedUnit,
      });
    } catch (validationError) {
      setError(
        validationError instanceof Error
          ? validationError.message
          : strings.activities.activityForm.fieldNameRequired,
      );
    }
  };

  return (
    <View
      style={[
        styles.sheet,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          padding: spacing.lg,
          gap: spacing.md,
        },
      ]}
    >
      <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>
        {initialValue
          ? strings.activities.activityForm.editField
          : strings.activities.activityForm.addField}
      </Text>

      <ScrollView contentContainerStyle={{ gap: spacing.md }}>
        <View style={{ gap: spacing.xs }}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>
            {strings.activities.activityForm.fieldNameLabel}
          </Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={strings.activities.activityForm.fieldNamePlaceholder}
            placeholderTextColor={colors.textSecondary}
            style={[
              styles.input,
              {
                color: colors.textPrimary,
                borderColor: colors.border,
                backgroundColor: colors.background,
                padding: spacing.sm,
              },
            ]}
          />
        </View>

        <View style={{ gap: spacing.xs }}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>
            {strings.activities.activityForm.fieldTypeLabel}
          </Text>
          <View style={styles.chipGroup}>
            {FIELD_TYPES.map((type) => {
              const selected = fieldType === type;
              return (
                <Pressable
                  key={type}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    setFieldType(type);
                    if (type !== TrackingFieldType.NUMERIC) {
                      setUnitKind(UnitKind.NONE);
                    }
                  }}
                  style={[
                    styles.chip,
                    {
                      borderColor: selected ? colors.tint : colors.border,
                      backgroundColor: selected ? colors.tint : colors.background,
                      paddingVertical: spacing.xs,
                      paddingHorizontal: spacing.sm,
                    },
                  ]}
                >
                  <Text
                    style={[styles.chipText, { color: selected ? '#FFFFFF' : colors.textPrimary }]}
                  >
                    {strings.activities.activityForm.fieldTypes[type]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {fieldType === TrackingFieldType.NUMERIC ? (
          <View style={{ gap: spacing.xs }}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>
              {strings.activities.activityForm.unitKindLabel}
            </Text>
            <View style={styles.chipGroup}>
              {(
                [
                  [UnitKind.NONE, strings.activities.activityForm.unitNone],
                  [UnitKind.PREDEFINED, strings.activities.activityForm.unitPredefined],
                  [UnitKind.CUSTOM, strings.activities.activityForm.unitCustom],
                ] as const
              ).map(([kind, label]) => {
                const selected = unitKind === kind;
                return (
                  <Pressable
                    key={kind}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setUnitKind(kind)}
                    style={[
                      styles.chip,
                      {
                        borderColor: selected ? colors.tint : colors.border,
                        backgroundColor: selected ? colors.tint : colors.background,
                        paddingVertical: spacing.xs,
                        paddingHorizontal: spacing.sm,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: selected ? '#FFFFFF' : colors.textPrimary },
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {unitKind === UnitKind.PREDEFINED ? (
              <View style={[styles.chipGroup, { marginTop: spacing.xs }]}>
                {UNIT_CATALOGUE.map((unit) => {
                  const selected = predefinedCode === unit.code;
                  return (
                    <Pressable
                      key={unit.code}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => setPredefinedCode(unit.code)}
                      style={[
                        styles.chip,
                        {
                          borderColor: selected ? colors.tint : colors.border,
                          backgroundColor: selected ? colors.tint : colors.background,
                          paddingVertical: spacing.xs,
                          paddingHorizontal: spacing.sm,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          { color: selected ? '#FFFFFF' : colors.textPrimary },
                        ]}
                      >
                        {`${unit.displayName} (${unit.symbol})`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            {unitKind === UnitKind.CUSTOM ? (
              <View style={{ gap: spacing.xs, marginTop: spacing.xs }}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>
                  {strings.activities.activityForm.customUnitLabel}
                </Text>
                <TextInput
                  value={customLabel}
                  onChangeText={setCustomLabel}
                  placeholder={strings.activities.activityForm.customUnitPlaceholder}
                  placeholderTextColor={colors.textSecondary}
                  style={[
                    styles.input,
                    {
                      color: colors.textPrimary,
                      borderColor: colors.border,
                      backgroundColor: colors.background,
                      padding: spacing.sm,
                    },
                  ]}
                />
              </View>
            ) : null}
          </View>
        ) : null}

        {error ? <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text> : null}
      </ScrollView>

      <View style={[styles.actions, { gap: spacing.sm }]}>
        <Pressable
          accessibilityRole="button"
          onPress={onCancel}
          style={[
            styles.actionButton,
            {
              borderColor: colors.border,
              borderWidth: StyleSheet.hairlineWidth,
              paddingVertical: spacing.sm,
              paddingHorizontal: spacing.md,
            },
          ]}
        >
          <Text style={[styles.secondaryText, { color: colors.textPrimary }]}>
            {strings.activities.cancel}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={handleSave}
          style={[
            styles.actionButton,
            {
              backgroundColor: colors.tint,
              paddingVertical: spacing.sm,
              paddingHorizontal: spacing.md,
            },
          ]}
        >
          <Text style={styles.primaryText}>{strings.activities.save}</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function TrackingFieldEditorModal({
  visible,
  initialValue,
  onCancel,
  onSubmit,
}: TrackingFieldEditorModalProps) {
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        {visible ? (
          <TrackingFieldEditorForm
            key={initialValue ? `edit-${initialValue.name}-${initialValue.fieldType}` : 'create'}
            initialValue={initialValue}
            onCancel={onCancel}
            onSubmit={onSubmit}
          />
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  sheet: {
    maxHeight: '85%',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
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
  chipText: {
    fontSize: 13,
    fontWeight: '500',
  },
  errorText: {
    fontSize: 14,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  actionButton: {
    borderRadius: 8,
  },
  primaryText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  secondaryText: {
    fontSize: 15,
    fontWeight: '500',
  },
});
