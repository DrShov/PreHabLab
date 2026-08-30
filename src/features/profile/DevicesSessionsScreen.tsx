import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, Card, Screen } from '@/components';
import { colors, spacing, typography } from '@/theme';

export interface TrustedDeviceSession {
  readonly id: string;
  readonly isCurrent: boolean;
  readonly lastActiveAt: Date;
  readonly name: string;
  readonly platform: 'ANDROID' | 'IOS' | 'WEB';
}

export interface DevicesSessionsScreenProps {
  readonly initialSessions?: readonly TrustedDeviceSession[];
  readonly onReauthenticateCurrentDevice?: () => void;
  readonly onRevokeSession?: (session: TrustedDeviceSession) => void;
}

const sampleSessions: readonly TrustedDeviceSession[] = [
  { id: 'current', isCurrent: true, lastActiveAt: new Date('2026-08-30T08:15:00Z'), name: 'iPhone Марии', platform: 'IOS' },
  { id: 'tablet', isCurrent: false, lastActiveAt: new Date('2026-08-29T18:40:00Z'), name: 'iPad', platform: 'IOS' },
  { id: 'web', isCurrent: false, lastActiveAt: new Date('2026-08-28T12:00:00Z'), name: 'Браузер на компьютере', platform: 'WEB' },
];

function formatLastActive(value: Date): string {
  return new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' }).format(value);
}

export function DevicesSessionsScreen({
  initialSessions = sampleSessions,
  onReauthenticateCurrentDevice,
  onRevokeSession,
}: DevicesSessionsScreenProps) {
  const [sessions, setSessions] = useState<readonly TrustedDeviceSession[]>(initialSessions);
  const [confirmingId, setConfirmingId] = useState<string>();
  const [revokedName, setRevokedName] = useState<string>();

  const revoke = (session: TrustedDeviceSession) => {
    if (session.isCurrent) {
      onReauthenticateCurrentDevice?.();
      return;
    }

    if (confirmingId !== session.id) {
      setConfirmingId(session.id);
      return;
    }

    setSessions((current) => current.filter((item) => item.id !== session.id));
    setConfirmingId(undefined);
    setRevokedName(session.name);
    onRevokeSession?.(session);
  };

  return (
    <Screen contentContainerStyle={styles.content} scrollable testID="devices-sessions-screen">
      <View>
        <Text accessibilityRole="header" allowFontScaling style={styles.title}>Устройства и сессии</Text>
        <Text allowFontScaling style={styles.subtitle}>Здесь нет точной геолокации — только устройство, платформа и последняя активность.</Text>
      </View>

      {revokedName ? <Text accessibilityLiveRegion="polite" allowFontScaling style={styles.success}>Сессия «{revokedName}» отозвана.</Text> : null}

      <View style={styles.list}>
        {sessions.map((session) => {
          const confirming = confirmingId === session.id;
          return (
            <Card accessible accessibilityLabel={`${session.name}, ${session.platform}, последняя активность ${formatLastActive(session.lastActiveAt)}${session.isCurrent ? ', текущее устройство' : ''}`} key={session.id} style={session.isCurrent ? styles.currentCard : undefined}>
              <Text allowFontScaling style={styles.deviceName}>{session.name}</Text>
              <Text allowFontScaling style={styles.deviceDetail}>{session.platform} · Последняя активность: {formatLastActive(session.lastActiveAt)}</Text>
              {session.isCurrent ? <Text allowFontScaling style={styles.currentLabel}>Это устройство</Text> : null}
              <Button
                label={session.isCurrent ? 'Выйти и войти заново' : confirming ? 'Подтвердить отзыв сессии' : 'Отозвать сессию'}
                onPress={() => revoke(session)}
                style={styles.action}
                variant={session.isCurrent ? 'secondary' : 'danger'}
              />
              {confirming ? <Text accessibilityLiveRegion="polite" allowFontScaling style={styles.confirmation}>Подтвердите отзыв: на этом устройстве потребуется новый вход.</Text> : null}
            </Card>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  action: { marginTop: spacing.s12 },
  confirmation: { ...typography.caption, color: colors.accent8, marginTop: spacing.s8 },
  content: { gap: spacing.s16, paddingTop: spacing.s24 },
  currentCard: { backgroundColor: colors.surface },
  currentLabel: { ...typography.caption, color: colors.accent3, marginTop: spacing.s8 },
  deviceDetail: { ...typography.bodySmall, color: colors.textTertiary, marginTop: spacing.s4 },
  deviceName: { ...typography.h2, color: colors.accent },
  list: { gap: spacing.s12 },
  subtitle: { ...typography.body, color: colors.textTertiary, marginTop: spacing.s4 },
  success: { ...typography.bodySemibold, color: colors.accent3 },
  title: { ...typography.h1, color: colors.accent },
});
