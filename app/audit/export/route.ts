import { load } from '../../../lib/db';
import { me } from '../../../lib/auth';
import { filterAudit, csvCell } from '../../../lib/auditq';
export const dynamic = 'force-dynamic';
export async function GET(req: Request) {
  await me(['adm', 'dir']);
  const sp = new URL(req.url).searchParams, rows = filterAudit((await load()).audit, { q: sp.get('q') || '', who: sp.get('who') || '', from: sp.get('from') || '', to: sp.get('to') || '' });
  const out = ['Date and time,User,Action,Field,Before,After'];
  rows.forEach((e) => {
    if (e.ch && e.ch.length) e.ch.forEach((c) => out.push([e.t, e.who, e.x, c.f, c.from, c.to].map(csvCell).join(',')));
    else out.push([e.t, e.who, e.x, '', '', ''].map(csvCell).join(','));
  });
  return new Response(out.join('\r\n'), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="audit-log.csv"' } });
}
