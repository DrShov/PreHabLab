import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BrandLogo, Button, Card, Screen } from '@/components';
import { colors, spacing, typography } from '@/theme';

export type EmailVerificationStatus = 'PENDING' | 'VERIFIED';

export interface EmailVerificationScreenProps {
  readonly initialStatus?: EmailVerificationStatus;
  readonly onContinue?: () => void;
  readonly onRefreshStatus?: () => void;
  readonly onResend?: () => void;
  readonly onSignOut?: () => void;
}

export function EmailVerificationScreen({
  initialStatus = 'PENDING',
  onContinue,
  onRefreshStatus,
  onResend,
  onSignOut,
}: EmailVerificationScreenProps) {
  const [resendAvailable, setResendAvailable] = useState(true);
  const [statusChecked, setStatusChecked] = useState(false);
  const isVerified = initialStatus === 'VERIFIED';

  const resend = () => {
    if (!resendAvailable || isVerified) {
      return;
    }

    setResendAvailable(false);
    onResend?.();
  };

  return (
    <Screen contentContainerStyle={styles.content} scrollable testID="email-verification-screen">
      <View style={styles.brandBlock}>
        <BrandLogo width={140} />
        <Text accessibilityRole="header" allowFontScaling style={styles.title}>Подтвердите email</Text>
      </View>

      <Card accessible accessibilityLabel={isVerified ? 'Email подтверждён.' : 'Email ожидает подтверждения.'} style={isVerified ? styles.verifiedCard : styles.pendingCard}>
        <Text accessibilityLiveRegion="polite" allowFontScaling style={styles.statusTitle}>
          {isVerified ? 'Email подтверждён' : 'Проверьте почту'}
        </Text>
        <Text allowFontScaling style={styles.statusCopy}>
          {isVerified
            ? 'Теперь доступны ИИ-помощник и оформление подписки.'
            : 'Мы отправили одноразовую ссылку. До подтверждения доступны настройка профиля и управление данными.'}
        </Text>
        {!isVerified ? (
          <Text allowFontScaling style={styles.statusHint}>
            Откройте ссылку из письма. Экран обновится после безопасного подтверждения токена на сервере.
          </Text>
        ) : null}
      </Card>

      {isVerified ? (
        <Button label="Продолжить" onPress={onContinue} />
      ) : (
        <>
          <Button disabled={!resendAvailable} label={resendAvailable ? 'Отправить письмо ещё раз' : 'Письмо отправлено'} onPress={resend} variant="secondary" />
          <Button label="Обновить статус подтверждения" onPress={() => {
            setStatusChecked(true);
            onRefreshStatus?.();
          }} variant="secondary" />
          {statusChecked ? (
            <Text accessibilityLiveRegion="polite" allowFontScaling style={styles.checked}>
              Проверяем статус. Доступ откроется только после подтверждения одноразовой ссылки сервером.
            </Text>
          ) : null}
        </>
      )}
      <Button label="Выйти из аккаунта" onPress={onSignOut} variant="secondary" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  brandBlock: { alignItems: 'center', gap: spacing.s8 },
  checked: { ...typography.caption, color: colors.textTertiary, textAlign: 'center' },
  content: { gap: spacing.s16, justifyContent: 'center', paddingTop: spacing.s24 },
  pendingCard: { backgroundColor: colors.background3, gap: spacing.s8 },
  statusCopy: { ...typography.body, color: colors.accent6 },
  statusHint: { ...typography.caption, color: colors.textTertiary, marginTop: spacing.s4 },
  statusTitle: { ...typography.h2, color: colors.accent },
  title: { ...typography.h1, color: colors.accent, textAlign: 'center' },
  verifiedCard: { backgroundColor: colors.surface, gap: spacing.s8 },
});
