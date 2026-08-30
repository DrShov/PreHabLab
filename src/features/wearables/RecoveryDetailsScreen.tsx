import { StyleSheet, Text, View } from 'react-native';

import { Button, Card, Screen } from '@/components';
import type { HealthDataSource, HrvMetricType, RecoveryStatus } from '@/domain/recovery/recoveryThermometer';
import { colors, radii, spacing, typography } from '@/theme';

export type RecoveryDetailsStatus = 'insufficient' | 'stale' | 'sufficient';

export type RecoveryInsufficientReason = 'baseline' | 'missing_metrics' | 'source_changed';

export interface RecoveryDetailsData {
  readonly baselineDays?: number;
  readonly hrvMetricType?: HrvMetricType;
  readonly insufficientReason?: RecoveryInsufficientReason;
  readonly measuredAt?: Date;
  readonly recoveryScore?: number;
  readonly recoveryStatus?: Exclude<RecoveryStatus, 'INSUFFICIENT_DATA'>;
  readonly source?: HealthDataSource;
  readonly status: RecoveryDetailsStatus;
}

export interface RecoveryDetailsScreenProps {
  data?: RecoveryDetailsData;
  onRefresh?: () => void;
}

const defaultData: RecoveryDetailsData = {
  insufficientReason: 'missing_metrics',
  status: 'insufficient',
};

function formatRuDateTime(value: Date): string {
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(value);
}

function sourceLabel(source: HealthDataSource | undefined): string | undefined {
  if (source === 'APPLE_HEALTH') {
    return 'Apple Health / HealthKit';
  }

  return source === 'HEALTH_CONNECT' ? 'Health Connect' : undefined;
}

function insufficientCopy(reason: RecoveryInsufficientReason | undefined): string {
  switch (reason) {
    case 'baseline':
      return 'Для личной базовой линии нужно не менее 7 валидных предыдущих дней одного источника и типа ВСР.';
    case 'source_changed':
      return 'Источник или тип ВСР изменился. Новая базовая линия собирается отдельно.';
    default:
      return 'Нужны текущие данные ВСР и ЧСС в покое из одного совместимого источника.';
  }
}

function sufficientCopy(status: Exclude<RecoveryStatus, 'INSUFFICIENT_DATA'> | undefined): {
  readonly color: string;
  readonly recommendation: string;
  readonly title: string;
} {
  switch (status) {
    case 'LOW':
      return {
        color: colors.accent7,
        recommendation: 'Сегодня снизьте интенсивность физической нагрузки и уделите время отдыху.',
        title: 'Стоит снизить нагрузку',
      };
    case 'MODERATE':
      return {
        color: colors.accent10,
        recommendation: 'Выбирайте комфортный темп, ориентируясь на самочувствие и отдых.',
        title: 'Восстановление умеренное',
      };
    default:
      return {
        color: colors.accentAlt,
        recommendation: 'Сохраняйте комфортный темп, ориентируясь на самочувствие.',
        title: 'Восстановление хорошее',
      };
  }
}

