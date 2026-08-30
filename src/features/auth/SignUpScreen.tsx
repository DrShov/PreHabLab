import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BrandLogo, Button, Card, Screen } from '@/components';
import { colors, radii, spacing, typography } from '@/theme';

import { AuthField } from './AuthField';
import { getLocalTimeZone, getPasswordError, isValidEmail } from './authValidation';

export interface SignUpRequest {
  readonly email: string;
  readonly medicalDisclaimerAccepted: boolean;
  readonly password: string;
  readonly privacyConsent: boolean;
  readonly timeZone: string;
}

export interface SignUpScreenProps {
  readonly initialTimeZone?: string;
  readonly onOpenPrivacyPolicy?: () => void;
  readonly onSignIn?: () => void;
  readonly onSignUp?: (request: SignUpRequest) => void;
}

function ConsentRow({ checked, label, onPress }: { checked: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      hitSlop={spacing.s4}
      onPress={onPress}
      style={styles.consentRow}
    >
      <View accessibilityElementsHidden style={[styles.checkbox, checked && styles.checkboxSelected]}>
        <Text allowFontScaling={false} style={styles.checkmark}>{checked ? '✓' : ''}</Text>
      </View>
      <Text allowFontScaling style={styles.consentLabel}>{label}</Text>
    </Pressable>
  );
}

export function SignUpScreen({
  initialTimeZone = getLocalTimeZone(),
  onOpenPrivacyPolicy,
  onSignIn,
  onSignUp,
}: SignUpScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [medicalDisclaimerAccepted, setMedicalDisclaimerAccepted] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const emailIsValid = isValidEmail(email);
  const passwordError = getPasswordError(password);
  const passwordsMatch = password === passwordConfirmation;
  const canSubmit = emailIsValid
    && !passwordError
    && passwordsMatch
    && privacyConsent
    && medicalDisclaimerAccepted;

  const submit = () => {
    setSubmitted(true);
    if (!canSubmit) {
      return;
    }

    onSignUp?.({
      email: email.trim(),
      medicalDisclaimerAccepted,
      password,
      privacyConsent,
      timeZone: initialTimeZone,
    });
  };

  return (
    <Screen contentContainerStyle={styles.content} scrollable testID="sign-up-screen">
      <View style={styles.brandBlock}>
        <BrandLogo width={140} />
        <Text accessibilityRole="header" allowFontScaling style={styles.title}>Регистрация</Text>
        <Text allowFontScaling style={styles.subtitle}>Создадим аккаунт и отправим ссылку для подтверждения email.</Text>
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
          autoComplete="new-password"
          error={submitted ? passwordError : undefined}
          label="Пароль"
          onChangeText={setPassword}
          placeholder="Не менее 8 символов"
          secureTextEntry
          value={password}
        />
        <AuthField
          autoComplete="new-password"
          error={submitted && !passwordsMatch ? 'Пароли не совпадают.' : undefined}
          label="Повторите пароль"
          onChangeText={setPasswordConfirmation}
          placeholder="Повторите пароль"
          secureTextEntry
          value={passwordConfirmation}
        />
      </Card>

      <Card style={styles.consents}>
        <ConsentRow
          checked={privacyConsent}
          label="Я согласен(на) на обработку данных согласно политике конфиденциальности."
          onPress={() => setPrivacyConsent((value) => !value)}
        />
        <ConsentRow
          checked={medicalDisclaimerAccepted}
          label="Я понимаю, что приложение не заменяет консультацию врача."
          onPress={() => setMedicalDisclaimerAccepted((value) => !value)}
        />
        <Pressable accessibilityRole="link" hitSlop={spacing.s4} onPress={onOpenPrivacyPolicy} style={styles.policyAction}>
          <Text allowFontScaling style={styles.policyActionLabel}>Открыть политику конфиденциальности</Text>
        </Pressable>
        {submitted && !canSubmit ? (
          <Text accessibilityLiveRegion="polite" allowFontScaling style={styles.formError}>
            Заполните поля и подтвердите оба согласия.
          </Text>
        ) : null}
      </Card>

      <Button disabled={!canSubmit} label="Создать аккаунт" onPress={submit} />
      <View style={styles.footer}>
        <Text allowFontScaling style={styles.footerText}>Уже есть аккаунт?</Text>
        <Pressable accessibilityRole="button" hitSlop={spacing.s4} onPress={onSignIn}>
          <Text allowFontScaling style={styles.footerAction}>Войти</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  brandBlock: { alignItems: 'center', gap: spacing.s8 },
  checkbox: {
    alignItems: 'center',
    borderColor: colors.accent4,
    borderRadius: radii.r6,
    borderWidth: 1,
    height: 24,
    justifyContent: 'center',
    marginTop: spacing.s2,
    width: 24,
  },
  checkboxSelected: { backgroundColor: colors.accentAlt, borderColor: colors.accentAlt },
  checkmark: { color: colors.background, fontSize: 16, fontWeight: '700' },
  consentLabel: { ...typography.bodySmall, color: colors.accent6, flex: 1 },
  consentRow: { alignItems: 'flex-start', flexDirection: 'row', gap: spacing.s12, minHeight: 44 },
  consents: { gap: spacing.s12 },
  content: { gap: spacing.s16, paddingTop: spacing.s24 },
  footer: { alignItems: 'center', flexDirection: 'row', gap: spacing.s6, justifyContent: 'center' },
  footerAction: { ...typography.bodySemibold, color: colors.accent3 },
  footerText: { ...typography.bodySmall, color: colors.textTertiary },
  form: { gap: spacing.s16 },
  formError: { ...typography.caption, color: colors.accent8 },
  policyAction: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  policyActionLabel: { ...typography.bodySemibold, color: colors.accent3 },
  subtitle: { ...typography.body, color: colors.textTertiary, textAlign: 'center' },
  title: { ...typography.h1, color: colors.accent },
});
