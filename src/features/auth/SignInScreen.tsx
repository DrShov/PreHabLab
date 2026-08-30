import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BrandLogo, Button, Card, Screen } from '@/components';
import { colors, spacing, typography } from '@/theme';

import { AuthField } from './AuthField';
import { isValidEmail } from './authValidation';

export interface SignInCredentials {
  readonly email: string;
  readonly password: string;
}

export interface SignInScreenProps {
  readonly initialEmail?: string;
  readonly onForgotPassword?: () => void;
  readonly onSignIn?: (credentials: SignInCredentials) => void;
  readonly onSignUp?: () => void;
}

export function SignInScreen({
  initialEmail = '',
  onForgotPassword,
  onSignIn,
  onSignUp,
}: SignInScreenProps) {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const emailIsValid = isValidEmail(email);
  const canSubmit = emailIsValid && password.length > 0;

  const submit = () => {
    setSubmitted(true);
    if (!canSubmit) {
      return;
    }

    onSignIn?.({ email: email.trim(), password });
  };

  return (
    <Screen contentContainerStyle={styles.content} scrollable testID="sign-in-screen">
      <View style={styles.brandBlock}>
        <BrandLogo width={140} />
        <Text accessibilityRole="header" allowFontScaling style={styles.title}>Вход</Text>
        <Text allowFontScaling style={styles.subtitle}>Введите данные аккаунта, чтобы продолжить.</Text>
      </View>

      <Card style={styles.form}>
        <AuthField
          autoComplete="email"
          error={submitted && !emailIsValid ? 'Введите email в формате name@example.com.' : undefined}
          keyboardType="email-address"
          label="Email"
          onChangeText={setEmail}
          placeholder="name@example.com"
          value={email}
        />
        <AuthField
          autoComplete="current-password"
          label="Пароль"
          onChangeText={setPassword}
          placeholder="Введите пароль"
          secureTextEntry
          value={password}
        />
        <Pressable accessibilityRole="button" hitSlop={spacing.s4} onPress={onForgotPassword} style={styles.textAction}>
          <Text allowFontScaling style={styles.textActionLabel}>Не помню пароль</Text>
        </Pressable>
      </Card>

      <Button disabled={!canSubmit} label="Войти" onPress={submit} />
      <View style={styles.footer}>
        <Text allowFontScaling style={styles.footerText}>Нет аккаунта?</Text>
        <Pressable accessibilityRole="button" hitSlop={spacing.s4} onPress={onSignUp}>
          <Text allowFontScaling style={styles.footerAction}>Зарегистрироваться</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  brandBlock: { alignItems: 'center', gap: spacing.s8 },
  content: { gap: spacing.s16, justifyContent: 'center', paddingTop: spacing.s24 },
  footer: { alignItems: 'center', flexDirection: 'row', gap: spacing.s6, justifyContent: 'center' },
  footerAction: { ...typography.bodySemibold, color: colors.accent3 },
  footerText: { ...typography.bodySmall, color: colors.textTertiary },
  form: { gap: spacing.s16 },
  subtitle: { ...typography.body, color: colors.textTertiary, textAlign: 'center' },
  textAction: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  textActionLabel: { ...typography.bodySemibold, color: colors.accent3 },
  title: { ...typography.h1, color: colors.accent },
});
