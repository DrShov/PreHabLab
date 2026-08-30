import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, Screen } from '@/components';
import {
  getSixMinuteWalkEligibility,
  type SixMinuteWalkSafetyInput,
} from '@/domain/assessment/fitnessAssessment';
import { colors, radii, spacing, typography } from '@/theme';

export type SixMinuteWalkSafetyItemId =
  | 'CHEST_DISCOMFORT'
  | 'BREATHLESS_AT_REST'
  | 'DIZZINESS_OR_FAINTING'
  | 'ACUTE_ILLNESS_OR_UNCERTAINTY';

type SafetyResponses = Partial<Record<SixMinuteWalkSafetyItemId, boolean>>;

interface SafetyItem {
  readonly id: SixMinuteWalkSafetyItemId;
  readonly label: string;
}

export interface SixMinuteWalkSafetyScreenProps {
  initialResponses?: SafetyResponses;
  initialSelfCheckConfirmed?: boolean;
  onDiscussWithDoctor?: () => void;
  onSkip?: (safety: SixMinuteWalkSafetyInput) => void;
  onStart?: (safety: SixMinuteWalkSafetyInput) => void;
}

const safetyItems: readonly SafetyItem[] = [
  { id: 'CHEST_DISCOMFORT', label: 'Боль, давление или выраженный дискомфорт в груди сейчас' },
  { id: 'BREATHLESS_AT_REST', label: 'Выраженная одышка в покое' },
  { id: 'DIZZINESS_OR_FAINTING', label: 'Головокружение, предобморочное состояние или недавняя потеря сознания' },
  { id: 'ACUTE_ILLNESS_OR_UNCERTAINTY', label: 'Острое недомогание или сомнение в безопасности ходьбы сегодня' },
];

