import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, Card, Screen } from '@/components';
import { colors, radii, spacing, typography } from '@/theme';

import { SyncStatus, formatRuDate, type SyncState } from './components';

export interface MotivationEvent {
  createdAt: Date;
  id: string;
  text: string;
}

export interface MotivationEventsScreenProps {
  initialEvents?: readonly MotivationEvent[];
  onCreateEvent?: (event: MotivationEvent) => void;
}

const sampleEvents: readonly MotivationEvent[] = [
  { createdAt: new Date(2026, 7, 30), id: 'walk', text: 'Прогулялся после обеда' },
  { createdAt: new Date(2026, 7, 30), id: 'support', text: 'Попросил близкого человека о поддержке' },
];

export function MotivationEventsScreen({
  initialEvents = sampleEvents,
  onCreateEvent,
}: MotivationEventsScreenProps) {
  const [events, setEvents] = useState<readonly MotivationEvent[]>(initialEvents);
  const [draft, setDraft] = useState('');
  const [syncState, setSyncState] = useState<SyncState>('PENDING');

  const saveEvent = () => {
    const text = draft.trim();
    if (!text) {
      return;
    }

    const event: MotivationEvent = {
      createdAt: new Date(),
      id: `local-${Date.now()}`,
      text,
    };
    setEvents((current) => [event, ...current]);
    setDraft('');
    setSyncState('PENDING');
    onCreateEvent?.(event);
  };

  return (
    <Screen contentContainerStyle={styles.content} scrollable testID="motivation-events-screen">
      <View>
        <Text accessibilityRole="header" allowFontScaling style={styles.title}>Мотивирующие события</Text>
        <Text allowFontScaling style={styles.subtitle}>Замечайте небольшие действия, которые помогают заботиться о себе.</Text>
      </View>

      <Card style={styles.createCard}>
        <Text allowFontScaling style={styles.cardTitle}>Что поддержало вас сегодня?</Text>
        <TextInput
          accessibilityLabel="Новое мотивирующее событие"
          maxLength={280}
          multiline
          onChangeText={setDraft}
          placeholder="Например, подготовил полезный перекус"
          placeholderTextColor={colors.textTertiary}
          style={styles.input}
          textAlignVertical="top"
          value={draft}
        />
        <Text allowFontScaling style={styles.photoHint}>Фото можно будет добавить после подключения медиа-хранилища.</Text>
        <Button disabled={!draft.trim()} label="Сохранить событие" onPress={saveEvent} style={styles.saveButton} />
        <SyncStatus detail="локальные события не потеряются без сети" state={syncState} style={styles.sync} />
      </Card>

      <View accessibilityLabel="История мотивирующих событий" style={styles.history}>
        <Text allowFontScaling style={styles.historyTitle}>Сегодня</Text>
        {events.length ? (
          events.map((event) => (
            <Pressable
              accessibilityHint="Редактирование будет доступно после подключения хранилища"
              accessibilityLabel={`${formatRuDate(event.createdAt)}. ${event.text}`}
              accessibilityRole="button"
              key={event.id}
              style={({ pressed }) => [styles.eventPressable, pressed && styles.pressed]}
            >
              <Card style={styles.eventCard}>
                <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.eventDot} />
                <View style={styles.eventCopy}>
                  <Text allowFontScaling style={styles.eventText}>{event.text}</Text>
                  <Text allowFontScaling style={styles.eventDate}>{formatRuDate(event.createdAt)}</Text>
                </View>
                <Text accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.arrow}>›</Text>
              </Card>
            </Pressable>
          ))
        ) : (
          <Card style={styles.emptyCard}>
            <Text allowFontScaling style={styles.emptyText}>Пока нет событий. Начните с небольшой победы сегодня.</Text>
          </Card>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  arrow: { color: colors.accent3, fontSize: 28, lineHeight: 32 },
  cardTitle: { ...typography.h2, color: colors.accent },
  content: { gap: spacing.s16, paddingTop: spacing.s24 },
  createCard: { backgroundColor: colors.surface },
  emptyCard: { backgroundColor: colors.backgroundAlt },
  emptyText: { ...typography.bodySmall, color: colors.textTertiary },
  eventCard: { alignItems: 'center', flexDirection: 'row', gap: spacing.s12, padding: spacing.s12 },
  eventCopy: { flex: 1 },
  eventDate: { ...typography.caption, color: colors.textTertiary, marginTop: spacing.s2 },
  eventDot: { backgroundColor: colors.accent12, borderRadius: 9, height: 18, width: 18 },
  eventPressable: { borderRadius: radii.r16 },
  eventText: { ...typography.bodySemibold, color: colors.accent },
  history: { gap: spacing.s12 },
  historyTitle: { ...typography.h2, color: colors.accent },
  input: {
    ...typography.body,
    backgroundColor: colors.background,
    borderColor: colors.surfaceAlt,
    borderRadius: radii.r12,
    borderWidth: 1,
    color: colors.textPrimary,
    marginTop: spacing.s12,
    minHeight: 112,
    padding: spacing.s12,
  },
  photoHint: { ...typography.caption, color: colors.textTertiary, marginTop: spacing.s8 },
  pressed: { opacity: 0.86 },
  saveButton: { marginTop: spacing.s12 },
  subtitle: { ...typography.body, color: colors.textTertiary, marginTop: spacing.s4 },
  sync: { marginTop: spacing.s12 },
  title: { ...typography.h1, color: colors.accent },
});
