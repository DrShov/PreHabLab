export type BiologicalSex = 'FEMALE' | 'MALE' | 'NOT_SPECIFIED';

export interface EditableProfile {
  readonly age?: number;
  readonly email: string;
  readonly heightCm?: number;
  readonly name: string;
  readonly sex?: BiologicalSex;
  readonly surgeryDate?: string;
  readonly timeZone: string;
  readonly weightKg?: number;
}

export interface DailyGoals {
  readonly motivationEvents: number;
  readonly proteinGrams: number;
  readonly steps: number;
}

export interface ProfileUpdate {
  readonly profile: EditableProfile;
  readonly goals: DailyGoals;
}

export const sampleProfile: EditableProfile = {
  age: 42,
  email: 'maria@example.com',
  heightCm: 168,
  name: 'Мария',
  sex: 'FEMALE',
  surgeryDate: undefined,
  timeZone: 'Europe/Moscow',
  weightKg: 67,
};

export const sampleGoals: DailyGoals = {
  motivationEvents: 3,
  proteinGrams: 100,
  steps: 7500,
};

export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function getProfilePhaseLabel(surgeryDate: string | undefined): string {
  return surgeryDate ? 'Дата операции задана' : 'Режим здорового образа жизни без обратного отсчёта';
}
