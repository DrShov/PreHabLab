import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Pressable, StyleSheet, Text } from "react-native";

import { AiAssistantScreen } from "@/features/assistant";
import { DashboardScreen } from "@/features/dashboard";
import { HabitTrackerScreen } from "@/features/habits";
import { TrackerHubScreen, type TrackerDestination } from "@/features/trackers";
import { colors, fonts, spacing, typography } from "@/theme";

import type { MainTabParamList, RootStackParamList } from "./types";

const Tab = createBottomTabNavigator<MainTabParamList>();

function useRootNavigation() {
  return useNavigation<BottomTabNavigationProp<MainTabParamList>>().getParent<
    NativeStackNavigationProp<RootStackParamList>
  >();
}

function DashboardTabScreen() {
  const tabNavigation =
    useNavigation<BottomTabNavigationProp<MainTabParamList>>();
  const rootNavigation =
    tabNavigation.getParent<NativeStackNavigationProp<RootStackParamList>>();

  return (
    <DashboardScreen
      onOpenHabits={() => tabNavigation.navigate("habits")}
      onOpenHealthGraph={() => rootNavigation?.navigate("health-graph")}
      onOpenRecoveryDetails={() => rootNavigation?.navigate("recovery-details")}
      onOpenTrackers={() => tabNavigation.navigate("steps-tracker")}
    />
  );
}

function TrackersTabScreen() {
  const rootNavigation = useRootNavigation();

  const openTracker = (destination: TrackerDestination) => {
    switch (destination) {
      case "STEPS":
        rootNavigation?.navigate("steps-tracker");
        return;
      case "PROTEIN_MANUAL":
        rootNavigation?.navigate("protein-entry");
        return;
      case "PROTEIN_PHOTO":
        rootNavigation?.navigate("protein-photo");
        return;
      case "MOTIVATION":
        rootNavigation?.navigate("motivation-events");
    }
  };

  return <TrackerHubScreen onOpenTracker={openTracker} />;
}

function HabitsTabScreen() {
  return <HabitTrackerScreen habitType="SMOKING" />;
}

function AiAssistantTabScreen() {
  const rootNavigation = useRootNavigation();

  return (
    <AiAssistantScreen
      emailVerified={false}
      isOnline
      onOpenSubscription={() => rootNavigation?.navigate("subscription")}
      onRequestEmailVerification={() =>
        rootNavigation?.navigate("email-verification")
      }
      premiumAccess={false}
    />
  );
}

export function MainTabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: styles.header,
        headerTitleStyle: styles.headerTitle,
        sceneStyle: styles.scene,
        tabBarActiveTintColor: colors.accentAlt,
        tabBarInactiveTintColor: colors.textTertiary,
        tabBarLabelStyle: styles.tabLabel,
        tabBarStyle: styles.tabBar,
      }}
    >
      <Tab.Screen
        component={DashboardTabScreen}
        name="main-dashboard"
        options={({ navigation }) => ({
          headerRight: () => (
            <Pressable
              accessibilityLabel="Открыть профиль"
              accessibilityRole="button"
              hitSlop={spacing.s8}
              onPress={() =>
                navigation
                  .getParent<NativeStackNavigationProp<RootStackParamList>>()
                  ?.navigate("profile-settings")
              }
              style={styles.profileButton}
            >
              <Text allowFontScaling={false} style={styles.profileButtonText}>
                Профиль
              </Text>
            </Pressable>
          ),
          tabBarLabel: "Главная",
          title: "Главная",
        })}
      />
      <Tab.Screen
        component={TrackersTabScreen}
        name="steps-tracker"
        options={{ tabBarLabel: "Трекеры", title: "Трекеры" }}
      />
      <Tab.Screen
        component={HabitsTabScreen}
        name="habits"
        options={{ tabBarLabel: "Привычки", title: "Привычки" }}
      />
      <Tab.Screen
        component={AiAssistantTabScreen}
        name="ai-assistant"
        options={{ tabBarLabel: "ИИ-помощник", title: "ИИ-помощник" }}
      />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.canvasStart,
  },
  headerTitle: {
    ...typography.h2,
    color: colors.accent,
  },
  profileButton: {
    justifyContent: "center",
    marginRight: spacing.s16,
    minHeight: 44,
  },
  profileButtonText: {
    color: colors.accentAlt,
    fontFamily: fonts.manropeSemibold,
    fontSize: 14,
    fontWeight: "600",
  },
  scene: {
    backgroundColor: colors.canvasStart,
  },
  tabBar: {
    backgroundColor: colors.tabBar,
    borderTopColor: colors.tabBar,
    minHeight: 72,
    paddingBottom: spacing.s8,
    paddingTop: spacing.s8,
  },
  tabLabel: {
    fontFamily: fonts.manropeSemibold,
    fontSize: 11,
    fontWeight: "600",
  },
});
