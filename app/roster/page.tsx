import Link from 'next/link';
import Submit from '../../components/Submit';
import { load } from '../../lib/db';
import { me } from '../../lib/auth';
import { active, mondayOf } from '../../lib/mgmt';
import { addDays, dayLabel, dow, longDate, today } from '../../lib/time';
import { saveRoster, copyWeek } from '../../lib/actions';
const NAME = { D: 'Day', N: 'Night', O: 'Off', L: 'Leave' } as const;
export default async function Roster({ searchParams }: { searchParams: { w?: string; site?: string } }) {
  const u = await me(['co', 'adm']), d = await load(), co = u.role === 'co', S = d.settings, td = today();
  const wk = mondayOf(searchParams.w || '', td), days = Array.from({ length: 7 }, (_, i) => addDays(wk, i));
  const all = active(d).filter((w) => !co || w.pf === u.pf), sites = Array.from(new Set(all.map((w) => w.site))).sort();
  const site = sites.includes(searchParams.site || '') ? searchParams.site! : '';
  const hol = Object.fromEntries(S.holidays.map((h) => [h.date, h.name]));
  const T = (s: 'D' | 'N') => `${String(S.shifts[s].s).padStart(2, '0')}:00 to ${String(S.shifts[s].e).padStart(2, '0')}:00`;
  const cls = (day: string) => (hol[day] ? 'hol' : dow(day) === 0 ? 'sun' : '');
  const at = (id: number, day: string) => d.roster[`${day}|${id}`] || 'O';
  const q = (extra: string) => `/roster?site=${encodeURIComponent(site)}${extra}`;
  const btn = { textDecoration: 'none' } as const;

  // Step 1: choose a site
  if (!site) return (<>
    <h1>Roster</h1>
    <p className="lead">{co ? 'Choose a site, then plan its shifts for the week.' : 'Choose a site to see its roster for the week. Payroll can view the roster but not change it.'}</p>
    <div className="weeknav"><Link className="btn alt sm" href={`/roster?w=${addDays(wk, -7)}`} style={btn}>← Previous week</Link><b>{longDate(wk)} to {longDate(days[6])}</b><Link className="btn alt sm" href={`/roster?w=${addDays(wk, 7)}`} style={btn}>Next week →</Link></div>
    <div className="grid3">
      {sites.map((st) => {
        const ws = all.filter((w) => w.site === st), planned = ws.reduce((n, w) => n + days.filter((x) => ['D', 'N'].includes(at(w.id, x))).length, 0);
        return (<div className="card" key={st}><h2>{st}</h2>
          <p className="sub" style={{ marginTop: 0 }}>{ws.length} worker{ws.length === 1 ? '' : 's'}</p>
          <p>{planned ? <span className="good">{planned} shifts planned this week</span> : <span className="neg">Nothing planned this week</span>}</p>
          <Link className="btn" href={`/roster?site=${encodeURIComponent(st)}&w=${wk}`} style={btn}>{co ? 'Plan this site' : 'View roster'}</Link></div>);
      })}
      {!sites.length && <div className="card"><p className="sub">There are no active workers to roster.</p></div>}
    </div>
  </>);

  // Step 2: plan the chosen site
  const ws = all.filter((w) => w.site === site), edit = co;
  const cover = (x: string, s: string) => ws.filter((w) => at(w.id, x) === s).length;
  return (<>
    <p style={{ margin: '0 0 6px' }}><Link href={`/roster?w=${wk}`}>← All sites</Link></p>
    <h1>Roster · {site}</h1>
    <p className="lead">{edit ? `Plan who works which shift at this site. Day shift ${T('D')}, night shift ${T('N')}. Sundays and public holidays are paid at their own rates, so they are marked. Approved leave appears here automatically.` : `View only. Day shift ${T('D')}, night shift ${T('N')}. Only the portfolio coordinator can change the roster. To give a worker leave, ask for it on the Leave page.`}</p>
    <div className="weeknav"><Link className="btn alt sm" href={q(`&w=${addDays(wk, -7)}`)} style={btn}>← Previous week</Link><b>{longDate(wk)} to {longDate(days[6])}</b><Link className="btn alt sm" href={q(`&w=${addDays(wk, 7)}`)} style={btn}>Next week →</Link>{wk !== mondayOf('', td) && <Link className="btn alt sm" href={q('')} style={btn}>This week</Link>}{!edit && <Link className="btn sm" href="/leave" style={btn}>Ask for leave</Link>}</div>
    <form action={saveRoster}><input type="hidden" name="week" value={wk} /><input type="hidden" name="site" value={site} />
      <div className="card scroll"><table className="rost"><thead><tr><th>Worker</th>{days.map((x) => <th key={x} className={cls(x)}>{dayLabel(x)}{hol[x] && <small>{hol[x]}</small>}</th>)}<th>Shifts</th></tr></thead><tbody>
        {ws.map((w) => (
          <tr key={w.id}><td><b>{w.name}</b></td>
            {days.map((x) => { const v = at(w.id, x); return (
              <td key={x} className={cls(x)}>
                {edit ? <select name={`s_${w.id}_${x}`} defaultValue={v} disabled={x < td} aria-label={`${w.name} on ${dayLabel(x)}`}><option value="O">Off</option><option value="D">Day</option><option value="N">Night</option><option value="L">Leave</option></select>
                  : v === 'O' ? <span className="sub">Off</span> : <span className={'pill ' + v}>{NAME[v]}</span>}
              </td>); })}
            <td className="n">{days.filter((x) => ['D', 'N'].includes(at(w.id, x))).length}</td>
          </tr>))}
        <tr><td><b>Cover</b></td>{days.map((x) => { const dn = cover(x, 'D'), nn = cover(x, 'N'); return (
          <td key={x} className={cls(x)}>{dn + nn === 0 ? <span className="neg">None</span> : <>{dn} <span className="pill D">D</span> {nn} <span className="pill N">N</span></>}</td>); })}<td /></tr>
      </tbody></table></div>
      {edit && <><div className="bar" style={{ justifyContent: 'flex-start' }}><Submit className="btn">Save roster</Submit>
        <Submit className="btn alt" formAction={copyWeek} confirm="Copy last week's roster for this site into this week? Shifts you set for this week are replaced (leave stays as it is).">Copy previous week</Submit></div>
      <p className="sub">Days that have already passed cannot be changed. “None” in the cover row means nobody is rostered that day. D is day shift, N is night shift.</p></>}
    </form>
  </>);
}
