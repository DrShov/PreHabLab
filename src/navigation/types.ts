import type { NavigatorScreenParams } from '@react-navigation/native';
import type { SixMinuteWalkSafetyInput } from '@/domain/assessment/fitnessAssessment';

export type MainTabParamList = {
  'ai-assistant': undefined;
  habits: undefined;
  'main-dashboard': undefined;
  'steps-tracker': undefined;
};

export type RootStackParamList = {
  about: undefined;
  'alcohol-tracker': undefined;
  'devices-sessions': undefined;
  'email-verification': undefined;
  'fitness-assessment': undefined;
  'health-graph': undefined;
  'main-tabs': NavigatorScreenParams<MainTabParamList>;
  'motivation-events': undefined;
  notifications: undefined;
  onboarding: undefined;
  'password-recovery': undefined;
  'permissions-education': undefined;
  'privacy-data': undefined;
  'profile-questionnaire': undefined;
  'profile-settings': undefined;
  'protein-entry': undefined;
  'protein-photo': undefined;
  'protein-tracker': undefined;
  'recovery-details': undefined;
  'setup-operation': undefined;
  'sign-in': undefined;
  'sign-up': undefined;
  'six-minute-walk-safety': undefined;
  'six-minute-walk-result': {
    safety: SixMinuteWalkSafetyInput;
  };
  'smoking-tracker': undefined;
  splash: undefined;
  'steps-tracker': undefined;
  subscription: undefined;
  wearables: undefined;
};

export type PlaceholderRouteName = 'notifications' | 'permissions-education';
