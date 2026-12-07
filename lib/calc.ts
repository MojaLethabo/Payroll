import type { Worker } from './db';
export const zar = (n: number) => 'R ' + n.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// Example rates only: replace with the client's real pay rules, UIF and provident fund rates.
export function calc(w: Worker) {
  const h = w.h, g = w.rate * (h.n + 1.5 * h.ot + 1.1 * h.nt + 2 * h.su + 2 * h.ph) + (w.bonus || 0);
  const uif = g * 0.01, prov = g * 0.05, ded = uif + prov + w.ded;
  return { g, uif, prov, ded, net: g - ded };
}
export function issues(w: Worker) {
  const f: string[] = [];
  if (!w.bank.trim()) f.push('No bank details');
  if (calc(w).net <= 0) f.push('Net pay is zero or negative');
  if (w.h.ot > 40) f.push('Overtime above 40 hours');
  return f;
}
const BR: Record<string, string> = { FNB: '250655', Capitec: '470010', 'Standard Bank': '051001', ABSA: '632005', Nedbank: '198765' };
export function lines(ws: Worker[]) {
  return ws.map((w) => {
    const m = w.bank.match(/^(\D+?)\s*([\d\s]+)$/), bank = m ? m[1].trim() : w.bank;
    return { w, bank, br: BR[bank] || '000000', acct: m ? m[2].replace(/\s/g, '') : '', ref: 'PAY NOV2026 ' + w.name.split(' ').slice(-1)[0].toUpperCase(), amt: calc(w).net.toFixed(2) };
  });
}
// Example layout only: confirm the real ABSA import layout with the client.
export function mkFile(ws: Worker[]) {
  const l = lines(ws), t = l.reduce((a, x) => a + +x.amt, 0);
  return `HEADER,PAYROLL,2026-11-27,${l.length}\nName,Bank,Branch code,Account,Reference,Amount\n` +
    l.map((x) => [x.w.name, x.bank, x.br, x.acct, x.ref, x.amt].join(',')).join('\n') + `\nTRAILER,${l.length},${t.toFixed(2)}`;
}
