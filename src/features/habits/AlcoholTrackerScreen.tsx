import { HabitTrackerScreen, type HabitEvent } from './HabitTrackerScreen';

export interface AlcoholTrackerScreenProps {
  initialEvents?: readonly HabitEvent[];
  initialStreakStartedAt?: Date;
  onEventRecorded?: (event: HabitEvent) => void;
  onStreakReset?: (startedAt: Date) => void;
}

export function AlcoholTrackerScreen(props: AlcoholTrackerScreenProps) {
  return <HabitTrackerScreen {...props} habitType="ALCOHOL" />;
}
