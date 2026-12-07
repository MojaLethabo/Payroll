import Link from 'next/link';
import Submit from '../../components/Submit';
import { load } from '../../lib/db';
import { me } from '../../lib/auth';
import { calc, issues, lines, zar } from '../../lib/calc';
import { approveRun, lockRun, uploadFile, approvePayment, resetRun } from '../../lib/actions';
export default async function PayRun() {
  const u = await me(['adm', 'dir']), d = await load(), r = d.run;
  d.workers = d.workers.filter((w) => w.on !== false);
  const rows = d.workers.map((w) => ({ w, c: calc(w), f: issues(w) }));
  const sum = (k: 'g' | 'ded' | 'net') => rows.reduce((a, x) => a + x.c[k], 0);
  const bad = rows.filter((x) => x.f.length).length, pend = Object.entries(d.hs).filter(([, v]) => v !== 'approved').map(([k]) => k);
  const isA = u.role === 'adm', isD = u.role === 'dir', names = r.auth.map((id) => d.users.find((x) => x.id === id)?.name).join(' and ');
  const next = isD
    ? (r.pay === 'generated' ? (r.auth.includes(u.id) ? 'You have approved. Waiting for the second director.' : 'The pay run is locked. Check the amounts below, then approve the payment.') : r.file ? 'Nothing for you to do right now.' : 'Waiting for the payroll administrator to finish the pay run.')
    : Object.values(d.hs).includes('submitted') ? 'Hours are waiting for your review on the Hours page.' : pend.length ? `Waiting for coordinators to submit hours: ${pend.join(', ')}.` : bad ? 'Fix the problems shown under Checks on the Workers page.'
    : r.status === 'draft' ? 'Everything looks ready. Approve the pay run.' : r.status === 'approved' ? 'Lock the pay run to create the payment file.'
    : r.pay === 'generated' ? 'Waiting for two directors to approve the payment.' : r.pay === 'authorised' ? 'Both directors have approved. Upload the payment file to the bank.' : 'The file has been uploaded to the bank.';
  const flow = [['Hours submitted', Object.values(d.hs).every((v) => v !== 'open')], ['Hours approved', pend.length === 0], ['Pay run approved', r.status !== 'draft'], ['Directors approved', r.pay === 'authorised' || r.pay === 'uploaded'], ['Sent to bank', r.pay === 'uploaded']] as [string, boolean][];
  const cur = flow.findIndex((x) => !x[1]);
  const st = ['draft', 'approved', 'locked'], pays = ['generated', 'authorised', 'uploaded'];
  return (<>
    <h1>Pay run · November 2026</h1>
    <div className="notice"><b>Next:</b> {next}</div>
    <ol className="flow card">{flow.map(([l, ok], i) => <li key={l} className={ok ? 'done' : i === cur ? 'cur' : ''}>{l}</li>)}</ol>
    <p><a className="btn alt" href="/api/register" style={{ textDecoration: 'none', display: 'inline-block' }}>Download payroll register (CSV)</a></p>
    <div className="tiles">
      <div className="tile"><b>{rows.length}</b><span>People paid</span></div><div className="tile"><b>{zar(sum('g'))}</b><span>Gross pay</span></div>
      <div className="tile"><b>{zar(sum('ded'))}</b><span>Deductions</span></div><div className="tile"><b>{zar(sum('net'))}</b><span>Net pay</span></div>
    </div>
    <div className="card"><table><thead><tr><th>Name</th><th className="n">Gross</th><th className="n">Deductions</th><th className="n">Net</th><th>Checks</th></tr></thead><tbody>
      {rows.map(({ w, c, f }) => <tr key={w.id}><td><Link href={`/workers/${w.id}`}>{w.name}</Link></td><td className="n">{zar(c.g)}</td><td className="n">{zar(c.ded)}</td><td className="n">{zar(c.net)}</td>
        <td>{f.length ? f.map((x) => <span className="flag" key={x}>{x}</span>) : <span className="good">OK</span>}</td></tr>)}</tbody></table></div>
    {isA && <div className="card"><h2>Next step</h2>
      {pend.length > 0 && <p>Waiting for approved hours: {pend.join(', ')}.</p>}{bad > 0 && <p>{bad} worker(s) need fixing on the Workers page first.</p>}
      <div className="row" style={{ border: 0 }}>
        <form action={approveRun}><Submit className="btn" disabled={r.status !== 'draft' || !!bad || pend.length > 0}>Approve pay run</Submit></form>
        <form action={lockRun}><Submit confirm="Lock the pay run? After this it cannot be changed." className="btn" disabled={r.status !== 'approved'}>Lock and create payment file</Submit></form>
        <form action={resetRun}><Submit confirm="Start over? Approvals and the payment file will be cleared." className="btn alt">Start over</Submit></form>
      </div></div>}
    {r.file && <div className="card"><h2>Payment</h2>
      <div className="steps">{['File created', 'Two directors approve', 'Uploaded to bank'].map((l, i) => <span key={l} className={'step' + (i <= pays.indexOf(r.pay) ? ' on' : '')}>{l}</span>)}</div>
      <table><thead><tr><th>Name</th><th>Bank</th><th>Branch</th><th>Account</th><th>Reference</th><th className="n">Amount</th></tr></thead><tbody>
        {lines(d.workers).map((x) => <tr key={x.w.id}><td>{x.w.name}</td><td>{x.bank}</td><td>{x.br}</td><td>{x.acct}</td><td>{x.ref}</td><td className="n">{zar(+x.amt)}</td></tr>)}</tbody></table>
      <p className="sub">Approved by: {names || 'no one yet'} ({r.auth.length} of 2 needed). Two different directors must approve the payment first. Only then can the administrator upload the file to the bank.</p>
      <div className="row" style={{ border: 0 }}>
        {isA && <form action={uploadFile}><Submit className="btn" disabled={r.pay !== 'authorised'}>Upload to bank</Submit></form>}
        {isD && <form action={approvePayment}><Submit confirm="Approve this payment? This authorises the money to be paid." className="btn" disabled={r.pay !== 'generated' || r.auth.includes(u.id)}>Approve payment</Submit></form>}
      </div>
      <pre>{r.file}</pre></div>}
  </>);
}
