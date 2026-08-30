import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, Card, Screen } from '@/components';
import { colors, radii, shadows, spacing, typography } from '@/theme';

export type HabitType = 'ALCOHOL' | 'SMOKING';

export interface HabitEvent {
  readonly occurredAt: Date;
  readonly note?: string;
}

export interface HabitTrackerScreenProps {
  habitType: HabitType;
  initialEvents?: readonly HabitEvent[];
  initialStreakStartedAt?: Date;
  onEventRecorded?: (event: HabitEvent) => void;
  onStreakReset?: (startedAt: Date) => void;
}

interface HabitCopy {
  readonly actionLabel: string;
  readonly eventHeading: string;
  readonly historyHeading: string;
  readonly modalDetail: string;
  readonly modalTitle: string;
  readonly streakHeading: string;
  readonly title: string;
}

const copyByHabit: Record<HabitType, HabitCopy> = {
  ALCOHOL: {
    actionLabel: 'Отметить эпизод / срыв',
    eventHeading: 'Эпизод отмечен',
    historyHeading: 'Календарь и история',
    modalDetail: 'Это нейтральная отметка для вашей истории. Если хотите, оставьте короткую заметку.',
    modalTitle: 'Отметить эпизод / срыв',
    streakHeading: 'Дней без алкоголя',
    title: 'Алкоголь',
  },
  SMOKING: {
    actionLabel: 'Отметить эпизод / срыв',
    eventHeading: 'Эпизод отмечен',
    historyHeading: 'История отметок',
    modalDetail: 'Это нейтральная отметка для вашей истории. Если хотите, оставьте короткую заметку.',
    modalTitle: 'Отметить эпизод / срыв',
    streakHeading: 'Дней без курения',
    title: 'Курение',
  },
};

function createSampleStartDate(): Date {
  const date = new Date();
  date.setDate(date.getDate() - 21);
  return date;
}

function startOfLocalDay(value: Date): number {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
}

function getStreakDays(startedAt: Date): number {
  return Math.max(0, Math.floor((startOfLocalDay(new Date()) - startOfLocalDay(startedAt)) / 86_400_000));
}

function formatRuDate(value: Date): string {
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(value);
}

