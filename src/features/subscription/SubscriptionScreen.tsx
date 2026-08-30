import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, Card, Screen } from '@/components';
import { colors, spacing, typography } from '@/theme';

import {
  getSubscriptionAccess,
  getSubscriptionStatusTitle,
  getTrialTimeLeft,
  sampleTrialSubscription,
  type SubscriptionSnapshot,
} from './subscriptionModels';

export interface SubscriptionScreenProps {
  readonly emailVerified: boolean;
  readonly initialSubscription?: SubscriptionSnapshot;
  readonly onCancelSubscription?: () => void;
  readonly onOpenPortal?: () => void;
  readonly onRefreshStatus?: () => void;
  readonly onVerifyEmail?: () => void;
}

function formatDate(value: Date | undefined): string | undefined {
  return value ? new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' }).format(value) : undefined;
}

export function SubscriptionScreen({
  emailVerified,
  initialSubscription = sampleTrialSubscription,
  onCancelSubscription,
  onOpenPortal,
  onRefreshStatus,
  onVerifyEmail,
}: SubscriptionScreenProps) {
  const [subscription, setSubscription] = useState(initialSubscription);
  const [portalRequested, setPortalRequested] = useState(false);
  const [cancellationRequested, setCancellationRequested] = useState(false);
  const canOpenPortal = emailVerified && subscription.status !== 'ACTIVE';
  const accessActive = getSubscriptionAccess(subscription.status);
  const expiry = subscription.status === 'TRIAL' ? subscription.trialEndsAt : subscription.currentPeriodEnd;

  const openPortal = () => {
    if (!canOpenPortal) {
      return;
    }

    setPortalRequested(true);
    onOpenPortal?.();
  };

  const requestCancellation = () => {
    if (!cancellationRequested) {
      setCancellationRequested(true);
      return;
    }

    setSubscription((current) => ({ ...current, cancelAtPeriodEnd: true }));
    onCancelSubscription?.();
  };

  return (
    <Screen contentContainerStyle={styles.content} scrollable testID="subscription-screen">
      <View>
        <Text accessibilityRole="header" allowFontScaling style={styles.title}>Подписка</Text>
        <Text allowFontScaling style={styles.subtitle}>Тариф, цена и период определяются сервером и отображаются в защищённом портале.</Text>
      </View>

      <Card accessible accessibilityLabel={`${getSubscriptionStatusTitle(subscription.status)}. ${accessActive ? 'Доступ открыт.' : 'Доступ ограничен.'}`} style={accessActive ? styles.activeCard : styles.inactiveCard}>
        <Text accessibilityLiveRegion="polite" allowFontScaling style={styles.statusTitle}>{getSubscriptionStatusTitle(subscription.status)}</Text>
        {subscription.status === 'TRIAL' ? (
          <Text allowFontScaling style={styles.statusCopy}>
            До конца пробного периода: {getTrialTimeLeft(subscription.trialEndsAt)}{formatDate(subscription.trialEndsAt) ? ` · до ${formatDate(subscription.trialEndsAt)}` : ''}.
          </Text>
        ) : expiry ? <Text allowFontScaling style={styles.statusCopy}>Доступ до {formatDate(expiry)}.</Text> : null}
        {subscription.cancelAtPeriodEnd ? <Text allowFontScaling style={styles.cancelNotice}>Отмена запланирована: доступ сохранится до конца текущего периода.</Text> : null}
      </Card>

      {!emailVerified ? (
        <Card style={styles.verificationCard}>
          <Text allowFontScaling style={styles.verificationTitle}>Подтвердите email</Text>
          <Text allowFontScaling style={styles.statusCopy}>До подтверждения адреса оформление подписки недоступно.</Text>
          <Button label="Подтвердить email" onPress={onVerifyEmail} style={styles.action} variant="secondary" />
        </Card>
      ) : null}

      {subscription.status !== 'ACTIVE' ? (
        <Button disabled={!canOpenPortal} label="Перейти в защищённый портал" onPress={openPortal} />
      ) : null}
      {portalRequested ? (
        <Card style={styles.portalCard}>
          <Text accessibilityLiveRegion="polite" allowFontScaling style={styles.portalTitle}>Портал открыт</Text>
          <Text allowFontScaling style={styles.statusCopy}>
            После возврата из браузера Premium не активируется в приложении автоматически. Обновите статус: доступ появится только после подтверждённого серверного webhook.
          </Text>
        </Card>
      ) : null}

      <Button label="Обновить статус подписки" onPress={onRefreshStatus} variant="secondary" />
      {subscription.status === 'ACTIVE' && !subscription.cancelAtPeriodEnd ? (
        <>
          <Button label={cancellationRequested ? 'Подтвердить отмену в конце периода' : 'Отменить в конце периода'} onPress={requestCancellation} variant="secondary" />
          {cancellationRequested ? <Text accessibilityLiveRegion="polite" allowFontScaling style={styles.confirmation}>Подтвердите действие: доступ сохранится до даты окончания текущего периода.</Text> : null}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  action: { marginTop: spacing.s12 },
  activeCard: { backgroundColor: colors.surface },
  cancelNotice: { ...typography.bodySmall, color: colors.accent5, marginTop: spacing.s8 },
  confirmation: { ...typography.caption, color: colors.accent8, textAlign: 'center' },
  content: { gap: spacing.s16, paddingTop: spacing.s24 },
  inactiveCard: { backgroundColor: colors.background3 },
  portalCard: { backgroundColor: colors.surface },
  portalTitle: { ...typography.h2, color: colors.accent3 },
  statusCopy: { ...typography.bodySmall, color: colors.accent6, marginTop: spacing.s8 },
  statusTitle: { ...typography.h2, color: colors.accent },
  subtitle: { ...typography.body, color: colors.textTertiary, marginTop: spacing.s4 },
  title: { ...typography.h1, color: colors.accent },
  verificationCard: { backgroundColor: colors.background3 },
  verificationTitle: { ...typography.h2, color: colors.accent5 },
});
