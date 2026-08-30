import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components';
import { colors, spacing, typography } from '@/theme';

import { formatRuDateTime } from '@/features/trackers/components';

export type StressThermometerState = 'GOOD' | 'LOW' | 'MODERATE' | 'INSUFFICIENT_DATA';

export interface StressThermometerData {
  measuredAt?: Date;
  state: StressThermometerState;
}

interface StressThermometerProps {
  data: StressThermometerData;
  onPressDetails?: () => void;
}

const copyByState: Record<
  StressThermometerState,
  { activeSegments: number; color: string; recommendation: string; title: string }
> = {
  GOOD: {
    activeSegments: 5,
    color: colors.accentAlt,
    recommendation: 'Сохраняйте привычный комфортный темп.',
    title: 'Восстановление хорошее',
  },
  INSUFFICIENT_DATA: {
    activeSegments: 0,
    color: colors.accent4,
    recommendation: 'Подключите совместимый источник и соберите не менее 7 дней данных.',
    title: 'Недостаточно данных для оценки восстановления',
  },
  LOW: {
    activeSegments: 1,
    color: colors.accent7,
    recommendation: 'Сегодня снизьте интенсивность физической нагрузки и уделите время отдыху.',
    title: 'Стоит снизить нагрузку',
  },
  MODERATE: {
    activeSegments: 3,
    color: colors.accent10,
    recommendation: 'Выбирайте нагрузку по самочувствию и оставляйте время на отдых.',
    title: 'Восстановление умеренное',
  },
};

export function StressThermometer({ data, onPressDetails }: StressThermometerProps) {
  const copy = copyByState[data.state];
  const measuredLabel = data.measuredAt
    ? `Измерение: ${formatRuDateTime(data.measuredAt)}`
    : 'Данные измерений пока не получены';
  const accessibilityLabel = `Термометр стресса. ${copy.title}. ${measuredLabel}. ${copy.recommendation}. Индикатор носит информационный характер и не заменяет консультацию врача.`;

  return (
    <Card accessible accessibilityLabel={accessibilityLabel} style={styles.card}>
      <View style={styles.header}>
        <View style={styles.thermometer} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {[0, 1, 2, 3, 4].map((segment) => (
            <View
              key={segment}
              style={[
                styles.segment,
                segment < copy.activeSegments ? { backgroundColor: copy.color } : styles.inactiveSegment,
              ]}
            />
          ))}
        </View>
        <View style={styles.copy}>
          <Text allowFontScaling style={styles.title}>
            Термометр стресса
          </Text>
          <Text allowFontScaling style={styles.state}>
            {copy.title}
          </Text>
          <Text allowFontScaling style={styles.measuredAt}>
            {measuredLabel}
          </Text>
        </View>
      </View>
      <Text allowFontScaling style={styles.recommendation}>
        {copy.recommendation}
      </Text>
      <Text allowFontScaling style={styles.disclaimer}>
        Индикатор носит информационный характер и не заменяет консультацию врача.
      </Text>
      {onPressDetails ? (
        <Text accessibilityRole="button" onPress={onPressDetails} style={styles.details}>
          Подробнее о данных восстановления
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
  },
  copy: {
    flex: 1,
  },
  details: {
    ...typography.bodySemibold,
    color: colors.accent3,
    marginTop: spacing.s12,
    minHeight: 44,
    paddingTop: spacing.s10,
  },
  disclaimer: {
    ...typography.caption,
    color: colors.textTertiary,
    marginTop: spacing.s8,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.s16,
  },
  inactiveSegment: {
    backgroundColor: colors.surfaceAlt,
  },
  measuredAt: {
    ...typography.caption,
    color: colors.textTertiary,
    marginTop: spacing.s4,
  },
  recommendation: {
    ...typography.bodySmall,
    color: colors.accent6,
    marginTop: spacing.s12,
  },
  segment: {
    borderRadius: 6,
    height: 18,
    width: 18,
  },
  state: {
    ...typography.bodySemibold,
    color: colors.accent,
    marginTop: spacing.s4,
  },
  thermometer: {
    flexDirection: 'column-reverse',
    gap: spacing.s4,
  },
  title: {
    ...typography.h2,
    color: colors.accent,
  },
});
