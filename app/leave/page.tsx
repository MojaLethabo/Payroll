import Submit from '../../components/Submit';
import { load } from '../../lib/db';
import { me } from '../../lib/auth';
import { active } from '../../lib/mgmt';
import { addDays, dayLabel, today } from '../../lib/time';
import { reqLeave, decideLeave, cancelLeave, adjustLeave } from '../../lib/actions';
const TYPE = { annual: 'Annual', sick: 'Sick', family: 'Family responsibility', unpaid: 'Unpaid' } as const;
export default async function LeavePage() {
  const u = await me(['co', 'adm']), d = await load(), co = u.role === 'co', td = today();
  const ws = active(d).filter((w) => !co || w.pf === u.pf), ids = new Set(ws.map((w) => w.id)), byId = Object.fromEntries(d.workers.map((w) => [w.id, w]));
  const all = d.leave.filter((l) => ids.has(l.wid)).sort((a, b) => b.from.localeCompare(a.from));
  const pend = all.filter((l) => l.st === 'pending'), hist = all.filter((l) => l.st !== 'pending').slice(0, 25);
  const away = all.filter((l) => l.st === 'approved' && l.to >= td).sort((a, b) => a.from.localeCompare(b.from));
  const clash = (l: (typeof all)[0]) => { let c = 0; for (let x = l.from; x <= l.to; x = addDays(x, 1)) if (['D', 'N'].includes(d.roster[`${x}|${l.wid}`])) c++; return c; };
  const row = (l: (typeof all)[0]) => <>{byId[l.wid]?.name} · {TYPE[l.type]} · {dayLabel(l.from)}{l.from !== l.to && <> to {dayLabel(l.to)}</>} ({l.days} day{l.days === 1 ? '' : 's'})</>;
  return (<>
    <h1>Leave</h1>
    <p className="lead">{co ? 'Ask for leave for your workers and see who has what left. The payroll administrator approves each request.' : 'Approve leave requests, adjust balances and see who is away. Approved leave is marked on the roster and paid as normal hours.'}</p>
    <div className="cols">
      <div className="card"><h2>Leave balances (days left)</h2><table className="slim"><thead><tr><th>Worker</th><th className="n">Annual</th><th className="n">Sick</th><th className="n">Family</th></tr></thead><tbody>
        {ws.map((w) => <tr key={w.id}><td>{w.name}<br /><small>{w.site}</small></td><td className="n">{w.lv?.annual ?? 0}</td><td className="n">{w.lv?.sick ?? 0}</td><td className="n">{w.lv?.family ?? 0}</td></tr>)}</tbody></table>
        <p className="sub">Leave is added once for each locked pay period: annual {d.settings.accrual.annual}, sick {d.settings.accrual.sick}, family {d.settings.accrual.family} days. Change these in Settings.</p></div>
      <div className="card"><h2>Ask for leave</h2>
        <form action={reqLeave} className="grid2" style={{ marginBottom: 0 }}>
          <label>Worker<select name="wid" required>{ws.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
          <label>Type<select name="type">{Object.entries(TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>First day<input type="date" name="from" required /></label><label>Last day<input type="date" name="to" required /></label>
          <label>Days (leave empty to count automatically)<input className="num" style={{ width: '100%' }} type="number" name="days" min="0.5" step="0.5" /></label>
          <label>Note<input name="note" placeholder="Optional" /></label>
          <div style={{ gridColumn: '1 / -1' }}><Submit className="btn">Send request</Submit> <span className="sub">Automatic counting skips Sundays and public holidays. Enter half days yourself.</span></div></form></div>
    </div>
    <div className="card"><h2>Waiting for a decision</h2>
      {pend.length ? pend.map((l) => { const w = byId[l.wid], bal = l.type === 'unpaid' ? Infinity : w?.lv?.[l.type] ?? 0, short = bal < l.days, c = clash(l); return (
        <div className="row" key={l.id}><span style={{ width: 'auto', flex: 1, minWidth: 260, alignSelf: 'center' }}><b>{row(l)}</b><br /><small>Asked by {l.by}{l.note && ` · ${l.note}`}{c > 0 && ` · ${c} rostered shift${c === 1 ? '' : 's'} in this period`}{short && ` · only ${bal} day${bal === 1 ? '' : 's'} left`}</small></span>
          {!co && <form action={decideLeave} className="row" style={{ border: 0, padding: 0 }}><input type="hidden" name="id" value={l.id} /><input name="dnote" placeholder="Note (optional)" aria-label="Decision note" />
            <Submit className="btn" name="do" value="approve" disabled={short}>Approve</Submit><Submit className="btn alt" name="do" value="reject">Decline</Submit></form>}
        </div>); }) : <p className="sub">No requests are waiting.</p>}</div>
    <div className="cols">
      <div className="card"><h2>Who is away</h2>
        {away.length ? away.map((l) => <div className="row" key={l.id}><span style={{ width: 'auto', flex: 1 }}>{row(l)}</span>{!co && l.to >= td && <form action={cancelLeave}><input type="hidden" name="id" value={l.id} /><Submit className="btn alt sm" confirm="Cancel this approved leave? The days go back to the worker and the roster days become off.">Cancel</Submit></form>}</div>) : <p className="sub">Nobody has approved leave coming up.</p>}</div>
      {!co && <div className="card"><h2>Adjust a balance</h2>
        <form action={adjustLeave} className="grid2" style={{ marginBottom: 0 }}>
          <label>Worker<select name="wid">{ws.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
          <label>Type<select name="type"><option value="annual">Annual</option><option value="sick">Sick</option><option value="family">Family responsibility</option></select></label>
          <label>Days to add (use − to take away)<input className="num" style={{ width: '100%' }} type="number" name="delta" step="0.5" required /></label>
          <label>Reason (required)<input name="why" required placeholder="For example: opening balance" /></label>
          <div style={{ gridColumn: '1 / -1' }}><Submit className="btn alt">Adjust balance</Submit></div></form></div>}
    </div>
    <div className="card"><h2>Past requests</h2><table><thead><tr><th>Request</th><th>Status</th><th>Decided by</th></tr></thead><tbody>
      {hist.map((l) => <tr key={l.id}><td className="table-wrap">{row(l)}</td><td>{l.st === 'approved' ? <span className="good">Approved</span> : l.st === 'rejected' ? <span className="flag">Declined</span> : <span className="open">Cancelled</span>}</td><td>{l.dec || '–'}{l.dnote && <small> · {l.dnote}</small>}</td></tr>)}
      {!hist.length && <tr><td colSpan={3}>Nothing yet.</td></tr>}</tbody></table></div>
  </>);
}
