import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, Card, Screen } from '@/components';
import { colors, radii, spacing, typography } from '@/theme';

import { isIsoDate, sampleGoals } from './profileModels';

export interface OperationSetup {
  readonly goals: {
    motivationEvents: number;
    proteinGrams: number;
    steps: number;
  };
  readonly surgeryDate?: string;
}

export interface SetupOperationScreenProps {
  readonly initialGoals?: Partial<OperationSetup['goals']>;
  readonly initialSurgeryDate?: string;
  readonly onComplete?: (setup: OperationSetup) => void;
  readonly onSkipOperationDate?: () => void;
}

interface GoalFieldProps {
  readonly label: string;
  readonly onChangeText: (value: string) => void;
  readonly suffix: string;
  readonly value: string;
}

function GoalField({ label, onChangeText, suffix, value }: GoalFieldProps) {
  return (
    <View style={styles.field}>
      <Text allowFontScaling style={styles.fieldLabel}>{label}</Text>
      <View style={styles.inputRow}>
        <TextInput
          accessibilityLabel={label}
          keyboardType="numeric"
          onChangeText={onChangeText}
          style={styles.input}
          value={value}
        />
        <Text allowFontScaling style={styles.suffix}>{suffix}</Text>
      </View>
    </View>
  );
}

export function SetupOperationScreen({
  initialGoals,
  initialSurgeryDate,
  onComplete,
  onSkipOperationDate,
}: SetupOperationScreenProps) {
  const goals = { ...sampleGoals, ...initialGoals };
  const [surgeryDate, setSurgeryDate] = useState(initialSurgeryDate ?? '');
  const [steps, setSteps] = useState(String(goals.steps));
  const [proteinGrams, setProteinGrams] = useState(String(goals.proteinGrams));
  const [motivationEvents, setMotivationEvents] = useState(String(goals.motivationEvents));
  const [submitted, setSubmitted] = useState(false);
  const isDateValid = surgeryDate.length === 0 || isIsoDate(surgeryDate);
  const parsedGoals = {
    motivationEvents: Number(motivationEvents),
    proteinGrams: Number(proteinGrams),
    steps: Number(steps),
  };
  const goalsAreValid = Object.values(parsedGoals).every((value) => Number.isFinite(value) && value > 0);
  const canSubmit = isDateValid && goalsAreValid;

  const complete = () => {
    setSubmitted(true);
    if (!canSubmit) {
      return;
    }

    onComplete?.({
      goals: parsedGoals,
      surgeryDate: surgeryDate || undefined,
    });
  };

  const skipDate = () => {
    setSurgeryDate('');
    onSkipOperationDate?.();
  };

  return (
    <Screen contentContainerStyle={styles.content} scrollable testID="setup-operation-screen">
      <View>
        <Text accessibilityRole="header" allowFontScaling style={styles.title}>Дата операции и цели</Text>
        <Text allowFontScaling style={styles.subtitle}>Дата операции необязательна. Цели должны быть положительными и действуют для новых дней.</Text>
      </View>

      <Card style={styles.operationCard}>
        <Text allowFontScaling style={styles.cardTitle}>Плановая дата операции</Text>
        <TextInput
          accessibilityLabel="Дата операции в формате год-месяц-день"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={10}
          onChangeText={setSurgeryDate}
          placeholder="ГГГГ-ММ-ДД"
          placeholderTextColor={colors.textTertiary}
          style={[styles.dateInput, submitted && !isDateValid && styles.dateInputError]}
          value={surgeryDate}
        />
        {submitted && !isDateValid ? <Text accessibilityLiveRegion="polite" allowFontScaling style={styles.error}>Введите существующую дату в формате ГГГГ-ММ-ДД.</Text> : null}
        <Text allowFontScaling style={styles.cardCopy}>
          Если дата неизвестна, приложение сохранит все функции в режиме здорового образа жизни без обратного отсчёта.
        </Text>
        <Button label="Дата пока неизвестна" onPress={skipDate} style={styles.inlineAction} variant="secondary" />
      </Card>

      <Card style={styles.goalsCard}>
        <Text allowFontScaling style={styles.cardTitle}>Ежедневные цели</Text>
        <GoalField label="Шаги" onChangeText={setSteps} suffix="шагов" value={steps} />
        <GoalField label="Белок" onChangeText={setProteinGrams} suffix="г" value={proteinGrams} />
        <GoalField label="Мотивирующие события" onChangeText={setMotivationEvents} suffix="события" value={motivationEvents} />
        {submitted && !goalsAreValid ? <Text accessibilityLiveRegion="polite" allowFontScaling style={styles.error}>Укажите положительное значение для каждой цели.</Text> : null}
      </Card>

      <Button disabled={!canSubmit} label="Сохранить настройки" onPress={complete} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  cardCopy: { ...typography.bodySmall, color: colors.accent6, marginTop: spacing.s8 },
  cardTitle: { ...typography.h2, color: colors.accent },
  content: { gap: spacing.s16, paddingTop: spacing.s24 },
  dateInput: {
    ...typography.body,
    borderColor: colors.surfaceAlt,
    borderRadius: radii.r12,
    borderWidth: 1,
    color: colors.accent,
    marginTop: spacing.s12,
    minHeight: 56,
    paddingHorizontal: spacing.s16,
  },
  dateInputError: { borderColor: colors.accent7 },
  error: { ...typography.caption, color: colors.accent8, marginTop: spacing.s6 },
  field: { gap: spacing.s6 },
  fieldLabel: { ...typography.bodySemibold, color: colors.accent },
  goalsCard: { gap: spacing.s16 },
  inlineAction: { marginTop: spacing.s12 },
  input: { ...typography.bodyLargeBold, color: colors.accent, flex: 1, minHeight: 56, paddingHorizontal: spacing.s16 },
  inputRow: { alignItems: 'center', borderColor: colors.surfaceAlt, borderRadius: radii.r12, borderWidth: 1, flexDirection: 'row', overflow: 'hidden' },
  operationCard: { backgroundColor: colors.surface },
  subtitle: { ...typography.body, color: colors.textTertiary, marginTop: spacing.s4 },
  suffix: { ...typography.bodySmall, color: colors.textTertiary, paddingHorizontal: spacing.s16 },
  title: { ...typography.h1, color: colors.accent },
});
