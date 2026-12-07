import Submit from '../../components/Submit';
import { load } from '../../lib/db';
import { me } from '../../lib/auth';
import { saveAllHours, reviewHours } from '../../lib/actions';
const K = [['n', 'Normal'], ['ot', 'Overtime'], ['nt', 'Night'], ['su', 'Sunday'], ['ph', 'Holiday']] as const;
export default async function Hours() {
  const u = await me(['co', 'adm']), d = await load(), co = u.role === 'co';
  d.workers = d.workers.filter((w) => w.on !== false);
  const pfs = co ? [u.pf!] : Object.keys(d.hs);
  const edit = co && d.hs[u.pf!] === 'open' && d.run.status === 'draft';
  const badge = (p: string) => d.hs[p] === 'approved' ? <span className="good">Approved</span> : d.hs[p] === 'submitted' ? <span className="wait">Waiting for review</span> : <span className="open">Not submitted yet</span>;
  const table = (
    <div className="card"><h2>{co ? `${u.pf} workers` : 'All workers'}</h2>
      <div className="hrow head"><span>Worker</span>{K.map(([k, l]) => <span key={k}>{l}</span>)}<span>Total</span></div>
      {d.workers.filter((w) => pfs.includes(w.pf)).map((w) => (
        <div className="hrow" key={w.id}>
          <span>{w.name}<br /><small>{w.site}</small></span>
          {K.map(([k, l]) => <input key={k} aria-label={`${l} hours for ${w.name}`} className="num" type="number" min="0" step="any" name={`${w.id}_${k}`} defaultValue={w.h[k]} disabled={!edit} />)}
          <b className="tot">{Math.round((w.h.n + w.h.ot + w.h.nt + w.h.su + w.h.ph) * 100) / 100}</b>
        </div>))}
    </div>);
  return (<>
    <h1>Hours</h1>
    <p className="lead">{co ? 'Fill in the hours for every worker, then press Submit hours. Use Save if you want to finish later. You cannot change hours after submitting.' : 'Review the hours the coordinators submit, then approve them or send them back.'}</p>
    <div className="card"><h2>Status</h2>
      {pfs.map((p) => (
        <div className="row" key={p}><span>{p}</span>{badge(p)}
          {!co && d.hs[p] === 'submitted' && <form action={reviewHours} className="row" style={{ border: 0, padding: 0 }}><input type="hidden" name="pf" value={p} />
            <Submit className="btn" name="do" value="approve">Approve</Submit><Submit className="btn alt" name="do" value="back">Send back</Submit></form>}
        </div>))}
    </div>
    {co ? <form action={saveAllHours}>{table}{edit && <div className="bar">
      <Submit className="btn alt" name="do" value="save">Save</Submit>
      <Submit confirm="Submit these hours? You cannot change them afterwards." className="btn" name="do" value="submit">Submit hours</Submit></div>}</form> : table}
  </>);
}
