import { Pressable, StyleSheet, Text, View } from "react-native";

import { Card, Screen } from "@/components";
import { colors, spacing, typography } from "@/theme";
import type { AppPhase } from "@/domain/appPhase";

import {
  SyncStatus,
  formatRuDate,
  formatRuHitPoints,
  formatRuNumber,
  type SyncState,
} from "@/features/trackers/components";

import {
  GoalRings,
  StressThermometer,
  type StressThermometerData,
} from "./components";

export interface DashboardScreenProps {
  dailyHitPoints?: number;
  goals?: {
    motivation: { current: number; goal: number };
    protein: { current: number; goal: number };
    steps: { current: number; goal: number };
  };
  onOpenHabits?: () => void;
  onOpenHealthGraph?: () => void;
  onOpenRecoveryDetails?: () => void;
  onOpenTrackers?: () => void;
  phase?: AppPhase;
  stressData?: StressThermometerData;
  syncState?: SyncState;
  totalHitPoints?: number;
}

const sampleGoals = {
  motivation: { current: 2, goal: 3 },
  protein: { current: 96, goal: 110 },
  steps: { current: 6480, goal: 7000 },
};

function getPhaseMessage(phase: AppPhase): string {
  if (phase === "PREHAB") {
    return "До операции: 24 дня";
  }

  if (phase === "SURGERY_DAY") {
    return "Сегодня день операции. Берегите себя и следуйте рекомендациям врача.";
  }

  return "Продолжаем здоровый образ жизни";
}