export function RecoveryDetailsScreen({ data = defaultData, onRefresh }: RecoveryDetailsScreenProps) {
  const source = sourceLabel(data.source);
  const isSufficient = data.status === 'sufficient';
  const presentation = isSufficient ? sufficientCopy(data.recoveryStatus) : undefined;
  const headline = isSufficient
    ? presentation?.title
    : data.status === 'stale'
      ? 'Данные устарели'
      : 'Недостаточно данных для оценки восстановления';
  const statusDetail = isSufficient
    ? presentation?.recommendation
    : data.status === 'stale'
      ? 'Последнее измерение старше 36 часов, поэтому числовая оценка не показывается.'
      : insufficientCopy(data.insufficientReason);
  const accessibilityLabel = [
    'Подробности восстановления.',
    headline,
    data.measuredAt ? `Измерение: ${formatRuDateTime(data.measuredAt)}.` : '',
    statusDetail,
    'Индикатор носит информационный характер и не заменяет консультацию врача.',
  ].filter(Boolean).join(' ');

  return (
    <Screen contentContainerStyle={styles.content} scrollable testID="recovery-details-screen">
      <View>
        <Text accessibilityRole="header" allowFontScaling style={styles.title}>Восстановление</Text>
        <Text allowFontScaling style={styles.subtitle}>
          Информационный ориентир по доступным данным ВСР и ЧСС в покое.
        </Text>
      </View>

      <Card accessible accessibilityLabel={accessibilityLabel} style={[styles.statusCard, !isSufficient && styles.insufficientCard]}>
        <View accessibilityLiveRegion="polite">
          <View style={styles.statusHeader}>
            <View accessibilityElementsHidden style={styles.thermometer}>
              {[0, 1, 2, 3, 4].map((segment) => {
                const activeSegments = isSufficient
                  ? data.recoveryStatus === 'LOW'
                    ? 1
                    : data.recoveryStatus === 'MODERATE'
                      ? 3
                      : 5
                  : 0;
                return (
                  <View
                    key={segment}
                    style={[
                      styles.thermometerSegment,
                      segment < activeSegments
                        ? { backgroundColor: presentation?.color }
                        : styles.thermometerSegmentInactive,
                    ]}
                  />
                );
              })}
            </View>
            <View style={styles.statusCopy}>
              <Text allowFontScaling style={[styles.statusTitle, isSufficient ? { color: presentation?.color } : undefined]}>{headline}</Text>
              <Text allowFontScaling style={styles.statusDetail}>{statusDetail}</Text>
            </View>
          </View>
          {isSufficient && typeof data.recoveryScore === 'number' ? (
            <Text allowFontScaling style={styles.score}>Информационный индекс: {data.recoveryScore} из 100</Text>
          ) : null}
          <Text allowFontScaling style={styles.disclaimer}>
            Индикатор носит информационный характер и не заменяет консультацию врача.
          </Text>
        </View>
      </Card>

      <Card style={styles.detailsCard}>
        <Text allowFontScaling style={styles.cardTitle}>Источник и актуальность</Text>
        <View style={styles.detailRow}>
          <Text allowFontScaling style={styles.detailLabel}>Источник</Text>
          <Text allowFontScaling style={styles.detailValue}>{source ?? 'Пока не определён'}</Text>
        </View>
        <View style={styles.detailRow}>
          <Text allowFontScaling style={styles.detailLabel}>Тип ВСР</Text>
          <Text allowFontScaling style={styles.detailValue}>{data.hrvMetricType ?? 'Пока не определён'}</Text>
        </View>
        <View style={styles.detailRow}>
          <Text allowFontScaling style={styles.detailLabel}>Последнее измерение</Text>
          <Text allowFontScaling style={styles.detailValue}>{data.measuredAt ? formatRuDateTime(data.measuredAt) : 'Нет данных'}</Text>
        </View>
        {isSufficient ? (
          <View style={styles.detailRow}>
            <Text allowFontScaling style={styles.detailLabel}>Личная базовая линия</Text>
            <Text allowFontScaling style={styles.detailValue}>{data.baselineDays ?? 0} дней</Text>
          </View>
        ) : null}
      </Card>

      <Card style={styles.separationCard}>
        <Text allowFontScaling style={styles.cardTitle}>Раздельные базовые линии</Text>
        <Text allowFontScaling style={styles.cardCopy}>
          SDNN из Apple Health / HealthKit и RMSSD из Health Connect не смешиваются и не сравниваются между собой.
        </Text>
      </Card>

      {onRefresh ? <Button label="Обновить данные" onPress={onRefresh} variant="secondary" /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  cardCopy: { ...typography.bodySmall, color: colors.accent6, marginTop: spacing.s4 },
  cardTitle: { ...typography.h2, color: colors.accent },
  content: { gap: spacing.s16, paddingTop: spacing.s24 },
  detailLabel: { ...typography.caption, color: colors.textTertiary, flex: 1 },
  detailRow: { alignItems: 'flex-start', flexDirection: 'row', gap: spacing.s12, minHeight: 32, paddingTop: spacing.s8 },
  detailValue: { ...typography.bodySmall, color: colors.accent, flex: 1, textAlign: 'right' },
  detailsCard: { gap: spacing.s4 },
  disclaimer: { ...typography.caption, color: colors.textTertiary, marginTop: spacing.s12 },
  insufficientCard: { backgroundColor: colors.background3 },
  score: { ...typography.bodyLargeBold, color: colors.accent3, marginTop: spacing.s12 },
  separationCard: { backgroundColor: colors.surface },
  statusCard: { backgroundColor: colors.surface },
  statusCopy: { flex: 1 },
  statusDetail: { ...typography.bodySmall, color: colors.accent6, marginTop: spacing.s4 },
  statusHeader: { alignItems: 'center', flexDirection: 'row', gap: spacing.s16 },
  statusTitle: { ...typography.h2, color: colors.accent },
  subtitle: { ...typography.body, color: colors.textTertiary, marginTop: spacing.s4 },
  thermometer: { flexDirection: 'column-reverse', gap: spacing.s4 },
  thermometerSegment: { borderRadius: radii.r6, height: 18, width: 18 },
  thermometerSegmentInactive: { backgroundColor: colors.surfaceAlt },
  title: { ...typography.h1, color: colors.accent },
});
