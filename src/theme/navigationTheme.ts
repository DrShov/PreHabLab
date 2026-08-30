import { DefaultTheme, type Theme } from "@react-navigation/native";

import { colors, fonts } from "./tokens";

export const navigationTheme: Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: colors.canvasStart,
    border: colors.surfaceAlt,
    card: colors.background,
    notification: colors.accent7,
    primary: colors.accentAlt,
    text: colors.textPrimary,
  },
  fonts: {
    ...DefaultTheme.fonts,
    bold: { fontFamily: fonts.schibstedGroteskBold, fontWeight: "700" },
    medium: { fontFamily: fonts.manropeSemibold, fontWeight: "600" },
    regular: { fontFamily: fonts.manropeRegular, fontWeight: "400" },
  },
};
