import Submit from '../../components/Submit';
import { load } from '../../lib/db';
import { me } from '../../lib/auth';
import { zar } from '../../lib/calc';
import { monthLabel } from '../../lib/time';
import { siteStats } from '../../lib/mgmt';
import { saveSiteBudget } from '../../lib/actions';
const pc = (n: number) => `${Math.round(n * 10) / 10}%`;
export default async function Budget() {
  const u = await me(['adm', 'dir']), d = await load(), rows = siteStats(d), locked = d.run.status === 'locked';
  const T = rows.reduce((a, r) => ({ cost: a.cost + r.cost, budget: a.budget + r.budget, billing: a.billing + r.billing }), { cost: 0, budget: 0, billing: 0 });
  const tone = (r: { cost: number; budget: number }) => (r.budget <= 0 ? '' : r.cost > r.budget ? 'bad' : r.cost > r.budget * 0.9 ? 'warn' : '');
  return (<>
    <h1>Budget vs actual · {monthLabel(d.settings.period)}</h1>
    <p className="lead">What each site costs against its labour budget, and what is left from the monthly contract value you bill the client. Cost is gross pay plus employer UIF and SDL{locked ? '.' : ', and is still moving until the pay run is locked.'}</p>
    <div className="tiles">
      <div className="tile"><b>{zar(T.cost)}</b><span>Labour cost</span></div><div className="tile"><b>{zar(T.budget)}</b><span>Budget</span></div>
      <div className={'tile ' + (T.cost > T.budget ? 'neg' : 'pos')}><b>{zar(T.budget - T.cost)}</b><span>{T.cost > T.budget ? 'Over budget' : 'Under budget'}</span></div>
      <div className="tile"><b>{T.billing ? pc(((T.billing - T.cost) / T.billing) * 100) : '–'}</b><span>Margin on contracts</span></div>
    </div>
    <div className="card"><table><thead><tr><th>Site</th><th className="n">People</th><th className="n">Labour cost</th><th className="n">Budget</th><th className="n">Over (−) or under</th><th>Budget used</th><th className="n">Contract value</th><th className="n">Margin</th></tr></thead><tbody>
      {rows.map((r) => { const used = r.budget ? (r.cost / r.budget) * 100 : 0, t = tone(r); return (
        <tr key={r.site}><td><b>{r.site}</b><br /><small>{r.pf}</small></td><td className="n">{r.head}</td><td className="n">{zar(r.cost)}</td><td className="n">{r.budget ? zar(r.budget) : '–'}</td>
          <td className={'n ' + (r.budget ? (r.cost > r.budget ? 'neg' : 'pos') : '')}>{r.budget ? zar(r.budget - r.cost) : '–'}</td>
          <td>{r.budget ? <><div className={'progress ' + t}><i style={{ width: Math.min(100, used) + '%' }} /></div><small>{pc(used)}</small></> : <small>No budget</small>}</td>
          <td className="n">{r.billing ? zar(r.billing) : '–'}</td>
          <td className={'n ' + (r.billing ? (r.billing - r.cost < 0 ? 'neg' : 'pos') : '')}>{r.billing ? <>{zar(r.billing - r.cost)}<br /><small>{pc(((r.billing - r.cost) / r.billing) * 100)}</small></> : '–'}</td></tr>); })}
      <tr><td><b>All sites</b></td><td className="n">{rows.reduce((a, r) => a + r.head, 0)}</td><td className="n"><b>{zar(T.cost)}</b></td><td className="n"><b>{zar(T.budget)}</b></td><td className="n"><b>{zar(T.budget - T.cost)}</b></td><td></td><td className="n"><b>{zar(T.billing)}</b></td><td className="n"><b>{zar(T.billing - T.cost)}</b></td></tr>
    </tbody></table></div>
    {u.role === 'adm' ? <div className="card"><h2>Set budgets and contract values</h2>
      {rows.map((r) => <form key={r.site} action={saveSiteBudget} className="row" style={{ alignItems: 'flex-end' }}><input type="hidden" name="site" value={r.site} /><span style={{ width: 190 }}><b>{r.site}</b></span>
        <label>Monthly budget (R)<input className="num" style={{ width: 130 }} type="number" min="0" step="100" name="budget" defaultValue={r.budget} /></label>
        <label>Monthly contract value (R)<input className="num" style={{ width: 150 }} type="number" min="0" step="100" name="billing" defaultValue={r.billing} /></label>
        <Submit className="btn alt">Save</Submit></form>)}
      <p className="sub">Contract value is what you invoice the client for the site each month. Changes are recorded in the audit log.</p></div> : <p className="sub">Only the payroll administrator can change budgets and contract values.</p>}
  </>);
}
