import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Card, Screen } from '@/components';
import { colors, radii, spacing, typography } from '@/theme';

import { formatRuDate, formatRuHitPoints } from './components';

export interface HealthGraphDay {
  date: Date;
  motivationHp: 0 | 1 | 1.5;
  proteinHp: 0 | 1 | 1.5;
  stepsHp: 0 | 1 | 1.5;
}

export interface HealthGraphScreenProps {
  dailyHistory?: readonly HealthGraphDay[];
  totalHitPoints?: number;
}

const sampleHistory: readonly HealthGraphDay[] = [
  { date: new Date(2026, 7, 24), motivationHp: 0, proteinHp: 1, stepsHp: 1 },
  { date: new Date(2026, 7, 25), motivationHp: 1, proteinHp: 0, stepsHp: 1.5 },
  { date: new Date(2026, 7, 26), motivationHp: 1.5, proteinHp: 1, stepsHp: 1 },
  { date: new Date(2026, 7, 27), motivationHp: 1, proteinHp: 1.5, stepsHp: 1.5 },
  { date: new Date(2026, 7, 28), motivationHp: 1, proteinHp: 1, stepsHp: 0 },
  { date: new Date(2026, 7, 29), motivationHp: 0, proteinHp: 1.5, stepsHp: 1 },
  { date: new Date(2026, 7, 30), motivationHp: 0, proteinHp: 0, stepsHp: 1.5 },
];

type Period = 7 | 30 | 90;

function getDayTotal(day: HealthGraphDay): number {
  return day.stepsHp + day.proteinHp + day.motivationHp;
}

function getDayLabel(date: Date): string {
  return new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: 'short' }).format(date);
}

function ContributionRow({ color, label, value }: { color: string; label: string; value: number }) {
  return (
    <View style={styles.contributionRow}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.contributionDot, { backgroundColor: color }]} />
      <Text allowFontScaling style={styles.contributionLabel}>{label}</Text>
      <Text allowFontScaling style={styles.contributionValue}>{formatRuHitPoints(value)} HP</Text>
    </View>
  );
}

interface HpLineChartProps {
  history: readonly HealthGraphDay[];
  onSelectDay: (index: number) => void;
  selectedIndex: number;
  startIndex: number;
}

const chartHeight = 164;
const chartPadding = 12;
const chartPointSpacing = 44;

