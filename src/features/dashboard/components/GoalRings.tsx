import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typography } from '@/theme';
import { SegmentedProgressRing, formatRuNumber } from '@/features/trackers/components';

export interface DashboardGoal {
  color: string;
  current: number;
  goal: number;
  label: string;
  unit: string;
}

interface GoalRingsProps {
  goals: readonly [DashboardGoal, DashboardGoal, DashboardGoal];
  totalHitPoints: number;
}

function getProgress(current: number, goal: number): number {
  return goal > 0 ? Math.min((current / goal) * 100, 100) : 0;
}

export function GoalRings({ goals, totalHitPoints }: GoalRingsProps) {
  const [steps, protein, motivation] = goals;
  const accessibilityLabel = `${steps.label}: ${formatRuNumber(steps.current)} из ${formatRuNumber(steps.goal)} ${steps.unit}. ${protein.label}: ${formatRuNumber(protein.current)} из ${formatRuNumber(protein.goal)} ${protein.unit}. ${motivation.label}: ${formatRuNumber(motivation.current)} из ${formatRuNumber(motivation.goal)} ${motivation.unit}. Всего ${formatRuNumber(totalHitPoints, 1)} Hit Points.`;

  return (
    <View accessible accessibilityLabel={accessibilityLabel} style={styles.container}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.rings}>
        <View style={styles.outerRing}>
          <SegmentedProgressRing color={steps.color} progress={getProgress(steps.current, steps.goal)} size={232} thickness={14} />
        </View>
        <View style={styles.middleRing}>
          <SegmentedProgressRing color={protein.color} progress={getProgress(protein.current, protein.goal)} size={194} thickness={13} />
        </View>
        <View style={styles.innerRing}>
          <SegmentedProgressRing color={motivation.color} progress={getProgress(motivation.current, motivation.goal)} size={156} thickness={12} />
        </View>
        <View style={styles.heartCenter}>
          <Text allowFontScaling={false} style={styles.heart}>
            ♥
          </Text>
          <Text allowFontScaling maxFontSizeMultiplier={1.2} style={styles.total}>
            {formatRuNumber(totalHitPoints, 1)}
          </Text>
          <Text allowFontScaling maxFontSizeMultiplier={1.2} style={styles.totalLabel}>
            Hit Points
          </Text>
        </View>
      </View>

      <View style={styles.legend}>
        {goals.map((goal) => (
          <View key={goal.label} style={styles.legendRow}>
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.legendDot, { backgroundColor: goal.color }]} />
            <Text allowFontScaling style={styles.legendText}>
              {goal.label}
            </Text>
            <Text allowFontScaling style={styles.legendValue}>
              {formatRuNumber(goal.current)} / {formatRuNumber(goal.goal)} {goal.unit}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
  heart: {
    color: colors.accent7,
    fontSize: 24,
    lineHeight: 26,
  },
  heartCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    left: 0,
    position: 'absolute',
    right: 0,
    top: 72,
  },
  innerRing: {
    left: 38,
    position: 'absolute',
    top: 38,
  },
  legend: {
    alignSelf: 'stretch',
    gap: spacing.s8,
    marginTop: spacing.s16,
  },
  legendDot: {
    borderRadius: 6,
    height: 12,
    width: 12,
  },
  legendRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.s8,
    minHeight: 24,
  },
  legendText: {
    ...typography.bodySmall,
    color: colors.accent6,
    flex: 1,
  },
  legendValue: {
    ...typography.bodySemibold,
    color: colors.accent,
  },
  middleRing: {
    left: 19,
    position: 'absolute',
    top: 19,
  },
  outerRing: {
    left: 0,
    position: 'absolute',
    top: 0,
  },
  rings: {
    height: 232,
    position: 'relative',
    width: 232,
  },
  total: {
    ...typography.h2,
    color: colors.accent,
    marginTop: spacing.s2,
  },
  totalLabel: {
    ...typography.caption,
    color: colors.textTertiary,
  },
});
