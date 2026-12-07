import type { DB, Note, Role, Snap, User, Worker } from './db';
import { calc, issues } from './calc';
import { daysBetween, dow, dayLabel, addDays, monday, r2, shortMonth, today, nowSA, isMonth, longDate } from './time';

export const active = (d: DB) => d.workers.filter((w) => w.on !== false);
export const totalHrs = (w: Worker) => r2(w.h.n + w.h.ot + w.h.nt + w.h.su + w.h.ph);
export const costOf = (d: DB, g: number) => g * (1 + d.settings.oncost.uif + d.settings.oncost.sdl);

// ---------- Cost, budget and trends ----------
export type SiteRow = { site: string; pf: string; head: number; gross: number; net: number; cost: number; ot: number; hrs: number; budget: number; billing: number };
export function siteStats(d: DB): SiteRow[] {
  const m: Record<string, SiteRow> = {};
  Object.keys(d.sites).forEach((s) => (m[s] = { site: s, pf: '', head: 0, gross: 0, net: 0, cost: 0, ot: 0, hrs: 0, budget: d.sites[s].budget, billing: d.sites[s].billing }));
  active(d).forEach((w) => {
    const c = calc(w), x = (m[w.site] ||= { site: w.site, pf: w.pf, head: 0, gross: 0, net: 0, cost: 0, ot: 0, hrs: 0, budget: 0, billing: 0 });
    x.pf = w.pf; x.head++; x.gross += c.g; x.net += c.net; x.cost += costOf(d, c.g); x.ot += w.h.ot; x.hrs += totalHrs(w);
  });
  return Object.values(m).filter((x) => x.head > 0 || x.budget > 0).sort((a, b) => b.cost - a.cost);
}
export function pfStats(d: DB) {
  const m: Record<string, { pf: string; head: number; cost: number; ot: number }> = {};
  siteStats(d).forEach((s) => { const x = (m[s.pf] ||= { pf: s.pf, head: 0, cost: 0, ot: 0 }); x.head += s.head; x.cost += s.cost; x.ot += s.ot; });
  return Object.values(m).sort((a, b) => b.cost - a.cost);
}
export function snap(d: DB): Snap {
  const sites: Snap['sites'] = {};
  active(d).forEach((w) => { const x = (sites[w.site] ||= { gross: 0, ot: 0, head: 0 }); x.gross += calc(w).g; x.ot += w.h.ot; x.head++; });
  Object.values(sites).forEach((x) => { x.gross = Math.round(x.gross); x.ot = r2(x.ot); });
  const a = active(d), g = a.reduce((s, w) => s + calc(w).g, 0);
  return { p: d.settings.period, head: a.length, gross: Math.round(g), net: Math.round(a.reduce((s, w) => s + calc(w).net, 0)), cost: Math.round(costOf(d, g)), ot: r2(a.reduce((s, w) => s + w.h.ot, 0)), hrs: r2(a.reduce((s, w) => s + totalHrs(w), 0)), sites };
}
export type Pt = { label: string; v: number; est?: boolean; demo?: boolean };
export function trend(d: DB, key: 'head' | 'gross' | 'cost' | 'ot' | 'hrs'): Pt[] {
  const past = d.history.filter((h) => h.p !== d.settings.period).sort((a, b) => a.p.localeCompare(b.p));
  const pts: Pt[] = past.map((h) => ({ label: shortMonth(h.p), v: h[key], demo: h.demo }));
  const cur = d.history.find((h) => h.p === d.settings.period && d.run.status === 'locked');
  pts.push({ label: shortMonth(d.settings.period), v: cur ? cur[key] : snap(d)[key], est: !cur });
  return pts.slice(-6);
}

// ---------- Notifications and reminders ----------
export function ping(d: DB, to: Note['to'], msg: string, href: string) {
  d.notes.unshift({ id: Math.max(0, ...d.notes.map((n) => n.id)) + 1, t: new Date().toISOString(), to, msg, href, read: [] });
  d.notes = d.notes.slice(0, 200);
}
export const mine = (d: DB, u: User) => d.notes.filter((n) => n.to.uid === u.id || (n.to.role === u.role && (!n.to.pf || n.to.pf === u.pf)));
export const unread = (d: DB, u: User) => mine(d, u).filter((n) => !n.read.includes(u.id)).length;

