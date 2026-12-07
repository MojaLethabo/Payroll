import { load } from '../../../lib/db';
import { cur } from '../../../lib/auth';
import { calc } from '../../../lib/calc';
export const dynamic = 'force-dynamic';
export async function GET() {
  const u = await cur();
  if (!u || u.role === 'co') return new Response('Not allowed', { status: 403 });
  const rows = (await load()).workers.filter((w) => w.on !== false).map((w) => { const c = calc(w); return [w.name, w.site, w.pf, c.g.toFixed(2), c.uif.toFixed(2), c.prov.toFixed(2), w.ded.toFixed(2), c.net.toFixed(2)].join(','); });
  return new Response('Name,Site,Portfolio,Gross,UIF,Provident fund,Loan and uniform,Net\n' + rows.join('\n'), { headers: { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="payroll-register-nov-2026.csv"' } });
}
