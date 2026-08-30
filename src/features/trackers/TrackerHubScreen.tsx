import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card, Screen } from '@/components';
import { colors, spacing, typography } from '@/theme';

import { CircularGoalMeter, SyncStatus, formatRuNumber, type SyncState } from './components';

export type TrackerDestination = 'MOTIVATION' | 'PROTEIN_MANUAL' | 'PROTEIN_PHOTO' | 'STEPS';

export interface TrackerHubScreenProps {
  onOpenTracker?: (destination: TrackerDestination) => void;
  syncState?: SyncState;
}

interface TrackerCardProps {
  accessibilityLabel: string;
  color: string;
  description: string;
  onPress?: () => void;
  title: string;
  value: string;
}

function TrackerCard({ accessibilityLabel, color, description, onPress, title, value }: TrackerCardProps) {
  return (
    <Pressable
      accessibilityHint="Открывает трекер"
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.pressable, pressed && styles.pressed]}
    >
      <Card style={styles.trackerCard}>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <CircularGoalMeter
            accessibilityLabel=""
            color={color}
            goalLabel="цель на сегодня"
            progress={title === 'Шаги' ? 92 : title === 'Белок' ? 76 : 67}
            size={116}
            valueLabel={value}
          />
        </View>
        <View style={styles.trackerCopy}>
          <Text allowFontScaling style={styles.trackerTitle}>{title}</Text>
          <Text allowFontScaling style={styles.trackerDescription}>{description}</Text>
          <Text allowFontScaling style={styles.open}>Открыть ›</Text>
        </View>
      </Card>
    </Pressable>
  );
}

export function TrackerHubScreen({ onOpenTracker, syncState = 'PENDING' }: TrackerHubScreenProps) {
  return (
    <Screen contentContainerStyle={styles.content} scrollable testID="tracker-hub-screen">
      <View>
        <Text accessibilityRole="header" allowFontScaling style={styles.title}>Трекеры</Text>
        <Text allowFontScaling style={styles.subtitle}>
          Отмечайте действия в своём ритме — данные можно сохранить без сети.
        </Text>
      </View>

      <View style={styles.list}>
        <TrackerCard
          accessibilityLabel="Шаги: 6 480 из 7 000. Открыть трекер"
          color={colors.accentAlt}
          description="Шагомер телефона и ручные дополнения"
          onPress={() => onOpenTracker?.('STEPS')}
          title="Шаги"
          value={`${formatRuNumber(6480)} / ${formatRuNumber(7000)}`}
        />
        <TrackerCard
          accessibilityLabel="Белок: 96 из 110 граммов. Открыть трекер"
          color={colors.accent10}
          description="Ручная запись или оценка блюда по фото"
          onPress={() => onOpenTracker?.('PROTEIN_MANUAL')}
          title="Белок"
          value="96 / 110 г"
        />
        <TrackerCard
          accessibilityLabel="Мотивирующие события: 2 из 3. Открыть трекер"
          color={colors.accent12}
          description="Сохраняйте небольшие победы и поддержку"
          onPress={() => onOpenTracker?.('MOTIVATION')}
          title="События"
          value="2 / 3"
        />
      </View>

      <Card style={styles.offlineCard}>
        <Text allowFontScaling style={styles.offlineTitle}>Ваши изменения</Text>
        <SyncStatus detail="все локальные записи сохранятся" state={syncState} style={styles.sync} />
        <Text allowFontScaling style={styles.offlineCopy}>
          Для анализа еды по фото потребуется сеть, а ручные записи останутся доступными офлайн.
        </Text>
      </Card>

      <Pressable
        accessibilityLabel="Оценить белок по фотографии"
        accessibilityRole="button"
        onPress={() => onOpenTracker?.('PROTEIN_PHOTO')}
        style={({ pressed }) => [styles.photoEntry, pressed && styles.pressed]}
      >
        <Text allowFontScaling style={styles.photoEntryText}>Оценить белок по фотографии ›</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.s24,
    paddingTop: spacing.s24,
  },
  list: {
    gap: spacing.s16,
  },
  offlineCard: {
    backgroundColor: colors.surface,
  },
  offlineCopy: {
    ...typography.bodySmall,
    color: colors.accent6,
    marginTop: spacing.s8,
  },
  offlineTitle: {
    ...typography.h2,
    color: colors.accent,
  },
  open: {
    ...typography.bodySemibold,
    color: colors.accent3,
    marginTop: spacing.s8,
  },
  photoEntry: {
    alignItems: 'center',
    minHeight: 44,
  },
  photoEntryText: {
    ...typography.bodySemibold,
    color: colors.accent3,
  },
  pressed: {
    opacity: 0.86,
  },
  pressable: {
    borderRadius: 16,
  },
  subtitle: {
    ...typography.body,
    color: colors.textTertiary,
    marginTop: spacing.s4,
  },
  sync: {
    marginTop: spacing.s8,
  },
  title: {
    ...typography.h1,
    color: colors.accent,
  },
  trackerCard: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.s16,
    padding: spacing.s12,
  },
  trackerCopy: {
    flex: 1,
  },
  trackerDescription: {
    ...typography.bodySmall,
    color: colors.textTertiary,
    marginTop: spacing.s4,
  },
  trackerTitle: {
    ...typography.h2,
    color: colors.accent,
  },
});
