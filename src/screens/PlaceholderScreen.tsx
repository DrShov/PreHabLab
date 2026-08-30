import { StyleSheet, Text } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { BrandLogo, Button, Card, Screen } from '@/components';
import type { RootStackParamList } from '@/navigation/types';
import { colors, spacing, typography } from '@/theme';

interface PlaceholderScreenProps {
  purpose: string;
  showBrandLogo?: boolean;
  title: string;
}

export function PlaceholderScreen({
  purpose,
  showBrandLogo = false,
  title,
}: PlaceholderScreenProps) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  return (
    <Screen contentContainerStyle={styles.content} scrollable>
      {showBrandLogo ? <BrandLogo width={140} style={styles.logo} /> : null}
      <Text accessibilityRole="header" allowFontScaling style={styles.title}>
        {title}
      </Text>
      <Card accessible accessibilityLabel={`Временное состояние экрана: ${title}`} style={styles.card}>
        <Text allowFontScaling style={styles.cardTitle}>
          Экран подготовлен
        </Text>
        <Text allowFontScaling style={styles.description}>
          {purpose}
        </Text>
        <Text allowFontScaling style={styles.note}>
          Здесь пока нет ввода, сетевых запросов, хранения медицинских данных или доступа к датчикам.
        </Text>
      </Card>
      {navigation.canGoBack() ? (
        <Button label="Назад" onPress={() => navigation.goBack()} style={styles.backButton} variant="secondary" />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  backButton: {
    marginTop: spacing.s24,
  },
  card: {
    marginTop: spacing.s24,
  },
  cardTitle: {
    ...typography.bodyLargeBold,
    color: colors.accent,
  },
  content: {
    justifyContent: 'center',
    paddingTop: spacing.s32,
  },
  description: {
    ...typography.body,
    color: colors.accent6,
    marginTop: spacing.s12,
  },
  logo: {
    alignSelf: 'center',
    marginBottom: spacing.s24,
  },
  note: {
    ...typography.bodySmall,
    color: colors.textTertiary,
    marginTop: spacing.s16,
  },
  title: {
    ...typography.h1,
    color: colors.accent,
  },
});
