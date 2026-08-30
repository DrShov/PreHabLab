import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, Card, Screen } from '@/components';
import { colors, radii, spacing, typography } from '@/theme';

import { type BiologicalSex, sampleProfile } from './profileModels';

export interface ProfileQuestionnaireScreenProps {
  readonly initialProfile?: Partial<{
    age: number;
    heightCm: number;
    name: string;
    sex: BiologicalSex;
    timeZone: string;
    weightKg: number;
  }>;
  readonly onComplete?: (profile: {
    age: number;
    heightCm: number;
    name: string;
    sex: BiologicalSex;
    timeZone: string;
    weightKg: number;
  }) => void;
  readonly onSkip?: () => void;
}

interface FieldProps {
  readonly keyboardType?: 'decimal-pad' | 'numeric';
  readonly label: string;
  readonly onChangeText: (value: string) => void;
  readonly value: string;
}

function Field({ keyboardType, label, onChangeText, value }: FieldProps) {
  return (
    <View>
      <Text allowFontScaling style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        keyboardType={keyboardType}
        onChangeText={onChangeText}
        placeholderTextColor={colors.textTertiary}
        style={styles.input}
        value={value}
      />
    </View>
  );
}

const sexOptions: readonly { readonly label: string; readonly value: BiologicalSex }[] = [
  { label: 'Женский', value: 'FEMALE' },
  { label: 'Мужской', value: 'MALE' },
  { label: 'Не указывать', value: 'NOT_SPECIFIED' },
];

export function ProfileQuestionnaireScreen({ initialProfile, onComplete, onSkip }: ProfileQuestionnaireScreenProps) {
  const values = { ...sampleProfile, ...initialProfile };
  const [name, setName] = useState(values.name);
  const [age, setAge] = useState(values.age ? String(values.age) : '');
  const [heightCm, setHeightCm] = useState(values.heightCm ? String(values.heightCm) : '');
  const [weightKg, setWeightKg] = useState(values.weightKg ? String(values.weightKg) : '');
  const [timeZone, setTimeZone] = useState(values.timeZone);
  const [sex, setSex] = useState<BiologicalSex>(values.sex ?? 'NOT_SPECIFIED');
  const canSubmit = name.trim().length > 0
    && Number(age) > 0
    && Number(heightCm) > 0
    && Number(weightKg.replace(',', '.')) > 0
    && timeZone.trim().length > 0;

  const complete = () => {
    if (!canSubmit) {
      return;
    }

    onComplete?.({
      age: Number(age),
      heightCm: Number(heightCm),
      name: name.trim(),
      sex,
      timeZone: timeZone.trim(),
      weightKg: Number(weightKg.replace(',', '.')),
    });
  };

  return (
    <Screen contentContainerStyle={styles.content} scrollable testID="profile-questionnaire-screen">
      <View>
        <Text accessibilityRole="header" allowFontScaling style={styles.title}>Немного о вас</Text>
        <Text allowFontScaling style={styles.subtitle}>Эти данные помогут настроить приложение. Их можно изменить позже.</Text>
      </View>

      <Card style={styles.noticeCard}>
        <Text allowFontScaling style={styles.noticeTitle}>Важно</Text>
        <Text allowFontScaling style={styles.noticeCopy}>ПреабЛаб не является медицинским изделием и не заменяет консультацию врача.</Text>
      </Card>

      <Card style={styles.form}>
        <Field label="Имя" onChangeText={setName} value={name} />
        <Field keyboardType="numeric" label="Возраст" onChangeText={setAge} value={age} />
        <View>
          <Text allowFontScaling style={styles.label}>Пол</Text>
          <View accessibilityRole="radiogroup" style={styles.optionList}>
            {sexOptions.map((option) => {
              const selected = option.value === sex;
              return (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  key={option.value}
                  onPress={() => setSex(option.value)}
                  style={[styles.option, selected && styles.optionSelected]}
                >
                  <Text allowFontScaling style={[styles.optionLabel, selected && styles.optionLabelSelected]}>{option.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <Field keyboardType="numeric" label="Рост, см" onChangeText={setHeightCm} value={heightCm} />
        <Field keyboardType="decimal-pad" label="Вес, кг" onChangeText={setWeightKg} value={weightKg} />
        <Field label="Часовой пояс" onChangeText={setTimeZone} value={timeZone} />
        <Text allowFontScaling style={styles.fieldHint}>Например, Europe/Moscow. Новый часовой пояс применяется только к будущим дням.</Text>
      </Card>

      <Button disabled={!canSubmit} label="Сохранить и продолжить" onPress={complete} />
      <Button label="Заполню позже" onPress={onSkip} variant="secondary" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.s16, paddingTop: spacing.s24 },
  fieldHint: { ...typography.caption, color: colors.textTertiary, marginTop: -spacing.s8 },
  form: { gap: spacing.s16 },
  input: {
    ...typography.body,
    borderColor: colors.surfaceAlt,
    borderRadius: radii.r12,
    borderWidth: 1,
    color: colors.accent,
    marginTop: spacing.s6,
    minHeight: 56,
    paddingHorizontal: spacing.s16,
  },
  label: { ...typography.bodySemibold, color: colors.accent },
  noticeCard: { backgroundColor: colors.background3 },
  noticeCopy: { ...typography.bodySmall, color: colors.accent6, marginTop: spacing.s4 },
  noticeTitle: { ...typography.bodySemibold, color: colors.accent5 },
  option: { borderColor: colors.surfaceAlt, borderRadius: radii.pill, borderWidth: 1, minHeight: 44, paddingHorizontal: spacing.s16, justifyContent: 'center' },
  optionLabel: { ...typography.bodySmall, color: colors.accent },
  optionLabelSelected: { color: colors.background },
  optionList: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s8, marginTop: spacing.s8 },
  optionSelected: { backgroundColor: colors.accentAlt, borderColor: colors.accentAlt },
  subtitle: { ...typography.body, color: colors.textTertiary, marginTop: spacing.s4 },
  title: { ...typography.h1, color: colors.accent },
});
