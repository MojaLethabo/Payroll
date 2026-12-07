import PrintButton from '../../components/PrintButton';
import { load } from '../../lib/db';
import { me } from '../../lib/auth';
import { calc, zar } from '../../lib/calc';
import { monthLabel, longDate } from '../../lib/time';
const L: [string, 'n' | 'ot' | 'nt' | 'su' | 'ph', number][] = [['Normal hours', 'n', 1], ['Overtime hours', 'ot', 1.5], ['Night hours', 'nt', 1.1], ['Sunday hours', 'su', 2], ['Public holiday hours', 'ph', 2]];
export default async function Payslips({ searchParams }: { searchParams: { pf?: string } }) {
  await me(['adm']);
  const d = await load(), pf = searchParams.pf || '';
  if (d.run.status !== 'locked') return (<><h1>Payslips</h1><p className="lead">Payslips can be printed once the pay run is locked.</p></>);
  const ws = d.workers.filter((w) => w.on !== false && (!pf || w.pf === pf));
  return (<>
    <div className="noprint"><h1>Payslips</h1><p className="lead">One payslip per page, ready to print and hand out.</p>
      <form className="filters" action="/payslips"><label>Portfolio<select name="pf" defaultValue={pf}><option value="">All</option>{Object.keys(d.hs).map((p) => <option key={p}>{p}</option>)}</select></label>
        <button className="btn alt">Filter</button><PrintButton label={`Print ${ws.length} payslips`} /></form></div>
    {ws.map((w) => { const c = calc(w); const earn = L.filter(([, k]) => w.h[k] > 0); return (
      <section className="slip" key={w.id}>
        <header className="slip-head">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.jpg" alt="Scorpion Tactical" className="slip-logo" />
          <div className="slip-title"><h2>PAYSLIP</h2><span>Pay period: {monthLabel(d.settings.period)}</span><span>Pay date: {longDate(d.settings.deadlines.pay)}</span></div>
        </header>
        <div className="slip-bar" />
        <div className="slip-info">
          <div><small>Employee</small><b>{w.name}</b></div>
          <div><small>ID number</small><b>{w.idno || '–'}</b></div>
          <div><small>Site</small><b>{w.site}</b></div>
          <div><small>Portfolio</small><b>{w.pf}</b></div>
          <div><small>Hourly rate</small><b>{zar(w.rate)}</b></div>
          <div><small>Paid into</small><b>{w.bank || '–'}</b></div>
        </div>
        <div className="slip-cols">
          <table className="slip-t"><thead><tr><th>Earnings</th><th className="n">Hours</th><th className="n">Amount</th></tr></thead><tbody>
            {earn.map(([l, k, m]) => <tr key={k}><td>{l}{m !== 1 && <em> ×{m}</em>}</td><td className="n">{w.h[k]}</td><td className="n">{zar(w.rate * w.h[k] * m)}</td></tr>)}
            {!!w.bonus && <tr><td>Bonus</td><td className="n"></td><td className="n">{zar(w.bonus)}</td></tr>}
            <tr className="sum"><td>Gross pay</td><td></td><td className="n">{zar(c.g)}</td></tr></tbody></table>
          <table className="slip-t"><thead><tr><th>Deductions</th><th className="n">Amount</th></tr></thead><tbody>
            <tr><td>UIF <em>1%</em></td><td className="n">{zar(c.uif)}</td></tr>
            <tr><td>Provident fund <em>5%</em></td><td className="n">{zar(c.prov)}</td></tr>
            {w.ded > 0 && <tr><td>Loan and uniform</td><td className="n">{zar(w.ded)}</td></tr>}
            <tr className="sum"><td>Total deductions</td><td className="n">{zar(c.ded)}</td></tr></tbody></table>
        </div>
        <div className="slip-net"><div><small>NET PAY</small><span>Paid into {w.bank || 'account on file'}</span></div><b>{zar(c.net)}</b></div>
        <footer className="slip-foot">Scorpion Tactical · This payslip is computer generated and valid without a signature.</footer>
      </section>); })}
  </>);
}
