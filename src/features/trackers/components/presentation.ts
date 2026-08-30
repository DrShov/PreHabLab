export type SyncState = 'LOCAL' | 'PENDING' | 'SYNCED' | 'ERROR';

export function formatRuDate(value: Date): string {
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(value);
}

export function formatRuDateTime(value: Date): string {
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(value);
}

export function formatRuNumber(value: number, maximumFractionDigits = 0): string {
  return new Intl.NumberFormat('ru-RU', { maximumFractionDigits }).format(value);
}

export function formatRuHitPoints(value: number): string {
  return new Intl.NumberFormat('ru-RU', {
    maximumFractionDigits: 1,
    minimumFractionDigits: Number.isInteger(value) ? 0 : 1,
  }).format(value);
}

export function dateToInputValue(value: Date): string {
  const day = String(value.getDate()).padStart(2, '0');
  const month = String(value.getMonth() + 1).padStart(2, '0');
  return `${day}.${month}.${value.getFullYear()}`;
}
