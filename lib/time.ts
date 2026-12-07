import type { Settings } from './db';

// All times are South African local time, stored as plain strings: dates 'YYYY-MM-DD', date-times 'YYYY-MM-DDTHH:mm'.
export const pad = (n: number) => String(n).padStart(2, '0');
const ms = (s: string) => Date.parse(s.length === 10 ? s + 'T00:00:00Z' : s + ':00Z');
const iso = (t: number) => new Date(t).toISOString().slice(0, 16);
export const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(ms(s));
export const isTime = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
export const isMonth = (s: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(s);

export function nowSA(): string {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Johannesburg', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
  const g = (t: string) => p.find((x) => x.type === t)!.value;
  return `${g('year')}-${g('month')}-${g('day')}T${g('hour')}:${g('minute')}`;
}
export const today = () => nowSA().slice(0, 10);
export const addDays = (d: string, n: number) => iso(ms(d) + n * 864e5).slice(0, 10);
export const dow = (d: string) => new Date(ms(d)).getUTCDay(); // 0 = Sunday
export const monday = (d: string) => addDays(d, -((dow(d) + 6) % 7));
export const daysBetween = (a: string, b: string) => Math.round((ms(b) - ms(a)) / 864e5);
export const hoursBetween = (a: string, b: string) => (ms(b) - ms(a)) / 36e5;
export const monthDays = (m: string) => { const [y, mo] = m.split('-').map(Number); return Array.from({ length: new Date(Date.UTC(y, mo, 0)).getUTCDate() }, (_, i) => `${m}-${pad(i + 1)}`); };
export const monthLabel = (m: string) => new Date(ms(m + '-01')).toLocaleString('en-ZA', { month: 'long', year: 'numeric', timeZone: 'UTC' });
export const shortMonth = (m: string) => new Date(ms(m + '-01')).toLocaleString('en-ZA', { month: 'short', timeZone: 'UTC' });
export const longDate = (d: string) => new Date(ms(d)).toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const dayLabel = (d: string) => new Date(ms(d)).toLocaleDateString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
export const prevMonth = (m: string) => { const [y, mo] = m.split('-').map(Number); return mo === 1 ? `${y - 1}-12` : `${y}-${pad(mo - 1)}`; };
export const nextMonth = (m: string) => { const [y, mo] = m.split('-').map(Number); return mo === 12 ? `${y + 1}-01` : `${y}-${pad(mo + 1)}`; };
export const hm = (t: string) => t.slice(11, 16);
export const r2 = (n: number) => Math.round(n * 100) / 100;
export const hh = (n: number) => String(pad(n)) + ':00';

// South African public holidays. Check against the official government gazette each year.
export const HOLIDAYS: { date: string; name: string }[] = [
  ['2026-01-01', "New Year's Day"], ['2026-03-21', 'Human Rights Day'], ['2026-04-03', 'Good Friday'], ['2026-04-06', 'Family Day'], ['2026-04-27', 'Freedom Day'],
  ['2026-05-01', "Workers' Day"], ['2026-06-16', 'Youth Day'], ['2026-08-09', "National Women's Day"], ['2026-08-10', "Women's Day (observed)"], ['2026-09-24', 'Heritage Day'],
  ['2026-12-16', 'Day of Reconciliation'], ['2026-12-25', 'Christmas Day'], ['2026-12-26', 'Day of Goodwill'],
  ['2027-01-01', "New Year's Day"], ['2027-03-21', 'Human Rights Day'], ['2027-03-22', 'Human Rights Day (observed)'], ['2027-03-26', 'Good Friday'], ['2027-03-29', 'Family Day'],
  ['2027-04-27', 'Freedom Day'], ['2027-05-01', "Workers' Day"], ['2027-06-16', 'Youth Day'], ['2027-08-09', "National Women's Day"], ['2027-09-24', 'Heritage Day'],
  ['2027-12-16', 'Day of Reconciliation'], ['2027-12-25', 'Christmas Day'], ['2027-12-26', 'Day of Goodwill'], ['2027-12-27', 'Day of Goodwill (observed)'],
].map(([date, name]) => ({ date, name }));

export const SHIFT_NAME = { D: 'Day', N: 'Night', O: 'Off', L: 'Leave' } as const;

// Working days in a leave request: every day except Sundays and public holidays.
export function leaveDays(from: string, to: string, S: Settings): number {
  const ph = new Set(S.holidays.map((h) => h.date));
  let n = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) if (dow(d) !== 0 && !ph.has(d)) n++;
  return n;
}

