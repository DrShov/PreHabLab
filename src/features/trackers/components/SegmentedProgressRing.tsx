import { StyleSheet, View, type ViewStyle } from 'react-native';

import { colors, radii } from '@/theme';

interface SegmentedProgressRingProps {
  accessibilityLabel?: string;
  color: string;
  progress: number;
  segmentCount?: number;
  size: number;
  thickness?: number;
}

function clampProgress(value: number): number {
  return Math.min(Math.max(value, 0), 100);
}

/**
 * Native fallback for circular progress when react-native-svg is unavailable.
 * Short, rotated View segments preserve the circular goal metaphor without a
 * linear substitute.
 */
export function SegmentedProgressRing({
  accessibilityLabel,
  color,
  progress,
  segmentCount = 36,
  size,
  thickness = 12,
}: SegmentedProgressRingProps) {
  const center = size / 2;
  const radius = center - thickness / 2;
  const segmentLength = Math.max(4, ((2 * Math.PI * radius) / segmentCount) * 0.86);
  const filledSegments = Math.round((clampProgress(progress) / 100) * segmentCount);

  return (
    <View
      accessible={Boolean(accessibilityLabel)}
      accessibilityLabel={accessibilityLabel}
      style={[styles.ring, { height: size, width: size }]}
    >
      {Array.from({ length: segmentCount }, (_, index) => {
        const angle = -90 + (index * 360) / segmentCount;
        const angleInRadians = (angle * Math.PI) / 180;
        const left = center + Math.cos(angleInRadians) * radius - segmentLength / 2;
        const top = center + Math.sin(angleInRadians) * radius - thickness / 2;
        const segmentStyle: ViewStyle = {
          height: thickness,
          left,
          top,
          transform: [{ rotate: `${angle + 90}deg` }],
          width: segmentLength,
        };

        return (
          <View
            key={index}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[
              styles.segment,
              segmentStyle,
              { backgroundColor: index < filledSegments ? color : colors.surfaceAlt },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  ring: {
    position: 'relative',
  },
  segment: {
    borderRadius: radii.pill,
    position: 'absolute',
  },
});
