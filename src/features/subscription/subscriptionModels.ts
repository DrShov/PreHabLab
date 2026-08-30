export type SubscriptionStatus = 'ACTIVE' | 'CANCELLED' | 'EXPIRED' | 'PAST_DUE' | 'TRIAL';

export interface SubscriptionSnapshot {
  readonly cancelAtPeriodEnd: boolean;
  readonly currentPeriodEnd?: Date;
  readonly status: SubscriptionStatus;
  readonly trialEndsAt?: Date;
}

export const sampleTrialSubscription: SubscriptionSnapshot = {
  cancelAtPeriodEnd: false,
  status: 'TRIAL',
  trialEndsAt: new Date('2026-09-02T10:00:00Z'),
};

export function getSubscriptionAccess(status: SubscriptionStatus): boolean {
  return status === 'ACTIVE' || status === 'TRIAL';
}

export function getSubscriptionStatusTitle(status: SubscriptionStatus): string {
  switch (status) {
    case 'ACTIVE':
      return 'Premium активен';
    case 'CANCELLED':
      return 'Подписка отменена';
    case 'EXPIRED':
      return 'Пробный период завершён';
    case 'PAST_DUE':
      return 'Нужно обновить оплату';
    default:
      return 'Пробный период активен';
  }
}

export function getTrialTimeLeft(trialEndsAt: Date | undefined, now = new Date()): string | undefined {
  if (!trialEndsAt) {
    return undefined;
  }

  const totalHours = Math.max(0, Math.ceil((trialEndsAt.getTime() - now.getTime()) / (60 * 60 * 1000)));
  return totalHours > 0 ? `${totalHours} ч` : 'завершён';
}
