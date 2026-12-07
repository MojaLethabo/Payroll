'use server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { load, save, DB, Role, User, Change, LeaveType, Shift } from './db';
import { me } from './auth';
import { issues, mkFile } from './calc';
import { ping, snap, active } from './mgmt';
import { nowSA, today, isDate, isTime, addDays, monday, leaveDays, monthLabel, r2, dow } from './time';

const n = (f: FormData, k: string) => Number(f.get(k) || 0);
const s = (f: FormData, k: string) => String(f.get(k) || '').trim();
type Out = string | void | { x: string; ch?: Change[] };
async function run(roles: Role[], fn: (d: DB, u: User) => Out) {
  const u = await me(roles), d = await load(), r = fn(d, u);
  if (r) { const o = typeof r === 'string' ? { x: r } : r; d.audit.unshift({ t: new Date().toLocaleString('en-ZA'), ts: new Date().toISOString(), who: u.name, ...o }); }
  await save(d);
  revalidatePath('/', 'layout');
}
const ALL: Role[] = ['co', 'adm', 'dir'];
const HK = [['n', 'normal'], ['ot', 'overtime'], ['nt', 'night'], ['su', 'Sunday'], ['ph', 'holiday']] as const;
const nid = (a: { id: number }[]) => Math.max(0, ...a.map((x) => x.id)) + 1;
const diff = (f: string, from: unknown, to: unknown): Change[] => (String(from) === String(to) ? [] : [{ f, from: String(from), to: String(to) }]);
export async function login(f: FormData) { cookies().set('uid', s(f, 'uid')); redirect('/'); }
export async function logout() { cookies().delete('uid'); redirect('/login'); }

