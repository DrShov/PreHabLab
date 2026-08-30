import { HabitTrackerScreen, type HabitEvent } from './HabitTrackerScreen';

export interface SmokingTrackerScreenProps {
  initialEvents?: readonly HabitEvent[];
  initialStreakStartedAt?: Date;
  onEventRecorded?: (event: HabitEvent) => void;
  onStreakReset?: (startedAt: Date) => void;
}

export function SmokingTrackerScreen(props: SmokingTrackerScreenProps) {
  return <HabitTrackerScreen {...props} habitType="SMOKING" />;
}
