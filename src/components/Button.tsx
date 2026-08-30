import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { colors, gradients, radii, spacing, typography } from "@/theme";

type ButtonVariant = "primary" | "secondary" | "danger";

interface ButtonProps extends Omit<PressableProps, "children" | "style"> {
  label: string;
  variant?: ButtonVariant;
  isLoading?: boolean;
  style?: StyleProp<ViewStyle>;
}

const palette: Record<
  ButtonVariant,
  {
    background?: string;
    gradient?: typeof gradients.primaryAction;
    text: string;
  }
> = {
  primary: { gradient: gradients.primaryAction, text: colors.background },
  secondary: { background: colors.background, text: colors.accent },
  danger: { background: colors.accent7, text: colors.background },
};

export function Button({
  label,
  variant = "primary",
  isLoading = false,
  disabled = false,
  style,
  ...pressableProps
}: ButtonProps) {
  const isDisabled = disabled || isLoading;
  const buttonPalette = palette[variant];
  const content = isLoading ? (
    <ActivityIndicator color={buttonPalette.text} />
  ) : (
    <Text
      allowFontScaling
      maxFontSizeMultiplier={1.4}
      style={[styles.label, { color: buttonPalette.text }]}
    >
      {label}
    </Text>
  );

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ busy: isLoading, disabled: isDisabled }}
      disabled={isDisabled}
      hitSlop={spacing.s4}
      style={({ pressed }) => [
        styles.button,
        buttonPalette.background
          ? { backgroundColor: buttonPalette.background }
          : undefined,
        !buttonPalette.gradient && styles.nonGradient,
        variant === "secondary" && styles.secondary,
        isDisabled && styles.disabled,
        pressed && !isDisabled && styles.pressed,
        style,
      ]}
      {...pressableProps}
    >
      {buttonPalette.gradient ? (
        <LinearGradient
          colors={buttonPalette.gradient}
          end={{ x: 1, y: 0.5 }}
          start={{ x: 0, y: 0.5 }}
          style={styles.gradient}
        >
          {content}
        </LinearGradient>
      ) : (
        content
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    borderRadius: radii.pill,
    justifyContent: "center",
    minHeight: 56,
    overflow: "hidden",
  },
  disabled: {
    opacity: 0.4,
  },
  label: {
    ...typography.bodySemibold,
    textAlign: "center",
  },
  nonGradient: {
    paddingHorizontal: spacing.s24,
  },
  gradient: {
    alignItems: "center",
    alignSelf: "stretch",
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: spacing.s24,
  },
  pressed: {
    opacity: 0.86,
  },
  secondary: {
    borderColor: colors.surfaceAlt,
    borderWidth: 1,
  },
});