export async function saveHours(f: FormData) {
  await run(['co'], (d, u) => {
    const w = d.workers.find((x) => x.id === n(f, 'id'));
    if (!w || w.pf !== u.pf || d.hs[w.pf] !== 'open' || d.run.status !== 'draft') return;
    const ch: Change[] = [];
    HK.forEach(([k, l]) => { const v = Math.max(0, n(f, k)); ch.push(...diff(`${w.name}: ${l} hours`, w.h[k], v)); w.h[k] = v; });
    return { x: `changed hours for ${w.name}`, ch };
  });
}
export async function submitHours() {
  await run(['co'], (d, u) => { if (d.hs[u.pf!] === 'open') { d.hs[u.pf!] = 'submitted'; ping(d, { role: 'adm' }, `${u.name} submitted the ${u.pf} hours for review.`, '/hours'); return `submitted hours for ${u.pf}`; } });
}
export async function reviewHours(f: FormData) {
  await run(['adm'], (d) => {
    const pf = s(f, 'pf'), ok = s(f, 'do') === 'approve';
    if (d.hs[pf] !== 'submitted') return;
    d.hs[pf] = ok ? 'approved' : 'open';
    ping(d, { role: 'co', pf }, ok ? `The ${pf} hours were approved.` : `The ${pf} hours were sent back. Please check them and submit again.`, '/hours');
    return `${ok ? 'approved' : 'sent back'} hours for ${pf}`;
  });
}
export async function saveWorker(f: FormData) {
  await run(['adm'], (d) => {
    const w = d.workers.find((x) => x.id === n(f, 'id'));
    if (!w || d.run.status !== 'draft') return;
    const old = `${w.rate} / ${w.bank || 'none'} / ${w.ded}`;
    const was = { rate: w.rate, bank: w.bank, ded: w.ded, bonus: w.bonus || 0 };
    w.rate = n(f, 'rate'); w.bank = s(f, 'bank'); w.ded = n(f, 'ded'); w.bonus = n(f, 'bonus');
    const ch = [...diff('Rate per hour', was.rate, w.rate), ...diff('Bank account', was.bank || 'none', w.bank || 'none'), ...diff('Loan and uniform', was.ded, w.ded), ...diff('Bonus', was.bonus, w.bonus)];
    if (!ch.length) return;
    return { x: `changed rate, bank details or deductions for ${w.name} (from ${old} to ${w.rate} / ${w.bank || 'none'} / ${w.ded})`, ch };
  });
}
export async function approveRun() {
  await run(['adm'], (d) => {
    const ok = d.run.status === 'draft' && Object.values(d.hs).every((v) => v === 'approved') && d.workers.filter((w) => w.on !== false).every((w) => !issues(w).length);
    if (ok) { d.run.status = 'approved'; return 'approved the pay run'; }
  });
}
export async function lockRun() {
  await run(['adm'], (d) => {
    if (d.run.status !== 'approved') return;
    Object.assign(d.run, { status: 'locked', pay: 'generated', auth: [], file: mkFile(d.workers.filter((w) => w.on !== false)) });
    const S = d.settings;
    if (S.accrued !== S.period) { // leave builds up once per pay period
      active(d).forEach((w) => { w.lv = w.lv || { annual: 0, sick: 0, family: 0 }; (['annual', 'sick', 'family'] as const).forEach((k) => (w.lv![k] = r2(w.lv![k] + S.accrual[k]))); });
      S.accrued = S.period;
    }
    const sn = snap(d), at = d.history.findIndex((h) => h.p === sn.p);
    if (at >= 0) d.history[at] = sn; else d.history.push(sn);
    ping(d, { role: 'dir' }, 'The pay run is locked. A payment is waiting for your approval.', '/payrun');
    return 'locked the pay run and created the payment file';
  });
}
export async function uploadFile() {
  await run(['adm'], (d) => { if (d.run.pay === 'authorised') { d.run.pay = 'uploaded'; return 'uploaded the payment file to the bank'; } });
}
export async function approvePayment() {
  await run(['dir'], (d, u) => {
    if (d.run.pay !== 'generated' || d.run.auth.includes(u.id)) return;
    d.run.auth.push(u.id);
    if (d.run.auth.length >= 2) { d.run.pay = 'authorised'; ping(d, { role: 'adm' }, 'Both directors approved the payment. You can upload the file to the bank.', '/payrun'); }
    return `approved the payment (${d.run.auth.length} of 2)`;
  });
}
export async function resetRun() {
  await run(['adm'], (d) => { d.run = { status: 'draft', pay: '', auth: [], file: '' }; return 'started the pay run over'; });
}
export async function addUser(f: FormData) {
  await run(['dir'], (d) => {
    const name = s(f, 'name'), role = s(f, 'role') as Role, pf = role === 'co' ? s(f, 'pf') : undefined;
    if (!name) return;
    d.users.push({ id: 'u' + Date.now(), name, role, pf, on: true });
    return `added user ${name} (${role}${pf ? ', ' + pf : ''})`;
  });
}
export async function toggleUser(f: FormData) {
  await run(['dir'], (d, me) => {
    const u = d.users.find((x) => x.id === s(f, 'id')), dirs = d.users.filter((x) => x.role === 'dir' && x.on).length;
    if (!u || u.id === me.id || (u.role === 'dir' && u.on && dirs <= 2)) return;
    u.on = !u.on;
    return `${u.on ? 'reactivated' : 'deactivated'} user ${u.name}`;
  });
}
export async function saveAllHours(f: FormData) {
  await run(['co'], (d, u) => {
    if (d.hs[u.pf!] !== 'open' || d.run.status !== 'draft') return;
    const ch: Change[] = [];
    d.workers.filter((w) => w.pf === u.pf).forEach((w) => HK.forEach(([k, l]) => { const v = Math.max(0, n(f, `${w.id}_${k}`)); ch.push(...diff(`${w.name}: ${l} hours`, w.h[k], v)); w.h[k] = v; }));
    if (s(f, 'do') === 'submit') { d.hs[u.pf!] = 'submitted'; ping(d, { role: 'adm' }, `${u.name} submitted the ${u.pf} hours for review.`, '/hours'); return { x: `saved and submitted hours for ${u.pf}`, ch }; }
    return { x: `saved hours for ${u.pf}`, ch };
  });
}
export async function addWorker(f: FormData) {
  let id = 0;
  await run(['adm'], (d) => {
    const name = s(f, 'name'), site = s(f, 'site'), pf = s(f, 'pf');
    if (!name || !site || !d.hs[pf] || d.run.status !== 'draft') return;
    id = Math.max(0, ...d.workers.map((w) => w.id)) + 1;
    d.workers.push({ id, name, site, pf, idno: s(f, 'idno'), rate: n(f, 'rate'), bank: s(f, 'bank'), ded: 0, h: { n: 0, ot: 0, nt: 0, su: 0, ph: 0 }, on: true });
    return `added worker ${name} (${site}, ${pf})`;
  });
  redirect(id ? `/workers/${id}` : '/workers/new');
}
export async function moveWorker(f: FormData) {
  await run(['adm'], (d) => {
    const w = d.workers.find((x) => x.id === n(f, 'id')), site = s(f, 'site'), pf = s(f, 'pf');
    if (!w || !site || !d.hs[pf] || d.run.status !== 'draft') return;
    const old = `${w.site} (${w.pf})`; w.site = site; w.pf = pf;
    return { x: `moved ${w.name} from ${old} to ${site} (${pf})`, ch: diff('Site and portfolio', old, `${site} (${pf})`) };
  });
}
export async function setActive(f: FormData) {
  await run(['adm'], (d) => {
    const w = d.workers.find((x) => x.id === n(f, 'id'));
    if (!w || d.run.status !== 'draft') return;
    w.on = w.on === false;
    return { x: `${w.on ? 'reinstated' : 'marked as left'}: ${w.name}`, ch: diff('Employment', w.on ? 'Left' : 'Employed', w.on ? 'Employed' : 'Left') };
  });
}