export function HabitTrackerScreen({
  habitType,
  initialEvents,
  initialStreakStartedAt,
  onEventRecorded,
  onStreakReset,
}: HabitTrackerScreenProps) {
  const copy = copyByHabit[habitType];
  const [events, setEvents] = useState<readonly HabitEvent[]>(() => initialEvents ?? []);
  const [streakStartedAt, setStreakStartedAt] = useState<Date>(
    () => initialStreakStartedAt ?? createSampleStartDate(),
  );
  const [isConfirmationVisible, setIsConfirmationVisible] = useState(false);
  const [note, setNote] = useState('');
  const [liveMessage, setLiveMessage] = useState('');
  const streakDays = getStreakDays(streakStartedAt);

  const cancelEvent = () => {
    setIsConfirmationVisible(false);
    setNote('');
  };

  const confirmEvent = () => {
    const occurredAt = new Date();
    const event: HabitEvent = {
      occurredAt,
      ...(note.trim() ? { note: note.trim() } : {}),
    };

    setEvents((current) => [event, ...current]);
    setStreakStartedAt(occurredAt);
    setIsConfirmationVisible(false);
    setNote('');
    setLiveMessage('Эпизод отмечен. Новый отсчёт начат сегодня.');
    onEventRecorded?.(event);
    onStreakReset?.(occurredAt);
  };

  return (
    <Screen contentContainerStyle={styles.content} scrollable testID={`${habitType.toLowerCase()}-tracker-screen`}>
      <View>
        <Text accessibilityRole="header" allowFontScaling style={styles.title}>{copy.title}</Text>
        <Text allowFontScaling style={styles.subtitle}>
          Личная история в вашем темпе — без оценок и давления.
        </Text>
      </View>

      <Card accessible accessibilityLabel={`${copy.streakHeading}: ${streakDays}. Начало текущего отсчёта: ${formatRuDate(streakStartedAt)}.`} style={styles.heroCard}>
        <Text allowFontScaling style={styles.heroLabel}>{copy.streakHeading}</Text>
        <Text allowFontScaling style={styles.heroNumber}>{streakDays}</Text>
        <Text allowFontScaling style={styles.heroDate}>Текущий отсчёт с {formatRuDate(streakStartedAt)}</Text>
      </Card>

      <Card style={styles.timelineCard}>
        <Text allowFontScaling style={styles.cardTitle}>Мой путь</Text>
        <Text allowFontScaling style={styles.cardCopy}>
          Этапы показаны как ориентиры истории, а не как оценка вашего успеха.
        </Text>
        <View accessibilityLabel="Отсчёт начат, текущий день" accessible style={styles.timeline}>
          <View style={styles.timelineItem}>
            <View accessibilityElementsHidden style={[styles.timelineDot, styles.timelineDotPast]} />
            <Text allowFontScaling style={styles.timelineLabel}>Начало отсчёта</Text>
          </View>
          <View style={styles.timelineItem}>
            <View accessibilityElementsHidden style={[styles.timelineDot, styles.timelineDotCurrent]} />
            <Text allowFontScaling style={styles.timelineLabel}>Сегодня</Text>
          </View>
        </View>
      </Card>

      <Card style={styles.historyCard}>
        <Text allowFontScaling style={styles.cardTitle}>{copy.historyHeading}</Text>
        {events.length === 0 ? (
          <Text allowFontScaling style={styles.emptyCopy}>Пока нет отмеченных эпизодов.</Text>
        ) : (
          events.map((event, index) => (
            <View key={`${event.occurredAt.getTime()}-${index}`} style={styles.eventRow}>
              <View style={styles.eventCopy}>
                <Text allowFontScaling style={styles.eventTitle}>{copy.eventHeading}</Text>
                <Text allowFontScaling style={styles.eventDate}>{formatRuDate(event.occurredAt)}</Text>
                {event.note ? <Text allowFontScaling style={styles.eventNote}>{event.note}</Text> : null}
              </View>
              <Text allowFontScaling style={styles.eventReset}>Новый отсчёт</Text>
            </View>
          ))
        )}
      </Card>

      <Text accessibilityLiveRegion="polite" allowFontScaling style={styles.liveMessage}>{liveMessage}</Text>
      <Button label={copy.actionLabel} onPress={() => setIsConfirmationVisible(true)} variant="secondary" />

      <Modal
        animationType="none"
        onRequestClose={cancelEvent}
        transparent
        visible={isConfirmationVisible}
      >
        <View style={styles.modalBackdrop}>
          <View accessibilityViewIsModal style={styles.modalCard}>
            <Text accessibilityRole="header" allowFontScaling style={styles.modalTitle}>{copy.modalTitle}</Text>
            <Text allowFontScaling style={styles.modalCopy}>{copy.modalDetail}</Text>
            <Text allowFontScaling style={styles.inputLabel}>Заметка (необязательно)</Text>
            <TextInput
              accessibilityLabel="Необязательная заметка к эпизоду"
              maxLength={300}
              multiline
              onChangeText={setNote}
              placeholder="Например, что помогло бы в следующий раз"
              placeholderTextColor={colors.textTertiary}
              style={styles.input}
              value={note}
            />
            <Text allowFontScaling style={styles.modalHint}>
              После подтверждения эпизод будет добавлен в историю, а отсчёт начнётся заново.
            </Text>
            <View style={styles.modalActions}>
              <Button label="Отмена" onPress={cancelEvent} variant="secondary" />
              <Button label="Подтвердить и начать новый отсчёт" onPress={confirmEvent} variant="danger" />
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  cardCopy: { ...typography.bodySmall, color: colors.accent6, marginTop: spacing.s4 },
  cardTitle: { ...typography.h2, color: colors.accent },
  content: { gap: spacing.s16, paddingTop: spacing.s24 },
  emptyCopy: { ...typography.bodySmall, color: colors.textTertiary, marginTop: spacing.s8 },
  eventCopy: { flex: 1 },
  eventDate: { ...typography.caption, color: colors.textTertiary, marginTop: spacing.s2 },
  eventNote: { ...typography.bodySmall, color: colors.accent6, marginTop: spacing.s4 },
  eventReset: { ...typography.caption, color: colors.textTertiary, textAlign: 'right' },
  eventRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.s12, minHeight: 52, paddingTop: spacing.s12 },
  eventTitle: { ...typography.bodySemibold, color: colors.accent },
  heroCard: { alignItems: 'center', backgroundColor: colors.surface, paddingVertical: spacing.s24 },
  heroDate: { ...typography.bodySmall, color: colors.accent6, marginTop: spacing.s4, textAlign: 'center' },
  heroLabel: { ...typography.bodySemibold, color: colors.accent3 },
  heroNumber: { ...typography.display, color: colors.accent3, marginTop: spacing.s4 },
  historyCard: { gap: spacing.s4 },
  input: {
    ...typography.body,
    borderColor: colors.surfaceAlt,
    borderRadius: radii.r12,
    borderWidth: 1,
    color: colors.textPrimary,
    minHeight: 96,
    padding: spacing.s12,
    textAlignVertical: 'top',
  },
  inputLabel: { ...typography.bodySemibold, color: colors.accent, marginTop: spacing.s16 },
  liveMessage: { ...typography.caption, color: colors.accent3, minHeight: 18 },
  modalActions: { gap: spacing.s12, marginTop: spacing.s16 },
  modalBackdrop: {
    alignItems: 'center',
    backgroundColor: colors.backgroundAlt,
    flex: 1,
    justifyContent: 'center',
    padding: spacing.s24,
  },
  modalCard: {
    ...shadows.elevation1,
    backgroundColor: colors.background,
    borderRadius: radii.r16,
    maxWidth: 354,
    padding: spacing.s20,
    width: '100%',
  },
  modalCopy: { ...typography.bodySmall, color: colors.accent6, marginTop: spacing.s4 },
  modalHint: { ...typography.caption, color: colors.textTertiary, marginTop: spacing.s8 },
  modalTitle: { ...typography.h2, color: colors.accent },
  subtitle: { ...typography.body, color: colors.textTertiary, marginTop: spacing.s4 },
  timeline: { flexDirection: 'row', gap: spacing.s24, marginTop: spacing.s16 },
  timelineCard: { backgroundColor: colors.background },
  timelineDot: { borderRadius: radii.pill, height: 20, width: 20 },
  timelineDotCurrent: { backgroundColor: colors.accentAlt },
  timelineDotPast: { backgroundColor: colors.surfaceAlt },
  timelineItem: { alignItems: 'center', flex: 1, gap: spacing.s8 },
  timelineLabel: { ...typography.caption, color: colors.accent6, textAlign: 'center' },
  title: { ...typography.h1, color: colors.accent },
});
