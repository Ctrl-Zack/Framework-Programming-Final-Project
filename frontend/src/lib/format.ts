/** 75 -> "1:15"; 3725 -> "1:02:05". */
export function formatDuration(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = String(sec % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** Album and mixtape lengths: 2520 -> "42 min"; 4500 -> "1 h 15 min"; 29 -> "29 s". */
export function formatLength(totalSec: number): string {
  if (totalSec < 60) return `${totalSec} s`; // short drafts would otherwise read "0 min"
  const min = Math.round(totalSec / 60);
  return min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`;
}

/** "2024-03-15" -> "15 Mar 2024" (release dates are calendar days, shown without a time zone shift). */
export function formatDate(day: string): string {
  const [y, m, d] = day.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1, d)).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** "2024-03-15" -> "2024": the hero shows the year alone (audit F9). */
export const formatYear = (day: string): string => day.slice(0, 4);

/** 1234 -> "1,234". */
export const formatCount = (n: number): string => n.toLocaleString('en-US');

/** 1 -> "1 follower", 2 -> "2 followers" (thousands separated). */
export const plural = (n: number, word: string): string =>
  `${formatCount(n)} ${word}${n === 1 ? '' : 's'}`;

/** An ISO timestamp as a local date and time: "17 Dec 2026, 14:05". */
export const formatDateTime = (iso: string): string =>
  new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

/** Bytes as megabytes with one decimal: 5242880 -> "5.0 MB". */
export const formatMegabytes = (bytes: number): string => `${(bytes / 1024 / 1024).toFixed(1)} MB`;