// ================= Scope =================
const sameScope = (d: DB, u: User, wid: number) => { const w = d.workers.find((x) => x.id === wid && x.on !== false); return w && (u.role === 'adm' || w.pf === u.pf) ? w : undefined; };
// ================= Roster =================
// Only coordinators plan the roster, one site at a time. Payroll can view it and asks for leave on the Leave page.
const siteWorkers = (d: DB, u: User, site: string) => active(d).filter((w) => w.pf === u.pf && w.site === site);
export async function saveRoster(f: FormData) {
  await run(['co'], (d, u) => {
    const wk = monday(s(f, 'week')), site = s(f, 'site'), td = today(); let c = 0;
    siteWorkers(d, u, site).forEach((w) => {
      for (let i = 0; i < 7; i++) {
        const day = addDays(wk, i), v = f.get(`s_${w.id}_${day}`) as Shift | null, key = `${day}|${w.id}`;
        if (!v || !['D', 'N', 'O', 'L'].includes(v) || day < td) continue;
        const was = d.roster[key] || 'O';
        if (was === v) continue;
        if (v === 'O') delete d.roster[key]; else d.roster[key] = v;
        c++;
      }
    });
    if (c) return `changed ${c} roster entr${c === 1 ? 'y' : 'ies'} at ${site} for the week of ${wk}`;
  });
}
export async function copyWeek(f: FormData) {
  await run(['co'], (d, u) => {
    const wk = monday(s(f, 'week')), site = s(f, 'site'), prev = addDays(wk, -7), td = today(); let c = 0;
    siteWorkers(d, u, site).forEach((w) => {
      for (let i = 0; i < 7; i++) {
        const day = addDays(wk, i), key = `${day}|${w.id}`;
        if (day < td) continue;
        let v = d.roster[`${addDays(prev, i)}|${w.id}`] || 'O'; if (v === 'L') v = 'O';
        if ((d.roster[key] || 'O') === 'L' || (d.roster[key] || 'O') === v) continue;
        if (v === 'O') delete d.roster[key]; else d.roster[key] = v;
        c++;
      }
    });
    if (c) return `copied the previous week's roster to the week of ${wk} at ${site} (${c} entries)`;
  });
}

