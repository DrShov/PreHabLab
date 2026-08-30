import { StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import Feather from "@expo/vector-icons/Feather";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";

import { BrandLogo, Button, Card, Screen } from "@/components";
import type { RootStackParamList } from "@/navigation/types";
import { colors, radii, spacing, typography } from "@/theme";

type BenefitIconName =
  | "activity"
  | "award"
  | "food-apple-outline"
  | "message-circle"
  | "smoking-off";

const benefits: ReadonlyArray<{
  description: string;
  icon: BenefitIconName;
  title: string;
}> = [
  {
    description: "Ежедневные прогулки укрепляют легкие и сердце.",
    icon: "activity",
    title: "Контроль активности",
  },
  {
    description: "Достаточное количество белка способствует заживлению тканей.",
    icon: "food-apple-outline",
    title: "Белковое питание",
  },
  {
    description: "Позитивный настрой снижает предоперационный стресс.",
    icon: "award",
    title: "Ежедневная мотивация",
  },
  {
    description: "Улучшает работу внутренних органов.",
    icon: "smoking-off",
    title: "Отказ от курения и алкоголя",
  },
  {
    description: "Подскажет, выслушает и подбодрит.",
    icon: "message-circle",
    title: "ИИ-помощник",
  },
];

function BenefitIcon({ name }: { name: BenefitIconName }) {
  const icon =
    name === "food-apple-outline" || name === "smoking-off" ? (
      <MaterialCommunityIcons color={colors.accent3} name={name} size={24} />
    ) : (
      <Feather color={colors.accent3} name={name} size={22} />
    );

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.iconContainer}
    >
      {icon}
    </View>
  );
}

export function OnboardingScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  return (
    <Screen
      contentContainerStyle={styles.content}
      scrollable
      testID="onboarding-screen"
    >
      <View style={styles.hero}>
        <BrandLogo width={150} />
        <Text accessibilityRole="header" allowFontScaling style={styles.title}>
          Здоровый образ жизни до операции и навсегда!
        </Text>
        <Text allowFontScaling style={styles.description}>
          Предоперационный фитнес, питание и мотивация
        </Text>
      </View>

      <View
        accessibilityLabel="Пять преимуществ приложения"
        style={styles.benefits}
      >
        {benefits.map((benefit) => (
          <Card
            accessible
            accessibilityLabel={`${benefit.title}. ${benefit.description}`}
            key={benefit.title}
            style={styles.benefitCard}
          >
            <BenefitIcon name={benefit.icon} />
            <View style={styles.benefitCopy}>
              <Text allowFontScaling style={styles.benefitTitle}>
                {benefit.title}
              </Text>
              <Text allowFontScaling style={styles.benefitDescription}>
                {benefit.description}
              </Text>
            </View>
          </Card>
        ))}
      </View>

      <Button
        label="Начать улучшать себя!"
        onPress={() => navigation.navigate("sign-up")}
        style={styles.cta}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  benefitCard: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.s16,
    minHeight: 80,
    padding: spacing.s12,
  },
  benefitCopy: {
    flex: 1,
  },
  benefitDescription: {
    ...typography.caption,
    color: colors.textTertiary,
    marginTop: spacing.s2,
  },
  benefitTitle: {
    ...typography.bodySemibold,
    color: colors.accent,
  },
  benefits: {
    gap: spacing.s12,
    marginTop: spacing.s24,
  },
  content: {
    paddingTop: spacing.s24,
  },
  cta: {
    marginTop: spacing.s24,
  },
  description: {
    ...typography.body,
    color: colors.textTertiary,
    marginTop: spacing.s12,
    textAlign: "center",
  },
  hero: {
    alignItems: "center",
  },
  iconContainer: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radii.r12,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  title: {
    ...typography.h1,
    color: colors.accent,
    marginTop: spacing.s16,
    textAlign: "center",
  },
});
