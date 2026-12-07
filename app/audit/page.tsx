import Link from 'next/link';
import { load } from '../../lib/db';
import { me } from '../../lib/auth';
import { filterAudit, AQ } from '../../lib/auditq';
export default async function Audit({ searchParams }: { searchParams: AQ }) {
  await me(['adm', 'dir']);
  const all = (await load()).audit, list = filterAudit(all, searchParams), who = Array.from(new Set(all.map((e) => e.who))).sort(), shown = list.slice(0, 300);
  const qs = new URLSearchParams(Object.entries(searchParams).filter(([, v]) => v) as [string, string][]).toString();
  return (<>
    <div className="titlebar"><h1>Audit log</h1><a className="btn alt" href={`/audit/export${qs ? '?' + qs : ''}`} style={{ textDecoration: 'none' }}>Download as CSV</a></div>
    <p className="lead">Every change and approval, with who did it, when, and what the value was before and after.</p>
    <form className="filters" action="/audit">
      <label>Search<input type="search" name="q" defaultValue={searchParams.q || ''} placeholder="Worker, action or value" /></label>
      <label>User<select name="who" defaultValue={searchParams.who || ''}><option value="">Everyone</option>{who.map((w) => <option key={w}>{w}</option>)}</select></label>
      <label>From<input type="date" name="from" defaultValue={searchParams.from || ''} /></label><label>To<input type="date" name="to" defaultValue={searchParams.to || ''} /></label>
      <button className="btn">Apply</button><Link className="btn alt" href="/audit" style={{ textDecoration: 'none' }}>Clear</Link></form>
    <p className="sub count">Showing {shown.length} of {all.length} entries{list.length > shown.length && ` (the newest ${shown.length} of ${list.length} matches; the download has all of them)`}</p>
    <div className="card"><table><thead><tr><th>Date and time</th><th>User</th><th>Action</th></tr></thead><tbody>
      {shown.map((e, i) => <tr key={i}><td>{e.t}</td><td>{e.who}</td><td className="table-wrap">{e.x}
        {e.ch && e.ch.length > 0 && <ul className="chg">{e.ch.slice(0, 12).map((c, j) => <li key={j}><b>{c.f}:</b> <s>{c.from}</s> → <span className="to">{c.to}</span></li>)}{e.ch.length > 12 && <li>and {e.ch.length - 12} more (all are in the download)</li>}</ul>}</td></tr>)}
      {!shown.length && <tr><td colSpan={3}>{all.length ? 'No entries match these filters.' : 'Nothing recorded yet.'}</td></tr>}</tbody></table>
      <p className="sub">There is no way to edit or delete entries. Entries made before this version have no before and after values or exact time, so they do not show under date filters.</p></div>
  </>);
}