// ================= Leave =================
const LT: LeaveType[] = ['annual', 'sick', 'family', 'unpaid'];
export async function reqLeave(f: FormData) {
  await run(['co', 'adm'], (d, u) => {
    const w = sameScope(d, u, n(f, 'wid')), type = s(f, 'type') as LeaveType, from = s(f, 'from'), to = s(f, 'to');
    if (!w || !LT.includes(type) || !isDate(from) || !isDate(to) || to < from) return;
    const days = n(f, 'days') > 0 ? n(f, 'days') : leaveDays(from, to, d.settings);
    if (days <= 0 || days > 60) return;
    if (d.leave.some((l) => l.wid === w.id && ['pending', 'approved'].includes(l.st) && l.from <= to && l.to >= from)) return;
    d.leave.push({ id: nid(d.leave), wid: w.id, type, from, to, days, st: 'pending', note: s(f, 'note'), by: u.name, pf: w.pf, t: new Date().toLocaleString('en-ZA') });
    ping(d, { role: 'adm' }, `${u.name} asked for ${type} leave for ${w.name} (${days} day${days === 1 ? '' : 's'}, ${from} to ${to}).`, '/leave');
    return `requested ${days} day${days === 1 ? '' : 's'} of ${type} leave for ${w.name} (${from} to ${to})`;
  });
}
export async function decideLeave(f: FormData) {
  await run(['adm'], (d, u) => {
    const l = d.leave.find((x) => x.id === n(f, 'id')), w = l && d.workers.find((x) => x.id === l.wid), ok = s(f, 'do') === 'approve';
    if (!l || !w || l.st !== 'pending') return;
    const ch: Change[] = [];
    if (ok) {
      w.lv = w.lv || { annual: 0, sick: 0, family: 0 };
      if (l.type !== 'unpaid') {
        if (w.lv[l.type] < l.days) return;
        const was = w.lv[l.type]; w.lv[l.type] = r2(was - l.days); ch.push(...diff(`${w.name}: ${l.type} leave balance`, was, w.lv[l.type]));
      }
      for (let x = l.from; x <= l.to; x = addDays(x, 1)) if (['D', 'N'].includes(d.roster[`${x}|${w.id}`])) d.roster[`${x}|${w.id}`] = 'L';
    }
    l.st = ok ? 'approved' : 'rejected'; l.dec = u.name; l.dnote = s(f, 'dnote');
    ch.push(...diff(`Leave request #${l.id}`, 'pending', l.st));
    ping(d, { role: 'co', pf: l.pf }, `${l.type[0].toUpperCase() + l.type.slice(1)} leave for ${w.name} (${l.from} to ${l.to}) was ${ok ? 'approved' : 'declined'}.`, '/leave');
    return { x: `${ok ? 'approved' : 'declined'} ${l.days} day${l.days === 1 ? '' : 's'} of ${l.type} leave for ${w.name} (${l.from} to ${l.to})`, ch };
  });
}
export async function cancelLeave(f: FormData) {
  await run(['adm'], (d) => {
    const l = d.leave.find((x) => x.id === n(f, 'id')), w = l && d.workers.find((x) => x.id === l.wid);
    if (!l || !w || l.st !== 'approved' || l.to < today()) return;
    const ch: Change[] = [];
    if (l.type !== 'unpaid') { w.lv = w.lv || { annual: 0, sick: 0, family: 0 }; const was = w.lv[l.type]; w.lv[l.type] = r2(was + l.days); ch.push(...diff(`${w.name}: ${l.type} leave balance`, was, w.lv[l.type])); }
    for (let x = l.from; x <= l.to; x = addDays(x, 1)) if (d.roster[`${x}|${w.id}`] === 'L') delete d.roster[`${x}|${w.id}`];
    l.st = 'cancelled'; ch.push(...diff(`Leave request #${l.id}`, 'approved', 'cancelled'));
    ping(d, { role: 'co', pf: l.pf }, `Approved leave for ${w.name} (${l.from} to ${l.to}) was cancelled. Their roster days are now off.`, '/roster');
    return { x: `cancelled approved ${l.type} leave for ${w.name} (${l.from} to ${l.to})`, ch };
  });
}
export async function adjustLeave(f: FormData) {
  await run(['adm'], (d) => {
    const w = d.workers.find((x) => x.id === n(f, 'wid')), type = s(f, 'type') as LeaveType, delta = Number(f.get('delta')), why = s(f, 'why');
    if (!w || !['annual', 'sick', 'family'].includes(type) || !isFinite(delta) || delta === 0 || !why) return;
    w.lv = w.lv || { annual: 0, sick: 0, family: 0 };
    const was = w.lv[type as 'annual'], now = r2(was + delta);
    if (now < 0) return;
    w.lv[type as 'annual'] = now;
    return { x: `adjusted ${type} leave for ${w.name} by ${delta > 0 ? '+' : ''}${delta} day(s) (${why})`, ch: diff(`${w.name}: ${type} leave balance`, was, now) };
  });
}