export type Rem = { msg: string; href: string; lvl: 'bad' | 'warn' | 'info' };
const due = (date: string) => { const n = daysBetween(today(), date); return n < 0 ? `${-n} day${n === -1 ? '' : 's'} overdue` : n === 0 ? 'due today' : `due in ${n} day${n === 1 ? '' : 's'}`; };
const lvl = (date: string): Rem['lvl'] => { const n = daysBetween(today(), date); return n < 0 ? 'bad' : n <= 2 ? 'warn' : 'info'; };
export function reminders(d: DB, u: User): Rem[] {
  const S = d.settings, out: Rem[] = [], td = today(), r = d.run;
  if (u.role === 'co' && u.pf) {
    if (d.hs[u.pf] === 'open' && r.status === 'draft') out.push({ msg: `Submit the ${u.pf} hours: ${due(S.deadlines.hours)} (${longDate(S.deadlines.hours)}).`, href: '/hours', lvl: lvl(S.deadlines.hours) });
    const mine = active(d).filter((w) => w.pf === u.pf), next = Array.from({ length: 7 }, (_, i) => addDays(td, i));
    if (mine.length && !mine.some((w) => next.some((x) => ['D', 'N'].includes(d.roster[`${x}|${w.id}`])))) out.push({ msg: 'No roster is set for the coming week.', href: '/roster', lvl: 'warn' });
  }
  if (u.role === 'adm') {
    const sub = Object.keys(d.hs).filter((p) => d.hs[p] === 'submitted');
    if (sub.length) out.push({ msg: `Review hours from ${sub.join(', ')}.`, href: '/hours', lvl: lvl(S.deadlines.approve) });
    const pend = d.leave.filter((l) => l.st === 'pending').length;
    if (pend) out.push({ msg: `${pend} leave request${pend === 1 ? '' : 's'} waiting for a decision.`, href: '/leave', lvl: 'info' });
    if (r.status === 'draft' && Object.values(d.hs).every((v) => v === 'approved')) out.push({ msg: `All hours are approved. Approve the pay run: ${due(S.deadlines.approve)}.`, href: '/payrun', lvl: lvl(S.deadlines.approve) });
    if (r.status === 'approved') out.push({ msg: `Lock the pay run to create the payment file: ${due(S.deadlines.pay)}.`, href: '/payrun', lvl: lvl(S.deadlines.pay) });
    if (r.pay === 'authorised') out.push({ msg: `Both directors approved. Upload the payment file to the bank: ${due(S.deadlines.pay)}.`, href: '/payrun', lvl: lvl(S.deadlines.pay) });
  }
  if (u.role === 'dir' && r.pay === 'generated' && !r.auth.includes(u.id)) out.push({ msg: `A payment is waiting for your approval: ${due(S.deadlines.pay)}.`, href: '/payrun', lvl: lvl(S.deadlines.pay) });
  return out;
}

// ---------- Dashboard: what needs attention ----------
export function attention(d: DB): Rem[] {
  const out: Rem[] = [], a = active(d);
  const sub = Object.keys(d.hs).filter((p) => d.hs[p] === 'submitted'), open = Object.keys(d.hs).filter((p) => d.hs[p] === 'open');
  if (sub.length) out.push({ msg: `Hours waiting for your review: ${sub.join(', ')}`, href: '/hours', lvl: 'warn' });
  if (open.length) out.push({ msg: `Hours not submitted yet: ${open.join(', ')}`, href: '/hours', lvl: 'info' });
  const pl = d.leave.filter((l) => l.st === 'pending').length;
  if (pl) out.push({ msg: `${pl} leave request${pl === 1 ? '' : 's'} waiting for a decision`, href: '/leave', lvl: 'warn' });
  const bad = a.filter((w) => issues(w).length).length;
  if (bad) out.push({ msg: `${bad} worker${bad === 1 ? '' : 's'} with payroll problems`, href: '/workers?st=issues', lvl: 'bad' });
  const over = siteStats(d).filter((x) => x.budget > 0 && x.cost > x.budget).length;
  if (over) out.push({ msg: `${over} site${over === 1 ? '' : 's'} over budget`, href: '/budget', lvl: 'bad' });
  return out;
}
export const mondayOf = (s: string, fallback: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s) ? monday(s) : monday(fallback));
export { dayLabel, dow, isMonth, nowSA };
