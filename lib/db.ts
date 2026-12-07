import fs from 'fs';
import path from 'path';
import { calc } from './calc';
import { HOLIDAYS, addDays, dow, leaveDays, monthDays } from './time';
export type Role = 'co' | 'adm' | 'dir';
export type User = { id: string; name: string; role: Role; pf?: string; on: boolean };
export type Hours = { n: number; ot: number; nt: number; su: number; ph: number };
export type LeaveType = 'annual' | 'sick' | 'family' | 'unpaid';
export type Worker = { id: number; name: string; site: string; pf: string; rate: number; bank: string; h: Hours; ded: number; on?: boolean; bonus?: number; idno?: string; lv?: { annual: number; sick: number; family: number } };
export type Shift = 'D' | 'N' | 'O' | 'L';
export type Leave = { id: number; wid: number; type: LeaveType; from: string; to: string; days: number; st: 'pending' | 'approved' | 'rejected' | 'cancelled'; note: string; by: string; pf: string; t: string; dec?: string; dnote?: string };
export type Note = { id: number; t: string; to: { role?: Role; pf?: string; uid?: string }; msg: string; href: string; read: string[] };
export type Site = { budget: number; billing: number; lat?: number; lng?: number };
export type Change = { f: string; from: string; to: string };
export type AuditRow = { t: string; ts?: string; who: string; x: string; ch?: Change[] };
export type Snap = { p: string; head: number; gross: number; net: number; cost: number; ot: number; hrs: number; sites: Record<string, { gross: number; ot: number; head: number }>; demo?: boolean };
export type Settings = {
  period: string; deadlines: { hours: string; approve: string; pay: string };
  shifts: { D: { s: number; e: number }; N: { s: number; e: number } }; night: { from: number; to: number };
  weeklyCap: number; leaveHrs: number;
  accrual: { annual: number; sick: number; family: number }; accrued: string; oncost: { uif: number; sdl: number };
  holidays: { date: string; name: string }[];
};
export type DB = {
  users: User[]; workers: Worker[];
  hs: Record<string, 'open' | 'submitted' | 'approved'>;
  run: { status: 'draft' | 'approved' | 'locked'; pay: '' | 'generated' | 'uploaded' | 'authorised'; auth: string[]; file: string };
  audit: AuditRow[];
  settings: Settings; sites: Record<string, Site>; roster: Record<string, Shift>; leave: Leave[]; notes: Note[]; history: Snap[];
};
const rows: [string, string, number, string, number[], number][] = [
  ['Thabo Mokoena', 'Sandton Mall', 38, 'FNB 6201 1182', [176, 12, 40, 8, 0], 120],
  ['Nomsa Dlamini', 'Rosebank Office Park', 38, 'Capitec 1530 7741', [168, 20, 56, 12, 8], 250],
  ['Sipho Khumalo', 'Midrand Warehouse', 38, '', [184, 8, 80, 16, 0], 0],
  ['Lerato Molefe', 'Sandton Mall', 38, 'Standard Bank 0714 5530', [160, 44, 32, 8, 8], 0],
  ['Pieter van Wyk', 'Rosebank Office Park', 52, 'ABSA 4091 2267', [176, 6, 24, 4, 0], 0],
  ['Zanele Nkosi', 'Head office', 46, 'Nedbank 1189 0045', [176, 0, 64, 8, 0], 400],
  ['Johan Botha', 'Midrand Warehouse', 38, 'FNB 6204 8890', [172, 10, 48, 8, 8], 120],
  ['Naledi Sithole', 'Head office', 60, 'Capitec 1530 9923', [160, 0, 0, 0, 0], 0],
];
const seed = (): DB => ({
  users: [
    { id: 'lindiwe', name: 'Lindiwe Zulu', role: 'co', pf: 'Sandton', on: true },
    { id: 'mark', name: 'Mark Pillay', role: 'co', pf: 'Midrand', on: true },
    { id: 'rachel', name: 'Rachel Naidoo', role: 'adm', on: true },
    { id: 'dube', name: 'Mr Dube', role: 'dir', on: true },
    { id: 'khan', name: 'Ms Khan', role: 'dir', on: true },
  ],
  workers: rows.map((r, i) => ({
    id: i + 1, name: r[0], site: r[1], rate: r[2], bank: r[3], ded: r[5],
    pf: r[1] === 'Head office' ? 'Head office' : r[1].startsWith('Midrand') ? 'Midrand' : 'Sandton',
    h: { n: r[4][0], ot: r[4][1], nt: r[4][2], su: r[4][3], ph: r[4][4] },
  })),
  hs: { Sandton: 'open', Midrand: 'open', 'Head office': 'approved' },
  run: { status: 'draft', pay: '', auth: [], file: '' },
  audit: [],
} as unknown as DB);

