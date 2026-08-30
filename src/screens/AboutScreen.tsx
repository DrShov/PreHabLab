import { StyleSheet, Text, View } from 'react-native';

import { BrandLogo, Card, Screen } from '@/components';
import { colors, spacing, typography } from '@/theme';

export function AboutScreen() {
  return (
    <Screen contentContainerStyle={styles.content} scrollable testID="about-screen">
      <View style={styles.brandBlock}>
        <BrandLogo width={140} />
        <Text accessibilityRole="header" allowFontScaling style={styles.title}>
          О приложении
        </Text>
      </View>

      <Card style={styles.card}>
        <Text allowFontScaling style={styles.cardTitle}>ПреабЛаб</Text>
        <Text allowFontScaling style={styles.copy}>
          Версия 0.1.0
        </Text>
        <Text allowFontScaling style={styles.copy}>
          Помогает бережно поддерживать активность, питание и полезные привычки до и после операции.
        </Text>
      </Card>

      <Card style={styles.noticeCard}>
        <Text allowFontScaling style={styles.cardTitle}>Важно</Text>
        <Text allowFontScaling style={styles.copy}>
          Приложение не является медицинским изделием и не заменяет консультацию врача.
        </Text>
      </Card>

      <Card>
        <Text allowFontScaling style={styles.cardTitle}>Поддержка и документы</Text>
        <Text allowFontScaling style={styles.copy}>
          Политика конфиденциальности, сведения об обработке данных и лицензии доступны в составе приложения и на сайте поддержки.
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  brandBlock: { alignItems: 'center', gap: spacing.s8 },
  card: { backgroundColor: colors.surface },
  cardTitle: { ...typography.h2, color: colors.accent },
  content: { gap: spacing.s16, justifyContent: 'center', paddingTop: spacing.s24 },
  copy: { ...typography.bodySmall, color: colors.accent6, marginTop: spacing.s8 },
  noticeCard: { backgroundColor: colors.background3 },
  title: { ...typography.h1, color: colors.accent },
});
