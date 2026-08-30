import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, spacing, typography } from '@/theme';

import type { SyncState } from './presentation';

interface SyncStatusProps {
  detail?: string;
  state: SyncState;
  style?: StyleProp<ViewStyle>;
}

const statusPresentation: Record<SyncState, { color: string; icon: string; label: string }> = {
  ERROR: {
    color: colors.accent7,
    icon: '!',
    label: 'Не удалось синхронизировать — повторите позже',
  },
  LOCAL: {
    color: colors.textTertiary,
    icon: '•',
    label: 'Сохранено на устройстве',
  },
  PENDING: {
    color: colors.accent10,
    icon: '↗',
    label: 'Ожидает синхронизации',
  },
  SYNCED: {
    color: colors.accentAlt,
    icon: '✓',
    label: 'Синхронизировано',
  },
};

export function SyncStatus({ detail, state, style }: SyncStatusProps) {
  const presentation = statusPresentation[state];
  const label = detail ? `${presentation.label}. ${detail}` : presentation.label;

  return (
    <View accessible accessibilityLabel={label} style={[styles.container, style]}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.icon, { backgroundColor: presentation.color }]}
      >
        <Text allowFontScaling={false} style={styles.iconText}>
          {presentation.icon}
        </Text>
      </View>
      <Text allowFontScaling style={styles.label}>
        {presentation.label}
        {detail ? ` · ${detail}` : ''}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.s6,
    minHeight: 24,
  },
  icon: {
    alignItems: 'center',
    borderRadius: 12,
    height: 18,
    justifyContent: 'center',
    width: 18,
  },
  iconText: {
    color: colors.background,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 14,
  },
  label: {
    ...typography.caption,
    color: colors.textTertiary,
    flex: 1,
  },
});
