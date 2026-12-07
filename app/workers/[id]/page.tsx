import Link from 'next/link';
import { notFound } from 'next/navigation';
import Submit from '../../../components/Submit';
import { load } from '../../../lib/db';
import { me } from '../../../lib/auth';
import { calc, issues, zar } from '../../../lib/calc';
import { saveWorker, moveWorker, setActive } from '../../../lib/actions';
export default async function Profile({ params }: { params: { id: string } }) {
  const u = await me(['adm', 'dir']), d = await load(), w = d.workers.find((x) => x.id === Number(params.id));
  if (!w) notFound();
  const c = calc(w), f = issues(w), off = d.run.status !== 'draft', p = w.name.split(' ');
  const sites = Array.from(new Set(d.workers.map((x) => x.site)));
  const hist = d.audit.filter((a) => a.x.includes(w.name)).slice(0, 8);
  const L: [string, 'n' | 'ot' | 'nt' | 'su' | 'ph', number][] = [['Normal', 'n', 1], ['Overtime', 'ot', 1.5], ['Night', 'nt', 1.1], ['Sunday', 'su', 2], ['Public holiday', 'ph', 2]];
  return (<>
    <Link className="crumb" href="/workers">← All workers</Link>
    <div className="phead"><div className="mono">{(p[0][0] + p[p.length - 1][0]).toUpperCase()}</div><div><h1>{w.name}</h1><p className="sub">{w.site} · {w.pf} portfolio{w.on === false && ' · Left the company'}</p></div></div>
    <div className="cols">
      <div className="card"><h2>Details</h2><dl>
        <dt>Site</dt><dd>{w.site}</dd><dt>Portfolio</dt><dd>{w.pf}</dd><dt>ID number</dt><dd>{w.idno || '–'}</dd><dt>Hourly rate</dt><dd>{zar(w.rate)}</dd><dt>Bank account</dt><dd>{w.bank || '–'}</dd>
        <dt>Leave left</dt><dd>Annual {w.lv?.annual ?? 0} · Sick {w.lv?.sick ?? 0} · Family {w.lv?.family ?? 0} days</dd><dt>Checks</dt><dd>{f.length ? f.map((x) => <span className="flag" key={x}>{x}</span>) : <span className="good">No problems</span>}</dd></dl></div>
      <div className="card"><h2>Pay this month</h2><table className="slim"><thead><tr><th>Item</th><th className="n">Hours</th><th className="n">Amount</th></tr></thead><tbody>
        {L.map(([l, k, m]) => <tr key={k}><td>{l}{m !== 1 && <small> ×{m}</small>}</td><td className="n">{w.h[k]}</td><td className="n">{zar(w.rate * w.h[k] * m)}</td></tr>)}
        {!!w.bonus && <tr><td>Bonus</td><td></td><td className="n">{zar(w.bonus)}</td></tr>}
        <tr><td><b>Gross pay</b></td><td></td><td className="n"><b>{zar(c.g)}</b></td></tr>
        <tr><td>UIF</td><td></td><td className="n">− {zar(c.uif)}</td></tr><tr><td>Provident fund</td><td></td><td className="n">− {zar(c.prov)}</td></tr>
        <tr><td>Loan and uniform</td><td></td><td className="n">− {zar(w.ded)}</td></tr>
        <tr><td><b>Net pay</b></td><td></td><td className="n"><b>{zar(c.net)}</b></td></tr></tbody></table></div>
    </div>
    {u.role === 'adm' && <div className="card"><h2>Edit details</h2>
      <form action={saveWorker} className="row" style={{ border: 0 }}><input type="hidden" name="id" value={w.id} />
        <label>Rate per hour<input className="num" type="number" step="0.5" name="rate" defaultValue={w.rate} disabled={off} /></label>
        <label>Bank account<input name="bank" defaultValue={w.bank} placeholder="Bank and account number" disabled={off} /></label>
        <label>Loan and uniform<input className="num" type="number" name="ded" defaultValue={w.ded} disabled={off} /></label>
        <label>Bonus this month<input className="num" type="number" min="0" name="bonus" defaultValue={w.bonus || 0} disabled={off} /></label>
        <Submit className="btn" disabled={off}>Save changes</Submit></form>
      {off && <p className="sub">Details are locked while the pay run is approved.</p>}</div>}
    {u.role === 'adm' && <div className="card"><h2>Site and employment</h2>
      <form action={moveWorker} className="row" style={{ border: 0 }}><input type="hidden" name="id" value={w.id} />
        <label>Site<input name="site" list="sites" defaultValue={w.site} disabled={off} /></label><datalist id="sites">{sites.map((x) => <option key={x} value={x} />)}</datalist>
        <label>Portfolio<select name="pf" defaultValue={w.pf} disabled={off}>{Object.keys(d.hs).map((p) => <option key={p}>{p}</option>)}</select></label>
        <Submit className="btn alt" disabled={off}>Move worker</Submit></form>
      <form action={setActive} style={{ marginTop: 12 }}><input type="hidden" name="id" value={w.id} />
        <Submit className="btn alt" disabled={off} confirm={w.on === false ? undefined : `Mark ${w.name} as left? They will no longer be paid.`}>{w.on === false ? 'Reinstate worker' : 'Mark as left'}</Submit></form>
      <p className="sub">A worker who has left is not included in hours, the pay run or payslips.</p></div>}
    <div className="card"><h2>Recent activity</h2>{hist.length ? hist.map((a, i) => <p key={i} className="sub" style={{ margin: '4px 0' }}>{a.t} · {a.who} {a.x}</p>) : <p className="sub">No changes recorded for this worker yet.</p>}</div>
  </>);
}
