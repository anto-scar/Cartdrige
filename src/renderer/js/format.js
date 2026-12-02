const MONTHS = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];

export function formatPlaytime(seconds) {
  if (!seconds) return 'Mai giocato';
  if (seconds < 60) return 'Meno di 1 minuto';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} ${minutes === 1 ? 'minuto' : 'minuti'}`;
  const hours = (seconds / 3600).toFixed(1).replace('.', ',');
  return `${hours.replace(',0', '')} ore`;
}

export function formatLastPlayed(timestamp, now = new Date()) {
  if (!timestamp) return 'Mai';
  const date = new Date(timestamp);
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86400000);
  if (days <= 0) return 'Oggi';
  if (days === 1) return 'Ieri';
  if (days < 7) return `${days} giorni fa`;
  const label = `${date.getDate()} ${MONTHS[date.getMonth()]}`;
  return date.getFullYear() === now.getFullYear() ? label : `${label} ${date.getFullYear()}`;
}

export const compareText = (a, b) => a.localeCompare(b, 'it', { sensitivity: 'base', numeric: true });
