import { createNativeStackNavigator } from "@react-navigation/native-stack";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";

import {
  DasiAssessmentScreen,
  SixMinuteWalkResultScreen,
  SixMinuteWalkSafetyScreen,
} from "@/features/assessments";
import {
  EmailVerificationScreen,
  PasswordRecoveryScreen,
  SignInScreen,
  SignUpScreen,
} from "@/features/auth";
import {
  DevicesSessionsScreen,
  PrivacyDataScreen,
  ProfileQuestionnaireScreen,
  ProfileSettingsScreen,
  SetupOperationScreen,
  type ProfileDestination,
} from "@/features/profile";
import { SubscriptionScreen } from "@/features/subscription";
import {
  HealthGraphScreen,
  MotivationEventsScreen,
  ProteinManualEntryScreen,
  ProteinPhotoReviewScreen,
  StepsTrackerScreen,
} from "@/features/trackers";
import {
  RecoveryDetailsScreen,
  WearablesPermissionScreen,
} from "@/features/wearables";
import { AlcoholTrackerScreen, SmokingTrackerScreen } from "@/features/habits";
import { MainTabNavigator } from "@/navigation/MainTabNavigator";
import { AboutScreen, OnboardingScreen } from "@/screens";
import { PlaceholderScreen } from "@/screens/PlaceholderScreen";
import { StartupScreen } from "@/screens/StartupScreen";
import { colors, typography } from "@/theme";

import type { PlaceholderRouteName, RootStackParamList } from "./types";

const Stack = createNativeStackNavigator<RootStackParamList>();

type RootNavigation = NativeStackNavigationProp<RootStackParamList>;

interface PlaceholderRouteDefinition {
  name: PlaceholderRouteName;
  purpose: string;
  showBrandLogo?: boolean;
  title: string;
}

const placeholderRoutes: readonly PlaceholderRouteDefinition[] = [
  {
    name: "permissions-education",
    purpose:
      "Разрешения для уведомлений и данных здоровья пока не запрашиваются: приложение продолжает работать с локальными данными без доступа к системным сервисам.",
    title: "Разрешения",
  },
  {
    name: "notifications",
    purpose:
      "Журнал и системный запрос уведомлений пока не подключены. Будущая интеграция будет использовать только локальные уведомления и не ограничит остальные функции при отказе.",
    title: "Уведомления",
  },
];

function openMainDashboard(navigation: RootNavigation) {
  navigation.reset({
    index: 0,
    routes: [{ name: "main-tabs", params: { screen: "main-dashboard" } }],
  });
}

function openProfileDestination(
  navigation: RootNavigation,
  destination: ProfileDestination,
) {
  switch (destination) {
    case "ABOUT":
      navigation.navigate("about");
      return;
    case "DASI":
      navigation.navigate("fitness-assessment");
      return;
    case "DEVICES":
      navigation.navigate("devices-sessions");
      return;
    case "NOTIFICATIONS":
      navigation.navigate("notifications");
      return;
    case "PRIVACY":
      navigation.navigate("privacy-data");
      return;
    case "SIX_MINUTE_WALK":
      navigation.navigate("six-minute-walk-safety");
      return;
    case "SUBSCRIPTION":
      navigation.navigate("subscription");
      return;
    case "WEARABLES":
      navigation.navigate("wearables");
  }
}

interface RootNavigatorProps {
  fontsAreLoading: boolean;
}

