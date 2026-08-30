import type { AppPhase } from "@/domain/appPhase";

export const colors = {
  actionEnd: "#C62416",
  actionStart: "#FF8A80",
  background: "#ffffff",
  backgroundAlt: "#f0f9f7",
  background3: "#fff0e9",
  canvasMiddle: "#fff0df",
  canvasEnd: "#ffd2a3",
  canvasStart: "#fffaf5",
  tabBar: "#eaf8f6",
  textPrimary: "#18283a",
  textTertiary: "#4e5d6c",
  accent: "#18283a",
  accentAlt: "#16ba8d",
  accent3: "#07594f",
  accent4: "#94a0ad",
  accent5: "#07594f",
  accent6: "#4e5d6c",
  accent7: "#ff746b",
  accent8: "#c62416",
  accent9: "#ef120d",
  accent10: "#8de56d",
  accent11: "#ffd5d0",
  accent12: "#ff746b",
  accent13: "#ff9b6c",
  surface: "#eaf8f6",
  surfaceAlt: "#e4f0ef",
  surface3: "#fff0ed",
} as const;

export const gradients = {
  primaryAction: [colors.actionStart, colors.actionEnd],
  screen: [colors.canvasStart, colors.canvasMiddle, colors.canvasEnd],
} as const;

export const fonts = {
  manropeRegular: "Manrope_400Regular",
  manropeSemibold: "Manrope_600SemiBold",
  manropeBold: "Manrope_700Bold",
  schibstedGroteskBold: "SchibstedGrotesk_700Bold",
} as const;

export const typography = {
  display: {
    fontFamily: fonts.schibstedGroteskBold,
    fontSize: 32,
    fontWeight: "700",
    lineHeight: 38,
  },
  h1: {
    fontFamily: fonts.schibstedGroteskBold,
    fontSize: 28,
    fontWeight: "700",
    lineHeight: 34,
  },
  h2: {
    fontFamily: fonts.schibstedGroteskBold,
    fontSize: 20,
    fontWeight: "700",
    lineHeight: 26,
  },
  bodyLargeBold: {
    fontFamily: fonts.manropeBold,
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 27,
  },
  body: {
    fontFamily: fonts.manropeRegular,
    fontSize: 15,
    fontWeight: "400",
    lineHeight: 22.5,
  },
  bodySemibold: {
    fontFamily: fonts.manropeSemibold,
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 22.5,
  },
  bodyBold: {
    fontFamily: fonts.schibstedGroteskBold,
    fontSize: 16,
    fontWeight: "700",
    lineHeight: 22,
  },
  bodySmall: {
    fontFamily: fonts.manropeRegular,
    fontSize: 14,
    fontWeight: "400",
    lineHeight: 21,
  },
  caption: {
    fontFamily: fonts.manropeRegular,
    fontSize: 12,
    fontWeight: "400",
    lineHeight: 18,
  },
} as const;

export const spacing = {
  s2: 2,
  s4: 4,
  s6: 6,
  s8: 8,
  s10: 10,
  s12: 12,
  s14: 14,
  s16: 16,
  s18: 18,
  s20: 20,
  s24: 24,
  s32: 32,
} as const;

export const radii = {
  r6: 6,
  r8: 8,
  r10: 10,
  r12: 12,
  r14: 14,
  r16: 16,
  r18: 18,
  r20: 20,
  r24: 24,
  r32: 32,
  r34: 34,
  r36: 36,
  pill: 999,
} as const;

export const shadows = {
  elevation1: {
    elevation: 1,
    shadowColor: colors.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
  },
} as const;

export const phaseTheme: Record<
  AppPhase,
  {
    activeAccent: string;
    informationalSurface: string;
    screenBackground: string;
  }
> = {
  PREHAB: {
    activeAccent: colors.accentAlt,
    informationalSurface: colors.surface,
    screenBackground: colors.canvasStart,
  },
  SURGERY_DAY: {
    activeAccent: colors.accent,
    informationalSurface: colors.background3,
    screenBackground: colors.canvasStart,
  },
  LIFESTYLE: {
    activeAccent: colors.accent3,
    informationalSurface: colors.surface,
    screenBackground: colors.canvasStart,
  },
};