export function DashboardScreen({
  dailyHitPoints = 2,
  goals = sampleGoals,
  onOpenHabits,
  onOpenHealthGraph,
  onOpenRecoveryDetails,
  onOpenTrackers,
  phase = "LIFESTYLE",
  stressData = { measuredAt: new Date(2026, 7, 30, 8, 30), state: "MODERATE" },
  syncState = "PENDING",
  totalHitPoints = 38.5,
}: DashboardScreenProps) {
  const contributionRows = [
    {
      color: colors.accentAlt,
      hp:
        goals.steps.current > goals.steps.goal
          ? 1.5
          : goals.steps.current === goals.steps.goal
            ? 1
            : 0,
      label: "Шаги",
    },
    {
      color: colors.accent10,
      hp:
        goals.protein.current > goals.protein.goal
          ? 1.5
          : goals.protein.current === goals.protein.goal
            ? 1
            : 0,
      label: "Белок",
    },
    {
      color: colors.accent12,
      hp:
        goals.motivation.current > goals.motivation.goal
          ? 1.5
          : goals.motivation.current === goals.motivation.goal
            ? 1
            : 0,
      label: "События",
    },
  ];
  return (
    <Screen
      contentContainerStyle={styles.content}
      scrollable
      testID="dashboard-screen"
    >
      <View style={styles.header}>
        <Text accessibilityRole="header" allowFontScaling style={styles.title}>
          Добрый день!
        </Text>
        <Text allowFontScaling style={styles.phaseMessage}>
          {getPhaseMessage(phase)}
        </Text>
      </View>

      <Card
        accessible
        accessibilityLabel="Цели на сегодня и накопленные Hit Points"
        style={styles.goalsCard}
      >
        <Text allowFontScaling style={styles.cardTitle}>
          Цели на сегодня
        </Text>
        <GoalRings
          goals={[
            {
              color: colors.accentAlt,
              label: "Шаги",
              unit: "шагов",
              ...goals.steps,
            },
            {
              color: colors.accent10,
              label: "Белок",
              unit: "г",
              ...goals.protein,
            },
            {
              color: colors.accent12,
              label: "События",
              unit: "события",
              ...goals.motivation,
            },
          ]}
          totalHitPoints={totalHitPoints}
        />
        <SyncStatus
          detail="изменения будут отправлены при появлении сети"
          state={syncState}
          style={styles.sync}
        />
      </Card>

      <Pressable
        accessibilityHint="Открывает график ежедневных Hit Points"
        accessibilityLabel={`За сегодня ${formatRuHitPoints(dailyHitPoints)} из 4,5 Hit Points`}
        accessibilityRole="button"
        disabled={!onOpenHealthGraph}
        onPress={onOpenHealthGraph}
        style={({ pressed }) => [
          styles.pressableCard,
          pressed && onOpenHealthGraph ? styles.pressed : undefined,
        ]}
      >
        <Card style={styles.hpCard}>
          <View style={styles.hpHeading}>
            <View>
              <Text allowFontScaling style={styles.cardTitle}>
                Hit Points за сегодня
              </Text>
              <Text allowFontScaling style={styles.hpValue}>
                {formatRuHitPoints(dailyHitPoints)}{" "}
                <Text style={styles.hpMaximum}>/ 4,5 HP</Text>
              </Text>
            </View>
            <Text
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={styles.arrow}
            >
              ›
            </Text>
          </View>
          <View style={styles.contributions}>
            {contributionRows.map((row) => (
              <View key={row.label} style={styles.contribution}>
                <View
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                  style={[
                    styles.contributionDot,
                    { backgroundColor: row.color },
                  ]}
                />
                <Text allowFontScaling style={styles.contributionLabel}>
                  {row.label}
                </Text>
                <Text allowFontScaling style={styles.contributionValue}>
                  {formatRuHitPoints(row.hp)} HP
                </Text>
              </View>
            ))}
          </View>
          {onOpenHealthGraph ? (
            <Text allowFontScaling style={styles.openHint}>
              Посмотреть график здоровья
            </Text>
          ) : null}
        </Card>
      </Pressable>

      <View accessibilityLabel="Быстрые переходы" style={styles.quickActions}>
        <Pressable
          accessibilityHint="Открывает раздел трекеров"
          accessibilityLabel="Открыть трекеры"
          accessibilityRole="button"
          disabled={!onOpenTrackers}
          onPress={onOpenTrackers}
          style={({ pressed }) => [
            styles.pressableCard,
            styles.quickAction,
            pressed && onOpenTrackers ? styles.pressed : undefined,
          ]}
        >
          <Card style={styles.quickActionCard}>
            <Text allowFontScaling style={styles.quickActionTitle}>
              Трекеры
            </Text>
            <Text allowFontScaling style={styles.quickActionCopy}>
              Шаги, белок и мотивирующие события
            </Text>
          </Card>
        </Pressable>
        <Pressable
          accessibilityHint="Открывает раздел привычек"
          accessibilityLabel="Открыть привычки"
          accessibilityRole="button"
          disabled={!onOpenHabits}
          onPress={onOpenHabits}
          style={({ pressed }) => [
            styles.pressableCard,
            styles.quickAction,
            pressed && onOpenHabits ? styles.pressed : undefined,
          ]}
        >
          <Card style={styles.quickActionCard}>
            <Text allowFontScaling style={styles.quickActionTitle}>
              Привычки
            </Text>
            <Text allowFontScaling style={styles.quickActionCopy}>
              Поддержка отказа от курения и алкоголя
            </Text>
          </Card>
        </Pressable>
      </View>

      <StressThermometer
        data={stressData}
        onPressDetails={onOpenRecoveryDetails}
      />

      <Card style={styles.quoteCard}>
        <Text allowFontScaling style={styles.quote}>
          «Маленькие шаги каждый день складываются в большую заботу о себе»
        </Text>
        <Text allowFontScaling style={styles.quoteDate}>
          {formatRuDate(new Date(2026, 7, 30))}
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  arrow: {
    color: colors.accent3,
    fontSize: 32,
    lineHeight: 38,
  },
  cardTitle: {
    ...typography.h2,
    color: colors.accent,
  },
  content: {
    gap: spacing.s16,
    paddingTop: spacing.s24,
  },
  contribution: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.s8,
    minHeight: 24,
  },
  contributionDot: {
    borderRadius: 6,
    height: 12,
    width: 12,
  },
  contributionLabel: {
    ...typography.bodySmall,
    color: colors.accent6,
    flex: 1,
  },
  contributionValue: {
    ...typography.bodySemibold,
    color: colors.accent,
  },
  contributions: {
    gap: spacing.s6,
    marginTop: spacing.s12,
  },
  goalsCard: {
    paddingTop: spacing.s20,
  },
  header: {
    gap: spacing.s4,
  },
  hpCard: {
    backgroundColor: colors.surface,
  },
  hpHeading: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  hpMaximum: {
    ...typography.bodySmall,
    color: colors.textTertiary,
  },
  hpValue: {
    ...typography.display,
    color: colors.accent3,
    marginTop: spacing.s4,
  },
  openHint: {
    ...typography.bodySemibold,
    color: colors.accent3,
    marginTop: spacing.s12,
  },
  phaseMessage: {
    ...typography.body,
    color: colors.textTertiary,
  },
  pressableCard: {
    borderRadius: 16,
  },
  pressed: {
    opacity: 0.86,
  },
  quote: {
    ...typography.bodyLargeBold,
    color: colors.accent,
  },
  quoteCard: {
    backgroundColor: colors.surface3,
  },
  quoteDate: {
    ...typography.caption,
    color: colors.textTertiary,
    marginTop: spacing.s8,
  },
  quickActionCard: {
    backgroundColor: colors.surface,
  },
  quickActionCopy: {
    ...typography.caption,
    color: colors.textTertiary,
    marginTop: spacing.s4,
  },
  quickActions: {
    flexDirection: "row",
    gap: spacing.s12,
  },
  quickAction: {
    flex: 1,
  },
  quickActionTitle: {
    ...typography.bodySemibold,
    color: colors.accent3,
  },
  sync: {
    marginTop: spacing.s16,
  },
  title: {
    ...typography.h1,
    color: colors.accent,
  },
});
