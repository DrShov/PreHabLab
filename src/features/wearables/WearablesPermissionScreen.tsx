import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, Card, Screen } from '@/components';
import { colors, spacing, typography } from '@/theme';

export type WearablePlatform = 'ANDROID' | 'IOS';
export type WearablePermission = 'HEART_RATE' | 'HRV' | 'STEPS';
export type WearablePermissionStatus = 'DENIED' | 'GRANTED' | 'NOT_REQUESTED' | 'REQUESTING';

export interface WearablePermissionStates {
  readonly heartRate: WearablePermissionStatus;
  readonly hrv: WearablePermissionStatus;
  readonly steps: WearablePermissionStatus;
}

export interface WearablePermissionRequest {
  readonly permission: WearablePermission;
  readonly platform: WearablePlatform;
}

export interface WearablesPermissionScreenProps {
  initialPermissions?: Partial<WearablePermissionStates>;
  lastImportedAt?: Date;
  onOpenSystemSettings?: (permission: WearablePermission) => void;
  onRequestSystemPermission?: (request: WearablePermissionRequest) => void;
  platform?: WearablePlatform;
}

interface PlatformCopy {
  readonly fallbackPedometer: string;
  readonly hrvMetric: 'RMSSD' | 'SDNN';
  readonly systemName: string;
}

const defaultPermissions: WearablePermissionStates = {
  heartRate: 'NOT_REQUESTED',
  hrv: 'NOT_REQUESTED',
  steps: 'NOT_REQUESTED',
};

const platformCopy: Record<WearablePlatform, PlatformCopy> = {
  ANDROID: {
    fallbackPedometer: 'Встроенный шагомер телефона',
    hrvMetric: 'RMSSD',
    systemName: 'Health Connect',
  },
  IOS: {
    fallbackPedometer: 'Встроенный шагомер iPhone',
    hrvMetric: 'SDNN',
    systemName: 'Apple Health / HealthKit',
  },
};

const permissionCopy: Record<
  WearablePermission,
  { readonly description: string; readonly key: keyof WearablePermissionStates; readonly title: string }
> = {
  HEART_RATE: {
    description: 'ЧСС в покое, если она доступна в системном хранилище здоровья.',
    key: 'heartRate',
    title: 'ЧСС в покое',
  },
  HRV: {
    description: 'Вариабельность сердечного ритма для информационного термометра восстановления.',
    key: 'hrv',
    title: 'ВСР',
  },
  STEPS: {
    description: 'Дневные шаги для прогресса. При отказе остаётся шагомер телефона.',
    key: 'steps',
    title: 'Шаги',
  },
};

function formatRuDateTime(value: Date): string {
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(value);
}

function statusText(status: WearablePermissionStatus): string {
  switch (status) {
    case 'GRANTED':
      return 'Разрешено';
    case 'DENIED':
      return 'Нет разрешения';
    case 'REQUESTING':
      return 'Ожидается ответ системы';
    default:
      return 'Не запрошено';
  }
}

function statusColor(status: WearablePermissionStatus): string {
  switch (status) {
    case 'GRANTED':
      return colors.accentAlt;
    case 'DENIED':
      return colors.accent7;
    case 'REQUESTING':
      return colors.accent10;
    default:
      return colors.accent4;
  }
}

