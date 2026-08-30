import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { colors, radii, spacing, typography } from '@/theme';

export interface AuthFieldProps extends Omit<TextInputProps, 'style'> {
  readonly error?: string;
  readonly label: string;
}

export function AuthField({ error, label, ...inputProps }: AuthFieldProps) {
  const inputId = inputProps.accessibilityLabel ?? label;

  return (
    <View>
      <Text allowFontScaling style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={inputId}
        autoCapitalize="none"
        placeholderTextColor={colors.textTertiary}
        style={[styles.input, error ? styles.inputError : undefined]}
        {...inputProps}
      />
      {error ? (
        <Text accessibilityLiveRegion="polite" allowFontScaling style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  error: { ...typography.caption, color: colors.accent8, marginTop: spacing.s4 },
  input: {
    ...typography.body,
    borderColor: colors.surfaceAlt,
    borderRadius: radii.r12,
    borderWidth: 1,
    color: colors.accent,
    marginTop: spacing.s6,
    minHeight: 56,
    paddingHorizontal: spacing.s16,
  },
  inputError: { borderColor: colors.accent7 },
  label: { ...typography.bodySemibold, color: colors.accent },
});