export function SixMinuteWalkSafetyScreen({
  initialResponses,
  initialSelfCheckConfirmed = false,
  onDiscussWithDoctor,
  onSkip,
  onStart,
}: SixMinuteWalkSafetyScreenProps) {
  const [responses, setResponses] = useState<SafetyResponses>(() => initialResponses ?? {});
  const [selfCheckConfirmed, setSelfCheckConfirmed] = useState(initialSelfCheckConfirmed);
  const [isSkipped, setIsSkipped] = useState(false);
  const allAnswered = safetyItems.every((item) => responses[item.id] !== undefined);
  const contraindicationsReported = useMemo(
    () => safetyItems.some((item) => responses[item.id] === true),
    [responses],
  );
  const safety: SixMinuteWalkSafetyInput = {
    contraindicationsReported,
    selfCheckConfirmed: allAnswered && !contraindicationsReported && selfCheckConfirmed,
    skipped: isSkipped,
  };
  const eligibility = getSixMinuteWalkEligibility(safety);

  const chooseResponse = (itemId: SixMinuteWalkSafetyItemId, value: boolean) => {
    setResponses((current) => ({ ...current, [itemId]: value }));
    setSelfCheckConfirmed(false);
  };

  const skip = () => {
    const skippedSafety: SixMinuteWalkSafetyInput = {
      contraindicationsReported,
      selfCheckConfirmed: false,
      skipped: true,
    };
    setIsSkipped(true);
    onSkip?.(skippedSafety);
  };

  const start = () => {
    if (eligibility.canStart) {
      onStart?.(safety);
    }
  };

  return (
    <Screen contentContainerStyle={styles.content} scrollable testID="six-minute-walk-safety-screen">
      <View>
        <Text accessibilityRole="header" allowFontScaling style={styles.title}>
          Перед тестом 6 минут ходьбы
        </Text>
        <Text allowFontScaling style={styles.subtitle}>
          Самопроверка обязательна. Тест можно пропустить без потери других функций приложения.
        </Text>
      </View>

      <Card style={styles.instructionsCard}>
        <Text allowFontScaling style={styles.cardTitle}>Условия проведения</Text>
        <Text allowFontScaling style={styles.cardCopy}>
          Выберите спокойный ровный маршрут. Остановитесь, если почувствуете себя небезопасно. Этот тест является информационным и не определяет готовность к нагрузке.
        </Text>
      </Card>

      {!isSkipped ? (
        <View style={styles.checklist}>
          <Text allowFontScaling style={styles.sectionTitle}>Есть ли у вас сейчас хотя бы один из признаков?</Text>
          {safetyItems.map((item) => {
            const response = responses[item.id];

            return (
              <Card key={item.id} style={styles.checkCard}>
                <Text allowFontScaling style={styles.checkLabel}>{item.label}</Text>
                <View accessibilityRole="radiogroup" style={styles.responseRow}>
                  <Pressable
                    accessibilityLabel={`Есть: ${item.label}`}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: response === true }}
                    onPress={() => chooseResponse(item.id, true)}
                    style={[styles.responseButton, response === true && styles.responseButtonWarning]}
                  >
                    <Text allowFontScaling style={[styles.responseLabel, response === true && styles.responseLabelInverted]}>Есть</Text>
                  </Pressable>
                  <Pressable
                    accessibilityLabel={`Нет: ${item.label}`}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: response === false }}
                    onPress={() => chooseResponse(item.id, false)}
                    style={[styles.responseButton, response === false && styles.responseButtonSelected]}
                  >
                    <Text allowFontScaling style={[styles.responseLabel, response === false && styles.responseLabelInverted]}>Нет</Text>
                  </Pressable>
                </View>
              </Card>
            );
          })}
        </View>
      ) : null}

      {contraindicationsReported && !isSkipped ? (
        <Card style={styles.warningCard}>
          <View accessibilityLiveRegion="polite">
            <Text allowFontScaling style={styles.warningTitle}>Тест не будет запущен</Text>
            <Text allowFontScaling style={styles.warningCopy}>
              Вы отметили признак, при котором лучше не продолжать самопроверку на этом экране. Можно пропустить тест или обсудить подходящий вариант с врачом.
            </Text>
            <Button label="Обсудить с врачом" onPress={onDiscussWithDoctor} style={styles.cardAction} variant="secondary" />
          </View>
        </Card>
      ) : null}

      {!contraindicationsReported && !isSkipped ? (
        <Card style={styles.confirmationCard}>
          <Pressable
            accessibilityLabel="Подтверждаю, что ответил на самопроверку и не отметил противопоказаний"
            accessibilityRole="checkbox"
            accessibilityState={{ checked: safety.selfCheckConfirmed, disabled: !allAnswered }}
            disabled={!allAnswered}
            onPress={() => setSelfCheckConfirmed((current) => !current)}
            style={[styles.confirmationRow, !allAnswered && styles.disabled]}
          >
            <View accessibilityElementsHidden style={[styles.checkbox, safety.selfCheckConfirmed && styles.checkboxChecked]}>
              <Text allowFontScaling={false} style={styles.checkmark}>{safety.selfCheckConfirmed ? '✓' : ''}</Text>
            </View>
            <Text allowFontScaling style={styles.confirmationCopy}>
              Я ответил(а) на все пункты и не отметил(а) признаков выше.
            </Text>
          </Pressable>
          {!allAnswered ? <Text allowFontScaling style={styles.hint}>Сначала выберите «Есть» или «Нет» для каждого пункта.</Text> : null}
        </Card>
      ) : null}

      {isSkipped ? (
        <Card style={styles.skippedCard}>
          <View accessibilityLiveRegion="polite">
            <Text allowFontScaling style={styles.cardTitle}>Тест пропущен</Text>
            <Text allowFontScaling style={styles.cardCopy}>
              Вы сможете вернуться к нему позже из профиля. Цель шагов можно задать вручную.
            </Text>
          </View>
        </Card>
      ) : null}

      {!isSkipped && !contraindicationsReported ? (
        <Button disabled={!eligibility.canStart} label="Перейти к вводу результата" onPress={start} />
      ) : null}
      {!isSkipped ? <Button label="Пропустить тест" onPress={skip} variant="secondary" /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  cardAction: { marginTop: spacing.s16 },
  cardCopy: { ...typography.bodySmall, color: colors.accent6, marginTop: spacing.s4 },
  cardTitle: { ...typography.h2, color: colors.accent },
  checkCard: { gap: spacing.s12 },
  checkLabel: { ...typography.bodySemibold, color: colors.accent },
  checklist: { gap: spacing.s12 },
  checkbox: {
    alignItems: 'center',
    borderColor: colors.accent4,
    borderRadius: radii.r6,
    borderWidth: 1,
    height: 24,
    justifyContent: 'center',
    width: 24,
  },
  checkboxChecked: { backgroundColor: colors.accentAlt, borderColor: colors.accentAlt },
  checkmark: { color: colors.background, fontSize: 16, fontWeight: '700', lineHeight: 20 },
  confirmationCard: { backgroundColor: colors.surface },
  confirmationCopy: { ...typography.bodySmall, color: colors.accent6, flex: 1 },
  confirmationRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.s12, minHeight: 44 },
  content: { gap: spacing.s16, paddingTop: spacing.s24 },
  disabled: { opacity: 0.4 },
  hint: { ...typography.caption, color: colors.textTertiary, marginTop: spacing.s8 },
  instructionsCard: { backgroundColor: colors.surface },
  responseButton: {
    alignItems: 'center',
    borderColor: colors.surfaceAlt,
    borderRadius: radii.pill,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 44,
  },
  responseButtonSelected: { backgroundColor: colors.accentAlt, borderColor: colors.accentAlt },
  responseButtonWarning: { backgroundColor: colors.accent7, borderColor: colors.accent7 },
  responseLabel: { ...typography.bodySemibold, color: colors.accent },
  responseLabelInverted: { color: colors.background },
  responseRow: { flexDirection: 'row', gap: spacing.s8 },
  sectionTitle: { ...typography.h2, color: colors.accent },
  skippedCard: { backgroundColor: colors.surface },
  subtitle: { ...typography.body, color: colors.textTertiary, marginTop: spacing.s4 },
  title: { ...typography.h1, color: colors.accent },
  warningCard: { backgroundColor: colors.background3 },
  warningCopy: { ...typography.bodySmall, color: colors.accent5, marginTop: spacing.s4 },
  warningTitle: { ...typography.h2, color: colors.accent5 },
});