export function RootNavigator({ fontsAreLoading }: RootNavigatorProps) {
  return (
    <Stack.Navigator
      initialRouteName="splash"
      screenOptions={{
        contentStyle: { backgroundColor: colors.canvasStart },
        headerBackTitle: "Назад",
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.canvasStart },
        headerTitleStyle: { ...typography.h2, color: colors.accent },
      }}
    >
      <Stack.Screen name="splash" options={{ headerShown: false }}>
        {() => <StartupScreen fontsAreLoading={fontsAreLoading} />}
      </Stack.Screen>
      <Stack.Screen
        component={OnboardingScreen}
        name="onboarding"
        options={{ headerShown: false }}
      />
      <Stack.Screen
        component={MainTabNavigator}
        name="main-tabs"
        options={{ headerShown: false }}
      />
      <Stack.Screen name="sign-in" options={{ headerShown: false }}>
        {({ navigation }) => (
          <SignInScreen
            onForgotPassword={() => navigation.navigate("password-recovery")}
            onSignIn={() => openMainDashboard(navigation)}
            onSignUp={() => navigation.navigate("sign-up")}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="sign-up" options={{ headerShown: false }}>
        {({ navigation }) => (
          <SignUpScreen
            onOpenPrivacyPolicy={() => navigation.navigate("privacy-data")}
            onSignIn={() => navigation.navigate("sign-in")}
            onSignUp={() => navigation.navigate("profile-questionnaire")}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="password-recovery" options={{ headerShown: false }}>
        {({ navigation }) => (
          <PasswordRecoveryScreen
            onBackToSignIn={() => navigation.navigate("sign-in")}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="email-verification" options={{ headerShown: false }}>
        {({ navigation }) => (
          <EmailVerificationScreen
            onContinue={() => openMainDashboard(navigation)}
            onSignOut={() =>
              navigation.reset({ index: 0, routes: [{ name: "sign-in" }] })
            }
          />
        )}
      </Stack.Screen>
      <Stack.Screen
        name="profile-questionnaire"
        options={{ title: "Анкета профиля" }}
      >
        {({ navigation }) => (
          <ProfileQuestionnaireScreen
            onComplete={() => navigation.navigate("setup-operation")}
            onSkip={() => navigation.navigate("setup-operation")}
          />
        )}
      </Stack.Screen>
      <Stack.Screen
        name="setup-operation"
        options={{ title: "Настройка целей" }}
      >
        {({ navigation }) => (
          <SetupOperationScreen
            onComplete={() => navigation.navigate("fitness-assessment")}
          />
        )}
      </Stack.Screen>
      <Stack.Screen
        name="fitness-assessment"
        options={{ title: "Оценка подготовки" }}
      >
        {({ navigation }) => (
          <DasiAssessmentScreen
            onComplete={() => navigation.navigate("permissions-education")}
            onSkip={() => navigation.navigate("six-minute-walk-safety")}
          />
        )}
      </Stack.Screen>
      <Stack.Screen
        name="six-minute-walk-safety"
        options={{ title: "Самопроверка перед 6MW" }}
      >
        {({ navigation }) => (
          <SixMinuteWalkSafetyScreen
            onSkip={() => navigation.navigate("permissions-education")}
            onStart={(safety) =>
              navigation.navigate("six-minute-walk-result", { safety })
            }
          />
        )}
      </Stack.Screen>
      <Stack.Screen
        name="six-minute-walk-result"
        options={{ title: "Результат 6MW" }}
      >
        {({ navigation, route }) => (
          <SixMinuteWalkResultScreen
            onComplete={() => navigation.navigate("permissions-education")}
            onReturnToSafety={() =>
              navigation.replace("six-minute-walk-safety")
            }
            safety={route.params.safety}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="protein-tracker" options={{ title: "Белок" }}>
        {({ navigation }) => (
          <ProteinManualEntryScreen
            onDiscard={() => navigation.goBack()}
            onSave={() => navigation.goBack()}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="protein-entry" options={{ title: "Добавить белок" }}>
        {({ navigation }) => (
          <ProteinManualEntryScreen
            onDiscard={() => navigation.goBack()}
            onSave={() => navigation.goBack()}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="protein-photo" options={{ title: "Белок по фото" }}>
        {({ navigation }) => (
          <ProteinPhotoReviewScreen
            onDiscard={() => navigation.goBack()}
            onSave={() => navigation.goBack()}
          />
        )}
      </Stack.Screen>
      <Stack.Screen
        component={StepsTrackerScreen}
        name="steps-tracker"
        options={{ title: "Шаги" }}
      />
      <Stack.Screen
        component={MotivationEventsScreen}
        name="motivation-events"
        options={{ title: "Мотивирующие события" }}
      />
      <Stack.Screen
        component={HealthGraphScreen}
        name="health-graph"
        options={{ title: "График здоровья" }}
      />
      <Stack.Screen
        component={RecoveryDetailsScreen}
        name="recovery-details"
        options={{ title: "Восстановление" }}
      />
      <Stack.Screen
        component={WearablesPermissionScreen}
        name="wearables"
        options={{ title: "Часы и здоровье" }}
      />
      <Stack.Screen
        component={SmokingTrackerScreen}
        name="smoking-tracker"
        options={{ title: "Курение" }}
      />
      <Stack.Screen
        component={AlcoholTrackerScreen}
        name="alcohol-tracker"
        options={{ title: "Алкоголь" }}
      />
      <Stack.Screen name="profile-settings" options={{ title: "Профиль" }}>
        {({ navigation }) => (
          <ProfileSettingsScreen
            onNavigate={(destination) =>
              openProfileDestination(navigation, destination)
            }
            onSignOut={() =>
              navigation.reset({ index: 0, routes: [{ name: "sign-in" }] })
            }
          />
        )}
      </Stack.Screen>
      <Stack.Screen
        component={PrivacyDataScreen}
        name="privacy-data"
        options={{ title: "Конфиденциальность и данные" }}
      />
      <Stack.Screen
        name="devices-sessions"
        options={{ title: "Устройства и сессии" }}
      >
        {({ navigation }) => (
          <DevicesSessionsScreen
            onReauthenticateCurrentDevice={() =>
              navigation.reset({ index: 0, routes: [{ name: "sign-in" }] })
            }
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="subscription" options={{ title: "Подписка" }}>
        {({ navigation }) => (
          <SubscriptionScreen
            emailVerified={false}
            onVerifyEmail={() => navigation.navigate("email-verification")}
          />
        )}
      </Stack.Screen>
      <Stack.Screen
        component={AboutScreen}
        name="about"
        options={{ title: "О приложении" }}
      />
      {placeholderRoutes.map((route) => (
        <Stack.Screen
          key={route.name}
          name={route.name}
          options={{ title: route.title }}
        >
          {() => <PlaceholderScreen {...route} />}
        </Stack.Screen>
      ))}
    </Stack.Navigator>
  );
}
