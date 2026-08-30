import type { PropsWithChildren } from "react";
import {
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";

import { gradients, spacing } from "@/theme";

type ScreenProps = PropsWithChildren<{
  backgroundColor?: string;
  contentContainerStyle?: StyleProp<ViewStyle>;
  scrollable?: boolean;
  testID?: string;
}>;

export function Screen({
  children,
  backgroundColor,
  contentContainerStyle,
  scrollable = false,
  testID,
}: ScreenProps) {
  const content = scrollable ? (
    <ScrollView
      contentContainerStyle={[styles.scrollContent, contentContainerStyle]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.content, contentContainerStyle]}>{children}</View>
  );

  const screenContent = (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={styles.safeArea}
      testID={testID}
    >
      {content}
    </SafeAreaView>
  );

  if (backgroundColor) {
    return (
      <View style={[styles.background, { backgroundColor }]}>
        {screenContent}
      </View>
    );
  }

  return (
    <LinearGradient
      colors={gradients.screen}
      locations={[0, 0.52, 1]}
      style={styles.background}
    >
      {screenContent}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  background: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.s24,
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: spacing.s32,
    paddingHorizontal: spacing.s24,
  },
});
