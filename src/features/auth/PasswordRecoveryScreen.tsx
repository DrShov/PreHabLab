import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BrandLogo, Button, Card, Screen } from '@/components';
import { colors, spacing, typography } from '@/theme';

import { AuthField } from './AuthField';
import { isValidEmail } from './authValidation';

export interface PasswordRecoveryScreenProps {
  readonly onBackToSignIn?: () => void;
  readonly onRequestRecovery?: (email: string) => void;
}

export function PasswordRecoveryScreen({ onBackToSignIn, onRequestRecovery }: PasswordRecoveryScreenProps) {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [requestSent, setRequestSent] = useState(false);
  const emailIsValid = isValidEmail(email);

  const requestRecovery = () => {
    setSubmitted(true);
    if (!emailIsValid) {
      return;
    }

    setRequestSent(true);
    onRequestRecovery?.(email.trim());
  };

  return (
    <Screen contentContainerStyle={styles.content} scrollable testID="password-recovery-screen">
      <View style={styles.brandBlock}>
        <BrandLogo width={140} />
        <Text accessibilityRole="header" allowFontScaling style={styles.title}>Восстановление доступа</Text>
      </View>

      {requestSent ? (
        <Card accessible accessibilityLabel="Запрос на восстановление принят." style={styles.confirmationCard}>
          <Text accessibilityLiveRegion="polite" allowFontScaling style={styles.confirmationTitle}>Проверьте почту</Text>
          <Text allowFontScaling style={styles.confirmationCopy}>
            Если адрес связан с подтверждённым аккаунтом, мы отправили инструкции для восстановления доступа.
          </Text>
          <Text allowFontScaling style={styles.safetyCopy}>
            По этому сообщению нельзя определить, зарегистрирован ли email в ПреабЛаб.
          </Text>
        </Card>
      ) : (
        <>
          <Text allowFontScaling style={styles.subtitle}>
            Укажите email. Мы всегда покажем одинаковое подтверждение, чтобы не раскрывать наличие аккаунта.
          </Text>
          <Card>
            <AuthField
              autoComplete="email"
              error={submitted && !emailIsValid ? 'Введите email в формате name@example.com.' : undefined}
              keyboardType="email-address"
              label="Email"
              onChangeText={setEmail}
              placeholder="name@example.com"
              value={email}
            />
          </Card>
          <Button disabled={!emailIsValid} label="Отправить инструкции" onPress={requestRecovery} />
        </>
      )}

      <Button label="Вернуться ко входу" onPress={onBackToSignIn} variant="secondary" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  brandBlock: { alignItems: 'center', gap: spacing.s8 },
  confirmationCard: { backgroundColor: colors.surface, gap: spacing.s8 },
  confirmationCopy: { ...typography.body, color: colors.accent6 },
  confirmationTitle: { ...typography.h2, color: colors.accent3 },
  content: { gap: spacing.s16, justifyContent: 'center', paddingTop: spacing.s24 },
  safetyCopy: { ...typography.caption, color: colors.textTertiary, marginTop: spacing.s4 },
  subtitle: { ...typography.body, color: colors.textTertiary, textAlign: 'center' },
  title: { ...typography.h1, color: colors.accent, textAlign: 'center' },
});
