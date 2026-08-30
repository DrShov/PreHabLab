export type AppPhase = 'PREHAB' | 'SURGERY_DAY' | 'LIFESTYLE';

function getDateKeyInTimeZone(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    day: '2-digit',
    month: '2-digit',
    timeZone,
    year: 'numeric',
  }).formatToParts(date);
  const values = Object.fromEntries(
    parts
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, part.value]),
  );

  return `${values.year}-${values.month}-${values.day}`;
}

/** The phase is derived on-device and is not a server-side profile field. */
export function getAppPhase(
  surgeryDate?: string,
  timeZone = 'Europe/Moscow',
  now = new Date(),
): AppPhase {
  if (!surgeryDate || !/^\d{4}-\d{2}-\d{2}$/.test(surgeryDate)) {
    return 'LIFESTYLE';
  }

  let today: string;
  try {
    today = getDateKeyInTimeZone(now, timeZone);
  } catch {
    today = getDateKeyInTimeZone(now, 'Europe/Moscow');
  }

  if (today < surgeryDate) {
    return 'PREHAB';
  }

  return today === surgeryDate ? 'SURGERY_DAY' : 'LIFESTYLE';
}
