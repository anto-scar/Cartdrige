const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatPlaytime(seconds) {
  if (!seconds) return 'Never played';
  if (seconds < 60) return 'Less than 1 minute';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
  const hours = (seconds / 3600).toFixed(1).replace(/\.0$/, '');
  return `${hours} ${hours === '1' ? 'hour' : 'hours'}`;
}

export function formatLastPlayed(timestamp, now = new Date()) {
  if (!timestamp) return 'Never';
  const date = new Date(timestamp);
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86400000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  const label = `${MONTHS[date.getMonth()]} ${date.getDate()}`;
  return date.getFullYear() === now.getFullYear() ? label : `${label}, ${date.getFullYear()}`;
}

export const compareText = (a, b) => a.localeCompare(b, 'en', { sensitivity: 'base', numeric: true });
