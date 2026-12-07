import type { AuditRow } from './db';
export type AQ = { q?: string; who?: string; from?: string; to?: string };
// Shared by the audit page and the CSV export so both show exactly the same rows.
export function filterAudit(rows: AuditRow[], p: AQ) {
  const q = (p.q || '').trim().toLowerCase();
  return rows.filter((e) => {
    const text = (e.x + ' ' + (e.ch || []).map((c) => `${c.f} ${c.from} ${c.to}`).join(' ')).toLowerCase();
    const day = e.ts ? new Date(e.ts).toLocaleDateString('en-CA', { timeZone: 'Africa/Johannesburg' }) : '';
    return (!q || text.includes(q)) && (!p.who || e.who === p.who) && (!p.from || (day && day >= p.from)) && (!p.to || (day && day <= p.to));
  });
}
export const csvCell = (v: string) => { const t = /^[=+\-@\t\r]/.test(v) ? "'" + v : v; return /[",\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