function HpLineChart({ history, onSelectDay, selectedIndex, startIndex }: HpLineChartProps) {
  const chartWidth = Math.max(280, (history.length - 1) * chartPointSpacing + chartPadding * 2);
  const usableHeight = chartHeight - chartPadding * 2;
  const pointCoordinates = history.map((day, index) => {
    const total = getDayTotal(day);
    return {
      day,
      index,
      x: chartPadding + index * chartPointSpacing,
      y: chartPadding + (1 - total / 4.5) * usableHeight,
    };
  });

  return (
    <View accessible accessibilityLabel="Шкала графика: 0, 1, 2, 3, 4, 4,5 Hit Points" style={styles.graphArea}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.axis}>
        {[4.5, 4, 3, 2, 1, 0].map((value) => (
          <View key={value} style={styles.axisRow}>
            <Text style={styles.axisLabel}>{formatRuHitPoints(value)}</Text>
            <View style={styles.gridLine} />
          </View>
        ))}
      </View>
      <ScrollView
        contentContainerStyle={[styles.chartScrollContent, { width: chartWidth }]}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chartScroll}
      >
        <View style={[styles.plot, { height: chartHeight, width: chartWidth }]}>
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {pointCoordinates.slice(1).map((point, index) => {
              const previousPoint = pointCoordinates[index];
              const deltaX = point.x - previousPoint.x;
              const deltaY = point.y - previousPoint.y;
              const length = Math.sqrt(deltaX ** 2 + deltaY ** 2);
              const angle = Math.atan2(deltaY, deltaX) * (180 / Math.PI);
              return (
                <View
                  key={`${point.day.date.toISOString()}-segment`}
                  style={[
                    styles.lineSegment,
                    {
                      left: previousPoint.x + deltaX / 2 - length / 2,
                      top: previousPoint.y + deltaY / 2 - 1,
                      transform: [{ rotate: `${angle}deg` }],
                      width: length,
                    },
                  ]}
                />
              );
            })}
          </View>
          {pointCoordinates.map((point) => {
            const absoluteIndex = startIndex + point.index;
            const isSelected = selectedIndex === absoluteIndex;
            const total = getDayTotal(point.day);
            return (
              <Pressable
                accessibilityLabel={`${formatRuDate(point.day.date)}: ${formatRuHitPoints(total)} Hit Points`}
                accessibilityRole="button"
                key={point.day.date.toISOString()}
                onPress={() => onSelectDay(absoluteIndex)}
                style={[styles.pointPressable, { left: point.x - 22, top: point.y - 22 }]}
              >
                <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.chartPoint, isSelected && styles.chartPointSelected]} />
                <Text allowFontScaling={false} style={[styles.dayLabel, isSelected && styles.dayLabelSelected]}>{getDayLabel(point.day.date)}</Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

export function HealthGraphScreen({ dailyHistory = sampleHistory, totalHitPoints = 38.5 }: HealthGraphScreenProps) {
  const [period, setPeriod] = useState<Period>(7);
  const [selectedIndex, setSelectedIndex] = useState(dailyHistory.length - 1);
  const displayedHistory = useMemo(() => dailyHistory.slice(-period), [dailyHistory, period]);
  const historyStartIndex = Math.max(dailyHistory.length - displayedHistory.length, 0);
  const selectedDay = dailyHistory[Math.min(selectedIndex, dailyHistory.length - 1)] ?? dailyHistory[0];

  if (!selectedDay) {
    return (
      <Screen contentContainerStyle={styles.content} scrollable testID="health-graph-screen">
        <Text accessibilityRole="header" allowFontScaling style={styles.title}>График здоровья</Text>
        <Card><Text allowFontScaling style={styles.emptyText}>Пока нет данных для графика.</Text></Card>
      </Screen>
    );
  }

  return (
    <Screen contentContainerStyle={styles.content} scrollable testID="health-graph-screen">
      <View>
        <Text accessibilityRole="header" allowFontScaling style={styles.title}>График здоровья</Text>
        <Text allowFontScaling style={styles.subtitle}>Ежедневные Hit Points по фиксированной шкале 0–4,5.</Text>
      </View>

      <Card accessible accessibilityLabel={`Всего накоплено ${formatRuHitPoints(totalHitPoints)} Hit Points`} style={styles.scoreHero}>
        <Text accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.heart}>♥</Text>
        <View>
          <Text allowFontScaling style={styles.scoreLabel}>Всего накоплено</Text>
          <Text allowFontScaling style={styles.scoreValue}>{formatRuHitPoints(totalHitPoints)} HP</Text>
        </View>
      </Card>

      <View accessibilityLabel="Выберите период графика" style={styles.periods}>
        {([7, 30, 90] as const).map((value) => (
          <Pressable
            accessibilityLabel={`Показать ${value} дней`}
            accessibilityRole="tab"
            accessibilityState={{ selected: period === value }}
            key={value}
            onPress={() => setPeriod(value)}
            style={[styles.periodButton, period === value && styles.periodButtonActive]}
          >
            <Text allowFontScaling style={[styles.periodText, period === value && styles.periodTextActive]}>{value} дней</Text>
          </Pressable>
        ))}
      </View>

      <Card style={styles.graphCard}>
        <Text allowFontScaling style={styles.graphTitle}>Ежедневные HP</Text>
        <HpLineChart
          history={displayedHistory}
          onSelectDay={setSelectedIndex}
          selectedIndex={selectedIndex}
          startIndex={historyStartIndex}
        />
      </Card>

      <Card accessible accessibilityLabel={`Разбивка за ${formatRuDate(selectedDay.date)}: всего ${formatRuHitPoints(getDayTotal(selectedDay))} Hit Points`} style={styles.breakdownCard}>
        <Text allowFontScaling style={styles.breakdownTitle}>Разбивка за {formatRuDate(selectedDay.date)}</Text>
        <Text allowFontScaling style={styles.breakdownTotal}>{formatRuHitPoints(getDayTotal(selectedDay))} / 4,5 HP</Text>
        <View style={styles.contributions}>
          <ContributionRow color={colors.accentAlt} label="Шаги" value={selectedDay.stepsHp} />
          <ContributionRow color={colors.accent10} label="Белок" value={selectedDay.proteinHp} />
          <ContributionRow color={colors.accent12} label="События" value={selectedDay.motivationHp} />
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  axis: { bottom: 30, justifyContent: 'space-between', left: 0, position: 'absolute', top: 8, width: 34 },
  axisLabel: { ...typography.caption, color: colors.textTertiary, width: 24 },
  axisRow: { alignItems: 'center', flexDirection: 'row', width: '100%' },
  breakdownCard: { backgroundColor: colors.surface },
  breakdownTitle: { ...typography.h2, color: colors.accent },
  breakdownTotal: { ...typography.display, color: colors.accent3, marginTop: spacing.s4 },
  chartPoint: { backgroundColor: colors.accentAlt, borderColor: colors.background, borderRadius: 9, borderWidth: 3, height: 18, width: 18 },
  chartPointSelected: { backgroundColor: colors.accent3, height: 22, width: 22 },
  chartScroll: { bottom: 0, left: 38, position: 'absolute', right: 0, top: 8 },
  chartScrollContent: { paddingBottom: 30 },
  contributionDot: { borderRadius: 6, height: 12, width: 12 },
  contributionLabel: { ...typography.bodySmall, color: colors.accent6, flex: 1 },
  contributionRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.s8, minHeight: 24 },
  contributionValue: { ...typography.bodySemibold, color: colors.accent },
  contributions: { gap: spacing.s8, marginTop: spacing.s12 },
  content: { gap: spacing.s16, paddingTop: spacing.s24 },
  dayLabel: { ...typography.caption, color: colors.textTertiary, marginTop: spacing.s4, position: 'absolute', textAlign: 'center', top: 20, width: 44 },
  dayLabelSelected: { color: colors.accent3, fontFamily: typography.bodySemibold.fontFamily, fontWeight: '600' },
  emptyText: { ...typography.body, color: colors.textTertiary },
  graphArea: { height: 206, marginTop: spacing.s16, position: 'relative' },
  graphCard: { padding: spacing.s16 },
  graphTitle: { ...typography.h2, color: colors.accent },
  gridLine: { backgroundColor: colors.surfaceAlt, height: 1, marginLeft: spacing.s4, width: 260 },
  heart: { color: colors.accent7, fontSize: 34, lineHeight: 38 },
  lineSegment: { backgroundColor: colors.accentAlt, height: 2, position: 'absolute' },
  periodButton: { alignItems: 'center', borderRadius: radii.pill, justifyContent: 'center', minHeight: 44, paddingHorizontal: spacing.s16 },
  periodButtonActive: { backgroundColor: colors.accent3 },
  periodText: { ...typography.bodySemibold, color: colors.accent6 },
  periodTextActive: { color: colors.background },
  periods: { backgroundColor: colors.surfaceAlt, borderRadius: radii.pill, flexDirection: 'row', justifyContent: 'space-between', padding: spacing.s4 },
  plot: { position: 'relative' },
  pointPressable: { alignItems: 'center', height: 44, justifyContent: 'center', position: 'absolute', width: 44 },
  scoreHero: { alignItems: 'center', backgroundColor: colors.surface3, flexDirection: 'row', gap: spacing.s12 },
  scoreLabel: { ...typography.bodySmall, color: colors.textTertiary },
  scoreValue: { ...typography.display, color: colors.accent },
  subtitle: { ...typography.body, color: colors.textTertiary, marginTop: spacing.s4 },
  title: { ...typography.h1, color: colors.accent },
});