// ---- Defaults and demo data for the leave, budget and history features ----
const mix = (a: number, b: number) => ((a * 9301 + b * 49297 + 233280) % 233280) / 233280;
const defaultSettings = (): Settings => ({
  period: '2026-11', deadlines: { hours: '2026-11-25', approve: '2026-11-26', pay: '2026-11-27' },
  shifts: { D: { s: 6, e: 18 }, N: { s: 18, e: 6 } }, night: { from: 18, to: 6 },
  weeklyCap: 45, leaveHrs: 8,
  accrual: { annual: 1.25, sick: 0.83, family: 0.25 }, accrued: '', oncost: { uif: 0.01, sdl: 0.01 },
  holidays: HOLIDAYS.map((h) => ({ ...h })),
});
// Example coordinates only: set the real ones in Settings.
const GEO: Record<string, [number, number]> = { 'Sandton Mall': [-26.1076, 28.0567], 'Rosebank Office Park': [-26.145, 28.044], 'Midrand Warehouse': [-25.999, 28.127], 'Head office': [-26.2041, 28.0473] };
const gross = (w: Worker) => calc(w).g;
function seedSites(ws: Worker[]): Record<string, Site> {
  const out: Record<string, Site> = {};
  Array.from(new Set(ws.map((w) => w.site))).forEach((site, i) => {
    const cost = ws.filter((w) => w.site === site).reduce((a, w) => a + gross(w) * 1.02, 0), g = GEO[site];
    out[site] = { budget: Math.round((cost * [1.06, 0.97, 1.1, 1.02][i % 4]) / 1000) * 1000, billing: Math.round((cost * 1.32) / 1000) * 1000, lat: g?.[0], lng: g?.[1] };
  });
  return out;
}
function seedLeave(ws: Worker[]): Leave[] {
  const pfOf = (id: number) => ws.find((w) => w.id === id)!.pf, S = defaultSettings();
  const L = (id: number, wid: number, type: LeaveType, from: string, to: string, st: Leave['st'], who: string): Leave => ({ id, wid, type, from, to, days: leaveDays(from, to, S), st, note: '', by: who, pf: pfOf(wid), t: '2026/11/03', dec: st === 'pending' ? undefined : 'Rachel Naidoo' });
  return [L(1, 7, 'sick', '2026-11-10', '2026-11-11', 'approved', 'Mark Pillay'), L(2, 8, 'annual', '2026-11-23', '2026-11-24', 'approved', 'Rachel Naidoo'), L(3, 2, 'annual', '2026-12-14', '2026-12-18', 'pending', 'Lindiwe Zulu')];
}
function seedRoster(ws: Worker[], leave: Leave[]): Record<string, Shift> {
  const r: Record<string, Shift> = {};
  ws.forEach((w, i) => monthDays('2026-11').forEach((day, k) => {
    const s: Shift = w.site === 'Head office' ? (dow(day) >= 1 && dow(day) <= 5 ? 'D' : 'O') : (['D', 'D', 'N', 'N', 'O', 'O'] as Shift[])[(k + i) % 6];
    if (s !== 'O') r[`${day}|${w.id}`] = s;
  }));
  leave.filter((l) => l.st === 'approved').forEach((l) => { for (let d = l.from; d <= l.to; d = addDays(d, 1)) if (r[`${d}|${l.wid}`]) r[`${d}|${l.wid}`] = 'L'; });
  return r;
}
function seedHistory(ws: Worker[]): Snap[] {
  const act = ws.filter((w) => w.on !== false), gf = [0.86, 0.9, 0.93, 0.97, 0.95], of = [0.7, 0.85, 1.1, 0.9, 1.2];
  return ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10'].map((p, k) => {
    const sites: Snap['sites'] = {};
    act.forEach((w) => { const x = (sites[w.site] ||= { gross: 0, ot: 0, head: 0 }); x.gross += gross(w) * gf[k]; x.ot += w.h.ot * of[k]; x.head++; });
    if (k < 3) { const s = Object.values(sites).find((x) => x.head > 1); if (s) s.head--; }
    const v = Object.values(sites), g = v.reduce((a, x) => a + x.gross, 0);
    v.forEach((x) => { x.gross = Math.round(x.gross); x.ot = Math.round(x.ot); });
    return { p, head: v.reduce((a, x) => a + x.head, 0), gross: Math.round(g), net: Math.round(g * 0.9), cost: Math.round(g * 1.02), ot: v.reduce((a, x) => a + x.ot, 0), hrs: Math.round(act.reduce((a, w) => a + w.h.n + w.h.ot + w.h.nt + w.h.su + w.h.ph, 0) * (0.95 + mix(k, 3) * 0.1)), sites, demo: true };
  });
}
// Fills in anything missing so data.json files made by older versions keep working.
function fill(d: DB): boolean {
  let changed = false;
  const need = <K extends keyof DB>(k: K, v: () => DB[K]) => { if (d[k] === undefined) { d[k] = v(); changed = true; } };
  need('settings', defaultSettings); need('sites', () => seedSites(d.workers));
  need('leave', () => seedLeave(d.workers));
  need('roster', () => seedRoster(d.workers, d.leave));
  need('notes', () => [{ id: 1, t: new Date().toISOString(), to: { role: 'adm' }, msg: 'Lindiwe Zulu asked for annual leave for Nomsa Dlamini (5 days).', href: '/leave', read: [] }]);
  need('history', () => seedHistory(d.workers));
  d.workers.forEach((w) => {
    if (!w.lv) {
      const t = (type: LeaveType) => d.leave.filter((l) => l.wid === w.id && l.type === type && l.st === 'approved').reduce((a, l) => a + l.days, 0);
      w.lv = { annual: 15 - t('annual'), sick: 20 - t('sick'), family: 3 - t('family') }; changed = true;
    }
  });
  return changed;
}
// Storage: Supabase (table app_state) when SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set, otherwise a local file
// (in /tmp on serverless hosts, where the project folder is read-only and data is NOT kept between restarts).
const SB = process.env.SUPABASE_URL?.replace(/\/$/, ''), KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const F = process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME ? '/tmp/data.json' : path.join(process.cwd(), 'data.json');
const H = { apikey: KEY || '', Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };
let mem: DB | null = null;
async function read(): Promise<DB | null> {
  if (SB && KEY) {
    const r = await fetch(`${SB}/rest/v1/app_state?id=eq.1&select=data`, { headers: H, cache: 'no-store' });
    if (!r.ok) throw new Error('Supabase read failed: ' + r.status + ' ' + (await r.text()));
    const rows = await r.json();
    return rows[0]?.data ?? null;
  }
  try { return JSON.parse(fs.readFileSync(F, 'utf8')); } catch { return mem; }
}
export async function save(d: DB) {
  if (SB && KEY) {
    const r = await fetch(`${SB}/rest/v1/app_state?on_conflict=id`, { method: 'POST', headers: { ...H, Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ id: 1, data: d }), cache: 'no-store' });
    if (!r.ok) throw new Error('Supabase save failed: ' + r.status + ' ' + (await r.text()));
    return;
  }
  mem = d;
  try { fs.writeFileSync(F, JSON.stringify(d, null, 1)); } catch {}
}
export async function load(): Promise<DB> {
  let d = await read();
  if (!d) { d = seed(); fill(d); await save(d); return d; }
  if (fill(d)) await save(d);
  return d;
}
