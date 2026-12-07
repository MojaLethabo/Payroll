import Link from 'next/link';
import { load } from '../../lib/db';
import { me } from '../../lib/auth';
import { calc, issues, zar } from '../../lib/calc';
type SP = { q?: string; pf?: string; site?: string; st?: string };
export default async function Workers({ searchParams }: { searchParams: SP }) {
  const u = await me(['adm', 'dir']);
  const d = await load(), q = (searchParams.q || '').trim().toLowerCase(), pf = searchParams.pf || '', site = searchParams.site || '', st = searchParams.st || '';
  const sites = Array.from(new Set(d.workers.map((w) => w.site)));
  const list = d.workers.filter((w) => (!q || (w.name + ' ' + w.site + ' ' + w.pf).toLowerCase().includes(q)) && (!pf || w.pf === pf) && (!site || w.site === site) && (!st || (st === 'issues') === issues(w).length > 0));
  return (<>
    <div className="titlebar"><h1>Workers</h1>{u.role === 'adm' && <Link className="btn" href="/workers/new" style={{ textDecoration: 'none' }}>Add worker</Link>}</div>
    <p className="lead">Everyone on the payroll. Open a worker to see their profile, hours and pay.</p>
    <form className="filters" action="/workers">
      <label>Search<input type="search" name="q" defaultValue={searchParams.q || ''} placeholder="Name or site" /></label>
      <label>Portfolio<select name="pf" defaultValue={pf}><option value="">All</option>{Object.keys(d.hs).map((p) => <option key={p}>{p}</option>)}</select></label>
      <label>Site<select name="site" defaultValue={site}><option value="">All</option>{sites.map((s) => <option key={s}>{s}</option>)}</select></label>
      <label>Checks<select name="st" defaultValue={st}><option value="">All</option><option value="issues">Needs attention</option><option value="ok">No problems</option></select></label>
      <button className="btn">Apply</button><Link className="btn alt" href="/workers" style={{ textDecoration: 'none' }}>Clear</Link>
    </form>
    <p className="sub count">Showing {list.length} of {d.workers.length} workers</p>
    <div className="card"><table><thead><tr><th>Worker</th><th>Site</th><th>Portfolio</th><th className="n">Rate / hour</th><th className="n">Net this month</th><th>Checks</th></tr></thead><tbody>
      {list.map((w) => { const f = issues(w); return (
        <tr key={w.id}><td><Link href={`/workers/${w.id}`}>{w.name}</Link>{w.on === false && <small> · left</small>}</td><td>{w.site}</td><td>{w.pf}</td><td className="n">{zar(w.rate)}</td><td className="n">{zar(calc(w).net)}</td>
          <td>{f.length ? f.map((x) => <span className="flag" key={x}>{x}</span>) : <span className="good">OK</span>}</td></tr>); })}
      {!list.length && <tr><td colSpan={6}>No workers match these filters. <Link href="/workers">Clear filters</Link></td></tr>}
    </tbody></table></div>
  </>);
}
