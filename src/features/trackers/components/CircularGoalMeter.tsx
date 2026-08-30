import { StyleSheet, Text, View } from 'react-native';

import { colors, typography } from '@/theme';

import { SegmentedProgressRing } from './SegmentedProgressRing';

interface CircularGoalMeterProps {
  accessibilityLabel: string;
  color: string;
  goalLabel: string;
  progress: number;
  size?: number;
  valueLabel: string;
}

export function CircularGoalMeter({
  accessibilityLabel,
  color,
  goalLabel,
  progress,
  size = 176,
  valueLabel,
}: CircularGoalMeterProps) {
  return (
    <View accessible accessibilityLabel={accessibilityLabel} style={[styles.container, { height: size, width: size }]}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <SegmentedProgressRing color={color} progress={progress} size={size} />
      </View>
      <View pointerEvents="none" style={styles.center}>
        <Text allowFontScaling maxFontSizeMultiplier={1.3} style={styles.value}>
          {valueLabel}
        </Text>
        <Text allowFontScaling maxFontSizeMultiplier={1.3} style={styles.goal}>
          {goalLabel}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    bottom: 0,
    justifyContent: 'center',
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  container: {
    position: 'relative',
  },
  goal: {
    ...typography.caption,
    color: colors.textTertiary,
    marginTop: 2,
    textAlign: 'center',
  },
  value: {
    ...typography.h2,
    color: colors.accent,
    textAlign: 'center',
  },
});
