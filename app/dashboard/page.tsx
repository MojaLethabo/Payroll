import Link from 'next/link';
import { load } from '../../lib/db';
import { me } from '../../lib/auth';
import { monthLabel } from '../../lib/time';
import { active, attention, siteStats } from '../../lib/mgmt';
const k = (n: number) => 'R ' + Math.round(n).toLocaleString('en-ZA');
const RUN = { draft: 'In progress', approved: 'Approved, ready to lock', locked: 'Locked' } as const;
export default async function Dashboard() {
  await me(['adm', 'dir']);
  const d = await load(), a = active(d), sites = siteStats(d), att = attention(d), pfs = Object.keys(d.hs);
  const gross = sites.reduce((x, s) => x + s.gross, 0), net = sites.reduce((x, s) => x + s.net, 0);
  const done = pfs.filter((p) => d.hs[p] === 'approved').length;
  return (<>
    <h1>Dashboard · {monthLabel(d.settings.period)}</h1>
    <div className="tiles">
      <div className="tile"><b>{a.length}</b><span>Active workers</span></div>
      <div className="tile"><b>{k(gross)}</b><span>Gross pay</span></div>
      <div className="tile"><b>{k(net)}</b><span>Net pay</span></div>
      <div className="tile"><b>{done} of {pfs.length}</b><span>Hours approved</span></div>
      <div className="tile"><b style={{ fontSize: 18 }}>{RUN[d.run.status]}</b><span>Pay run</span></div>
    </div>
    <div className="card"><h2>Needs attention</h2>
      {att.length ? <ul className="att-list">{att.map((x, i) => <li key={i}><span className={'lvl-' + x.lvl}>● {x.msg}</span><Link href={x.href}>Open</Link></li>)}</ul> : <p className="sub">Nothing needs attention right now.</p>}</div>
    <div className="card"><h2>Sites</h2>
      <table><thead><tr><th>Site</th><th className="n">People</th><th className="n">Gross pay</th><th className="n">Cost to company</th><th className="n">Budget</th><th></th></tr></thead><tbody>
        {sites.map((s) => <tr key={s.site}><td><b>{s.site}</b></td><td className="n">{s.head}</td><td className="n">{k(s.gross)}</td><td className="n">{k(s.cost)}</td><td className="n">{s.budget ? k(s.budget) : '–'}</td>
          <td>{s.budget > 0 && s.cost > s.budget ? <span className="flag">Over budget</span> : s.budget > 0 ? <span className="good">Within budget</span> : null}</td></tr>)}
      </tbody></table>
      <p className="sub">Cost to company is gross pay plus employer UIF and SDL. Figures change as hours are saved and are final when the pay run is locked. See <Link href="/budget">Budget</Link> and <Link href="/roster">Roster</Link>.</p></div>
  </>);
}
