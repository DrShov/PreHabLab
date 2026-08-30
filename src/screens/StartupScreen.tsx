import { useEffect } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { BrandLogo, Screen } from '@/components';
import type { RootStackParamList } from '@/navigation/types';
import { colors, spacing, typography } from '@/theme';

interface StartupScreenProps {
  fontsAreLoading: boolean;
}

export function StartupScreen({ fontsAreLoading }: StartupScreenProps) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  useEffect(() => {
    if (fontsAreLoading) {
      return undefined;
    }

    // This temporary flow is local only. Session restoration and database migrations replace it later.
    const timeout = setTimeout(() => navigation.replace('onboarding'), 650);
    return () => clearTimeout(timeout);
  }, [fontsAreLoading, navigation]);

  return (
    <Screen contentContainerStyle={styles.content} testID="splash-screen">
      <View accessible accessibilityLabel="Загрузка приложения ПреабЛаб" style={styles.brandBlock}>
        <BrandLogo width={160} />
        <Text allowFontScaling maxFontSizeMultiplier={1.4} style={styles.appName}>
          ПреабЛаб
        </Text>
      </View>
      <View accessibilityLiveRegion="polite" style={styles.status}>
        <ActivityIndicator color={colors.accentAlt} />
        <Text allowFontScaling maxFontSizeMultiplier={1.4} style={styles.statusText}>
          Подготавливаем приложение
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  appName: {
    ...typography.caption,
    color: colors.textTertiary,
    marginTop: spacing.s8,
  },
  brandBlock: {
    alignItems: 'center',
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: spacing.s32,
  },
  status: {
    alignItems: 'center',
    bottom: spacing.s32,
    gap: spacing.s8,
    position: 'absolute',
  },
  statusText: {
    ...typography.caption,
    color: colors.textTertiary,
  },
});
