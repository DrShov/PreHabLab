import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, Screen } from '@/components';
import { colors, spacing, typography } from '@/theme';

import { CircularGoalMeter, SyncStatus, formatRuNumber, type SyncState } from './components';

export interface StepsTrackerScreenProps {
  initialSteps?: number;
  onManualStepsAdded?: (steps: number) => void;
  onSynchronize?: () => void;
  stepsGoal?: number;
}

export function StepsTrackerScreen({
  initialSteps = 6480,
  onManualStepsAdded,
  onSynchronize,
  stepsGoal = 7000,
}: StepsTrackerScreenProps) {
  const [steps, setSteps] = useState(initialSteps);
  const [syncState, setSyncState] = useState<SyncState>('PENDING');
  const distanceKm = steps / 1300;
  const progress = (steps / stepsGoal) * 100;

  const refreshSteps = () => {
    setSteps((current) => current + 120);
    setSyncState('PENDING');
  };

  const addManualSteps = () => {
    const nextSteps = steps + 500;
    setSteps(nextSteps);
    setSyncState('LOCAL');
    onManualStepsAdded?.(500);
  };

  const synchronize = () => {
    setSyncState('SYNCED');
    onSynchronize?.();
  };

  return (
    <Screen contentContainerStyle={styles.content} scrollable testID="steps-tracker-screen">
      <View>
        <Text accessibilityRole="header" allowFontScaling style={styles.title}>Шаги</Text>
        <Text allowFontScaling style={styles.subtitle}>Движение сегодня</Text>
      </View>

      <Card accessible accessibilityLabel={`${formatRuNumber(steps)} из ${formatRuNumber(stepsGoal)} шагов`} style={styles.heroCard}>
        <CircularGoalMeter
          accessibilityLabel={`${formatRuNumber(steps)} из ${formatRuNumber(stepsGoal)} шагов, ${Math.min(Math.round(progress), 100)} процентов цели`}
          color={colors.accentAlt}
          goalLabel={`${formatRuNumber(stepsGoal)} шагов`}
          progress={progress}
          size={232}
          valueLabel={formatRuNumber(steps)}
        />
        <Text allowFontScaling style={styles.distance}>{formatRuNumber(distanceKm, 1)} км</Text>
        <Text allowFontScaling style={styles.goalCopy}>Сегодняшняя цель: {formatRuNumber(stepsGoal)} шагов</Text>
      </Card>

      <Card style={styles.sourceCard}>
        <Text allowFontScaling style={styles.cardTitle}>Источник шагов</Text>
        <View style={styles.sourceRow}>
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.sourceIcon}><Text style={styles.sourceIconText}>↗</Text></View>
          <View style={styles.sourceCopy}>
            <Text allowFontScaling style={styles.sourceTitle}>Встроенный шагомер</Text>
            <Text allowFontScaling style={styles.sourceDetail}>Последнее чтение сегодня, 10:42</Text>
          </View>
        </View>
        <SyncStatus detail="последняя передача: не выполнена" state={syncState} style={styles.sync} />
      </Card>

      <View style={styles.actions}>
        <Button label="Обновить шаги" onPress={refreshSteps} />
        <Button label="Синхронизировать" onPress={synchronize} variant="secondary" />
        <Button label="Добавить вручную 500 шагов" onPress={addManualSteps} variant="secondary" />
      </View>

      <Card style={styles.historyCard}>
        <Text allowFontScaling style={styles.cardTitle}>Журнал синхронизаций</Text>
        <Pressable accessibilityLabel="Сегодня, 10:42, шаги прочитаны на устройстве" style={styles.historyRow}>
          <View>
            <Text allowFontScaling style={styles.historyTitle}>Сегодня, 10:42</Text>
            <Text allowFontScaling style={styles.historyDetail}>Встроенный шагомер · {formatRuNumber(steps)} шагов</Text>
          </View>
          <Text allowFontScaling style={styles.historyState}>На устройстве</Text>
        </Pressable>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { gap: spacing.s12 },
  cardTitle: { ...typography.h2, color: colors.accent },
  content: { gap: spacing.s16, paddingTop: spacing.s24 },
  distance: { ...typography.bodyLargeBold, color: colors.accent3, marginTop: spacing.s12, textAlign: 'center' },
  goalCopy: { ...typography.bodySmall, color: colors.textTertiary, marginTop: spacing.s4, textAlign: 'center' },
  heroCard: { alignItems: 'center', paddingVertical: spacing.s20 },
  historyCard: { gap: spacing.s8 },
  historyDetail: { ...typography.caption, color: colors.textTertiary, marginTop: spacing.s2 },
  historyRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', minHeight: 52, paddingTop: spacing.s8 },
  historyState: { ...typography.caption, color: colors.textTertiary, textAlign: 'right' },
  historyTitle: { ...typography.bodySemibold, color: colors.accent },
  sourceCard: { backgroundColor: colors.surface },
  sourceCopy: { flex: 1 },
  sourceDetail: { ...typography.caption, color: colors.textTertiary, marginTop: spacing.s2 },
  sourceIcon: { alignItems: 'center', backgroundColor: colors.accentAlt, borderRadius: 18, height: 36, justifyContent: 'center', width: 36 },
  sourceIconText: { color: colors.background, fontSize: 18, fontWeight: '700' },
  sourceRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.s12, marginTop: spacing.s12 },
  sourceTitle: { ...typography.bodySemibold, color: colors.accent },
  subtitle: { ...typography.body, color: colors.textTertiary, marginTop: spacing.s4 },
  sync: { marginTop: spacing.s12 },
  title: { ...typography.h1, color: colors.accent },
});