// ================= Settings, sites and budgets =================
export async function saveSettings(f: FormData) {
  await run(['adm'], (d) => {
    const S = d.settings, ch: Change[] = [];
    const num = (k: string, lo: number, hi: number, cur: number) => { const v = Number(f.get(k)); return f.get(k) !== null && f.get(k) !== '' && isFinite(v) && v >= lo && v <= hi ? v : cur; };
    const dt = (k: string, cur: string) => (isDate(s(f, k)) ? s(f, k) : cur);
    const set = (label: string, cur: number | string, next: number | string, apply: () => void) => { if (String(cur) !== String(next)) { ch.push(...diff(label, cur, next)); apply(); } };
    set('Hours deadline', S.deadlines.hours, dt('dl_hours', S.deadlines.hours), () => (S.deadlines.hours = dt('dl_hours', '')));
    set('Approval deadline', S.deadlines.approve, dt('dl_approve', S.deadlines.approve), () => (S.deadlines.approve = dt('dl_approve', '')));
    set('Pay date', S.deadlines.pay, dt('dl_pay', S.deadlines.pay), () => (S.deadlines.pay = dt('dl_pay', '')));
    set('Day shift starts', S.shifts.D.s, num('dS', 0, 23, S.shifts.D.s), () => (S.shifts.D.s = num('dS', 0, 23, 0)));
    set('Day shift ends', S.shifts.D.e, num('dE', 0, 23, S.shifts.D.e), () => (S.shifts.D.e = num('dE', 0, 23, 0)));
    set('Night shift starts', S.shifts.N.s, num('nS', 0, 23, S.shifts.N.s), () => (S.shifts.N.s = num('nS', 0, 23, 0)));
    set('Night shift ends', S.shifts.N.e, num('nE', 0, 23, S.shifts.N.e), () => (S.shifts.N.e = num('nE', 0, 23, 0)));
    set('Night hours start', S.night.from, num('nfrom', 0, 23, S.night.from), () => (S.night.from = num('nfrom', 0, 23, 0)));
    set('Night hours end', S.night.to, num('nto', 0, 23, S.night.to), () => (S.night.to = num('nto', 0, 23, 0)));
    set('Weekly hours before overtime', S.weeklyCap, num('cap', 1, 80, S.weeklyCap), () => (S.weeklyCap = num('cap', 1, 80, 0)));
    set('Hours paid per leave day', S.leaveHrs, num('lh', 1, 24, S.leaveHrs), () => (S.leaveHrs = num('lh', 1, 24, 0)));
    set('Annual leave per period', S.accrual.annual, num('ac_annual', 0, 10, S.accrual.annual), () => (S.accrual.annual = num('ac_annual', 0, 10, 0)));
    set('Sick leave per period', S.accrual.sick, num('ac_sick', 0, 10, S.accrual.sick), () => (S.accrual.sick = num('ac_sick', 0, 10, 0)));
    set('Family leave per period', S.accrual.family, num('ac_family', 0, 10, S.accrual.family), () => (S.accrual.family = num('ac_family', 0, 10, 0)));
    set('Employer UIF (%)', r2(S.oncost.uif * 100), num('uif', 0, 20, r2(S.oncost.uif * 100)), () => (S.oncost.uif = num('uif', 0, 20, 0) / 100));
    set('Employer SDL (%)', r2(S.oncost.sdl * 100), num('sdl', 0, 20, r2(S.oncost.sdl * 100)), () => (S.oncost.sdl = num('sdl', 0, 20, 0) / 100));
    if (ch.length) return { x: 'changed settings', ch };
  });
}
export async function addHoliday(f: FormData) {
  await run(['adm'], (d) => {
    const date = s(f, 'date'), name = s(f, 'name');
    if (!isDate(date) || !name || d.settings.holidays.some((h) => h.date === date)) return;
    d.settings.holidays.push({ date, name }); d.settings.holidays.sort((a, b) => a.date.localeCompare(b.date));
    return { x: `added public holiday ${name} (${date})`, ch: [{ f: 'Public holiday', from: 'none', to: `${date} ${name}` }] };
  });
}
export async function delHoliday(f: FormData) {
  await run(['adm'], (d) => {
    const i = d.settings.holidays.findIndex((h) => h.date === s(f, 'date'));
    if (i < 0) return;
    const [h] = d.settings.holidays.splice(i, 1);
    return { x: `removed public holiday ${h.name} (${h.date})`, ch: [{ f: 'Public holiday', from: `${h.date} ${h.name}`, to: 'removed' }] };
  });
}
export async function saveSiteBudget(f: FormData) {
  await run(['adm'], (d) => {
    const site = s(f, 'site'), budget = Math.max(0, n(f, 'budget')), billing = Math.max(0, n(f, 'billing'));
    const x = d.sites[site] || (Object.values(d.workers).some((w) => w.site === site) ? (d.sites[site] = { budget: 0, billing: 0 }) : undefined);
    if (!x) return;
    const ch = [...diff(`${site}: monthly budget`, x.budget, budget), ...diff(`${site}: monthly contract value`, x.billing, billing)];
    x.budget = budget; x.billing = billing;
    if (ch.length) return { x: `changed the budget or contract value for ${site}`, ch };
  });
}

// ================= Notifications =================
export async function readAll() {
  await run(ALL, (d, u) => {
    d.notes.forEach((x) => { if ((x.to.uid === u.id || (x.to.role === u.role && (!x.to.pf || x.to.pf === u.pf))) && !x.read.includes(u.id)) x.read.push(u.id); });
  });
}
