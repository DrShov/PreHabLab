import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, Card, Screen } from '@/components';
import { colors, radii, spacing, typography } from '@/theme';

export type DataExportStatus = 'NOT_REQUESTED' | 'PROCESSING' | 'READY';
export type DeletionStatus = 'IDLE' | 'REQUESTED' | 'CONFIRMED';

export interface DataExportInfo {
  readonly expiresAt?: Date;
  readonly status: DataExportStatus;
}

export interface PrivacyDataScreenProps {
  readonly initialExport?: DataExportInfo;
  readonly onConfirmDeletion?: (password: string) => void;
  readonly onOpenPrivacyPolicy?: () => void;
  readonly onRequestDeletion?: () => void;
  readonly onRequestExport?: () => void;
}

function formatDateTime(value: Date): string {
  return new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' }).format(value);
}

export function PrivacyDataScreen({
  initialExport = { status: 'NOT_REQUESTED' },
  onConfirmDeletion,
  onOpenPrivacyPolicy,
  onRequestDeletion,
  onRequestExport,
}: PrivacyDataScreenProps) {
  const [exportInfo, setExportInfo] = useState<DataExportInfo>(initialExport);
  const [deletionStatus, setDeletionStatus] = useState<DeletionStatus>('IDLE');
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState(false);

  const requestExport = () => {
    setExportInfo({ status: 'PROCESSING' });
    onRequestExport?.();
  };

  const requestDeletion = () => {
    setDeletionStatus('REQUESTED');
    onRequestDeletion?.();
  };

  const confirmDeletion = () => {
    if (password.length === 0) {
      setPasswordError(true);
      return;
    }

    setPasswordError(false);
    setDeletionStatus('CONFIRMED');
    onConfirmDeletion?.(password);
    setPassword('');
  };

  return (
    <Screen contentContainerStyle={styles.content} scrollable testID="privacy-data-screen">
      <View>
        <Text accessibilityRole="header" allowFontScaling style={styles.title}>Конфиденциальность и данные</Text>
        <Text allowFontScaling style={styles.subtitle}>Понятно рассказываем, что хранится на устройстве и что синхронизируется с вашим аккаунтом.</Text>
      </View>

      <Card style={styles.dataCard}>
        <Text allowFontScaling style={styles.cardTitle}>Ваши данные</Text>
        <Text allowFontScaling style={styles.copy}>На устройстве: черновики, кэш истории, очереди синхронизации и настройки.</Text>
        <Text allowFontScaling style={styles.copy}>В аккаунте: профиль, цели, подтверждённые записи и согласия. Фото и агрегаты часов обрабатываются только для заявленных функций.</Text>
        <Text allowFontScaling style={styles.caption}>Пароли, токены, тексты чата, фото и показатели здоровья не записываются в журналы приложения.</Text>
      </Card>

      <Card>
        <Text allowFontScaling style={styles.cardTitle}>Экспорт данных</Text>
        <Text allowFontScaling style={styles.copy}>
          Экспорт создаётся сервером в непубличном файле. Ссылка ограничена по времени и не откроется автоматически.
        </Text>
        {exportInfo.status === 'PROCESSING' ? <Text accessibilityLiveRegion="polite" allowFontScaling style={styles.processing}>Готовим экспорт. Статус обновится после обработки.</Text> : null}
        {exportInfo.status === 'READY' ? (
          <Text accessibilityLiveRegion="polite" allowFontScaling style={styles.ready}>
            Экспорт готов{exportInfo.expiresAt ? ` до ${formatDateTime(exportInfo.expiresAt)}` : ''}.
          </Text>
        ) : null}
        <Button disabled={exportInfo.status === 'PROCESSING'} label={exportInfo.status === 'PROCESSING' ? 'Экспорт готовится' : 'Запросить экспорт'} onPress={requestExport} style={styles.action} variant="secondary" />
      </Card>

      <Card style={styles.dangerCard}>
        <Text allowFontScaling style={styles.dangerTitle}>Удаление аккаунта</Text>
        <Text allowFontScaling style={styles.copy}>
          Это двухшаговое действие. После подтверждения доступ будет закрыт, сессии отозваны, а сервер удалит данные, объекты и задачи по срокам политики хранения.
        </Text>
        {deletionStatus === 'IDLE' ? <Button label="Начать удаление аккаунта" onPress={requestDeletion} style={styles.action} variant="danger" /> : null}
        {deletionStatus === 'REQUESTED' ? (
          <View style={styles.confirmation}>
            <Text accessibilityLiveRegion="polite" allowFontScaling style={styles.confirmationTitle}>Подтвердите удаление паролем</Text>
            <TextInput
              accessibilityLabel="Текущий пароль для подтверждения удаления аккаунта"
              autoComplete="current-password"
              onChangeText={setPassword}
              placeholder="Текущий пароль"
              placeholderTextColor={colors.textTertiary}
              secureTextEntry
              style={[styles.passwordInput, passwordError && styles.passwordInputError]}
              value={password}
            />
            {passwordError ? <Text accessibilityLiveRegion="polite" allowFontScaling style={styles.error}>Введите текущий пароль перед подтверждением.</Text> : null}
            <Button label="Безвозвратно удалить аккаунт" onPress={confirmDeletion} style={styles.action} variant="danger" />
          </View>
        ) : null}
        {deletionStatus === 'CONFIRMED' ? <Text accessibilityLiveRegion="polite" allowFontScaling style={styles.confirmed}>Запрос подтверждён. Сервер завершит удаление и отзовёт доступ.</Text> : null}
      </Card>

      <Button label="Открыть политику конфиденциальности" onPress={onOpenPrivacyPolicy} variant="secondary" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  action: { marginTop: spacing.s12 },
  caption: { ...typography.caption, color: colors.textTertiary, marginTop: spacing.s12 },
  cardTitle: { ...typography.h2, color: colors.accent },
  confirmed: { ...typography.bodySemibold, color: colors.accent5, marginTop: spacing.s12 },
  confirmation: { marginTop: spacing.s12 },
  confirmationTitle: { ...typography.bodySemibold, color: colors.accent5 },
  content: { gap: spacing.s16, paddingTop: spacing.s24 },
  copy: { ...typography.bodySmall, color: colors.accent6, marginTop: spacing.s8 },
  dangerCard: { backgroundColor: colors.background3 },
  dangerTitle: { ...typography.h2, color: colors.accent5 },
  dataCard: { backgroundColor: colors.surface },
  error: { ...typography.caption, color: colors.accent8, marginTop: spacing.s6 },
  passwordInput: { ...typography.body, borderColor: colors.surfaceAlt, borderRadius: radii.r12, borderWidth: 1, color: colors.accent, marginTop: spacing.s12, minHeight: 56, paddingHorizontal: spacing.s16 },
  passwordInputError: { borderColor: colors.accent7 },
  processing: { ...typography.bodySemibold, color: colors.accent3, marginTop: spacing.s12 },
  ready: { ...typography.bodySemibold, color: colors.accent3, marginTop: spacing.s12 },
  subtitle: { ...typography.body, color: colors.textTertiary, marginTop: spacing.s4 },
  title: { ...typography.h1, color: colors.accent },
});
