import { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, Card, Screen } from '@/components';
import {
  calculateSixMinuteWalkAssessment,
  getSixMinuteWalkEligibility,
  type SixMinuteWalkAssessment,
  type SixMinuteWalkSafetyInput,
} from '@/domain/assessment/fitnessAssessment';
import { colors, radii, spacing, typography } from '@/theme';

export interface SixMinuteWalkResultScreenProps {
  initialDistanceM?: number;
  onComplete?: (assessment: SixMinuteWalkAssessment) => void;
  onReturnToSafety?: () => void;
  safety: SixMinuteWalkSafetyInput;
}

function formatRuNumber(value: number): string {
  return new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 }).format(value);
}

export function SixMinuteWalkResultScreen({
  initialDistanceM,
  onComplete,
  onReturnToSafety,
  safety,
}: SixMinuteWalkResultScreenProps) {
  const [distance, setDistance] = useState(
    initialDistanceM === undefined ? '' : String(initialDistanceM),
  );
  const eligibility = getSixMinuteWalkEligibility(safety);
  const parsedDistance = Number(distance.replace(',', '.'));
  const hasWholeDistance = Number.isInteger(parsedDistance) && parsedDistance >= 0 && parsedDistance <= 1000;
  const calculation = useMemo(
    () =>
      eligibility.canStart && hasWholeDistance
        ? calculateSixMinuteWalkAssessment(parsedDistance, safety)
        : undefined,
    [eligibility.canStart, hasWholeDistance, parsedDistance, safety],
  );

  const complete = () => {
    if (calculation?.ok) {
      onComplete?.(calculation.assessment);
    }
  };

  if (!eligibility.canStart) {
    return (
      <Screen contentContainerStyle={styles.content} scrollable testID="six-minute-walk-result-screen">
        <View>
          <Text accessibilityRole="header" allowFontScaling style={styles.title}>
            Результат 6 минут ходьбы
          </Text>
          <Text allowFontScaling style={styles.subtitle}>Сначала нужна завершённая самопроверка.</Text>
        </View>
        <Card style={styles.blockedCard}>
          <View accessibilityLiveRegion="polite">
            <Text allowFontScaling style={styles.blockedTitle}>Ввод результата недоступен</Text>
            <Text allowFontScaling style={styles.blockedCopy}>
              Результат можно добавить только после самопроверки без отмеченных противопоказаний. Тест также можно пропустить.
            </Text>
          </View>
        </Card>
        <Button label="Вернуться к самопроверке" onPress={onReturnToSafety} variant="secondary" />
      </Screen>
    );
  }

  return (
    <Screen contentContainerStyle={styles.content} scrollable testID="six-minute-walk-result-screen">
      <View>
        <Text accessibilityRole="header" allowFontScaling style={styles.title}>
          Результат 6 минут ходьбы
        </Text>
        <Text allowFontScaling style={styles.subtitle}>
          После завершения ходьбы укажите пройденное расстояние в метрах.
        </Text>
      </View>

      <Card style={styles.entryCard}>
        <Text allowFontScaling style={styles.cardTitle}>Пройденное расстояние</Text>
        <TextInput
          accessibilityLabel="Пройденное за шесть минут расстояние в метрах"
          keyboardType="number-pad"
          maxLength={4}
          onChangeText={setDistance}
          placeholder="Например, 350"
          placeholderTextColor={colors.textTertiary}
          style={styles.input}
          value={distance}
        />
        <Text allowFontScaling style={styles.hint}>Допустимо целое значение от 0 до 1 000 м.</Text>
      </Card>

      <Card style={styles.resultCard}>
        <View accessibilityLiveRegion="polite">
          <Text allowFontScaling style={styles.cardTitle}>Информационный ориентир</Text>
          {calculation?.ok ? (
            <>
              <Text allowFontScaling style={styles.resultMetric}>{formatRuNumber(calculation.assessment.walkDistanceM)} м за 6 минут</Text>
              <Text allowFontScaling style={styles.recommendation}>
                Ориентир для цели: {formatRuNumber(calculation.assessment.recommendedDailySteps)} шагов в день
              </Text>
            </>
          ) : (
            <Text allowFontScaling style={styles.resultCopy}>
              Введите целое расстояние, чтобы увидеть информационный ориентир.
            </Text>
          )}
          <Text allowFontScaling style={styles.disclaimer}>
            Результат носит информационный характер и не является допуском к физической нагрузке.
          </Text>
        </View>
      </Card>

      <Button disabled={!calculation?.ok} label="Сохранить результат" onPress={complete} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  blockedCard: { backgroundColor: colors.background3 },
  blockedCopy: { ...typography.bodySmall, color: colors.accent5, marginTop: spacing.s4 },
  blockedTitle: { ...typography.h2, color: colors.accent5 },
  cardTitle: { ...typography.h2, color: colors.accent },
  content: { gap: spacing.s16, paddingTop: spacing.s24 },
  disclaimer: { ...typography.caption, color: colors.textTertiary, marginTop: spacing.s12 },
  entryCard: { gap: spacing.s8 },
  hint: { ...typography.caption, color: colors.textTertiary },
  input: {
    ...typography.display,
    borderColor: colors.surfaceAlt,
    borderRadius: radii.r12,
    borderWidth: 1,
    color: colors.accent,
    minHeight: 56,
    paddingHorizontal: spacing.s16,
  },
  recommendation: { ...typography.bodySemibold, color: colors.accent3, marginTop: spacing.s8 },
  resultCard: { backgroundColor: colors.surface },
  resultCopy: { ...typography.bodySmall, color: colors.accent6, marginTop: spacing.s8 },
  resultMetric: { ...typography.bodyLargeBold, color: colors.accent3, marginTop: spacing.s8 },
  subtitle: { ...typography.body, color: colors.textTertiary, marginTop: spacing.s4 },
  title: { ...typography.h1, color: colors.accent },
});