export function WearablesPermissionScreen({
  initialPermissions,
  lastImportedAt,
  onOpenSystemSettings,
  onRequestSystemPermission,
  platform = 'IOS',
}: WearablesPermissionScreenProps) {
  const [permissions, setPermissions] = useState<WearablePermissionStates>(() => ({
    ...defaultPermissions,
    ...initialPermissions,
  }));
  const copy = platformCopy[platform];

  const requestPermission = (permission: WearablePermission) => {
    const status = permissions[permissionCopy[permission].key];
    if (status === 'DENIED') {
      onOpenSystemSettings?.(permission);
      return;
    }

    if (status === 'GRANTED' || status === 'REQUESTING') {
      return;
    }

    setPermissions((current) => ({
      ...current,
      [permissionCopy[permission].key]: 'REQUESTING',
    }));
    onRequestSystemPermission?.({ permission, platform });
  };

  return (
    <Screen contentContainerStyle={styles.content} scrollable testID="wearables-permission-screen">
      <View>
        <Text accessibilityRole="header" allowFontScaling style={styles.title}>Часы и данные здоровья</Text>
        <Text allowFontScaling style={styles.subtitle}>
          Подключение необязательно. Отказ от разрешений не ограничивает остальные функции приложения.
        </Text>
      </View>

      <Card style={styles.systemCard}>
        <Text allowFontScaling style={styles.cardTitle}>{copy.systemName}</Text>
        <Text allowFontScaling style={styles.cardCopy}>
          Запросим только те категории, которые вы выберете ниже. Прямое Bluetooth-подключение к часам не используется.
        </Text>
        <Text allowFontScaling style={styles.importStatus}>
          {lastImportedAt ? `Последний импорт: ${formatRuDateTime(lastImportedAt)}` : 'Импорт данных пока не выполнялся'}
        </Text>
      </Card>

      <View style={styles.permissions}>
        {(Object.keys(permissionCopy) as WearablePermission[]).map((permission) => {
          const item = permissionCopy[permission];
          const status = permissions[item.key];
          const actionLabel = status === 'DENIED'
            ? 'Открыть настройки ОС'
            : status === 'GRANTED'
              ? 'Разрешение получено'
              : status === 'REQUESTING'
                ? 'Ожидается ответ ОС'
                : `Разрешить ${item.title.toLocaleLowerCase('ru-RU')}`;

          return (
            <Card key={permission} accessible accessibilityLabel={`${item.title}. ${statusText(status)}. ${item.description}`} style={styles.permissionCard}>
              <View style={styles.permissionHeader}>
                <View accessibilityElementsHidden style={[styles.statusDot, { backgroundColor: statusColor(status) }]} />
                <View style={styles.permissionCopy}>
                  <Text allowFontScaling style={styles.permissionTitle}>{item.title}</Text>
                  <Text allowFontScaling style={styles.permissionDescription}>{item.description}</Text>
                </View>
              </View>
              <Text allowFontScaling style={[styles.permissionStatus, { color: statusColor(status) }]}>{statusText(status)}</Text>
              <Button
                disabled={status === 'GRANTED' || status === 'REQUESTING'}
                label={actionLabel}
                onPress={() => requestPermission(permission)}
                style={styles.permissionAction}
                variant="secondary"
              />
            </Card>
          );
        })}
      </View>

      <Card style={styles.fallbackCard}>
        <Text allowFontScaling style={styles.cardTitle}>Резервный источник шагов</Text>
        <Text allowFontScaling style={styles.cardCopy}>
          {copy.fallbackPedometer} остаётся доступным, если данные из {copy.systemName} не разрешены или пока не получены.
        </Text>
      </Card>

      <Card style={styles.separationCard}>
        <Text allowFontScaling style={styles.cardTitle}>Как обрабатываются данные восстановления</Text>
        <Text allowFontScaling style={styles.cardCopy}>
          Для {copy.systemName} используется ВСР {copy.hrvMetric}. SDNN из HealthKit и RMSSD из Health Connect не сравниваются и не объединяются в одну базовую линию.
        </Text>
        <Text allowFontScaling style={styles.disclaimer}>
          Индикатор восстановления носит информационный характер и не заменяет консультацию врача.
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  cardCopy: { ...typography.bodySmall, color: colors.accent6, marginTop: spacing.s4 },
  cardTitle: { ...typography.h2, color: colors.accent },
  content: { gap: spacing.s16, paddingTop: spacing.s24 },
  disclaimer: { ...typography.caption, color: colors.textTertiary, marginTop: spacing.s12 },
  fallbackCard: { backgroundColor: colors.surface },
  importStatus: { ...typography.caption, color: colors.textTertiary, marginTop: spacing.s12 },
  permissionAction: { marginTop: spacing.s12 },
  permissionCard: { padding: spacing.s16 },
  permissionCopy: { flex: 1 },
  permissionDescription: { ...typography.bodySmall, color: colors.accent6, marginTop: spacing.s2 },
  permissionHeader: { alignItems: 'flex-start', flexDirection: 'row', gap: spacing.s12 },
  permissionStatus: { ...typography.caption, marginTop: spacing.s8 },
  permissionTitle: { ...typography.bodySemibold, color: colors.accent },
  permissions: { gap: spacing.s12 },
  separationCard: { backgroundColor: colors.background3 },
  statusDot: { borderRadius: 6, height: 12, marginTop: spacing.s4, width: 12 },
  subtitle: { ...typography.body, color: colors.textTertiary, marginTop: spacing.s4 },
  systemCard: { backgroundColor: colors.surface },
  title: { ...typography.h1, color: colors.accent },
});
