import Link from 'next/link';
import Submit from '../../components/Submit';
import { load } from '../../lib/db';
import { me } from '../../lib/auth';
import { mine, reminders } from '../../lib/mgmt';
import { readAll } from '../../lib/actions';
export default async function Notifications() {
  const u = await me(), d = await load(), list = mine(d, u).slice(0, 60), rem = reminders(d, u), nu = list.filter((n) => !n.read.includes(u.id)).length;
  const when = (t: string) => new Date(t).toLocaleString('en-ZA', { timeZone: 'Africa/Johannesburg', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return (<>
    <div className="titlebar"><h1>Notifications</h1>{nu > 0 && <form action={readAll}><Submit className="btn alt">Mark all as read</Submit></form>}</div>
    <p className="lead">Things that need you, and what has happened to the work you are involved in.</p>
    <div className="card"><h2>Reminders and deadlines</h2>
      {rem.length ? <ul className="att-list">{rem.map((r, i) => <li key={i}><span className={'lvl-' + r.lvl}>● {r.msg}</span><Link href={r.href}>Open</Link></li>)}</ul> : <p className="sub">You have nothing due.</p>}</div>
    <div className="card" style={{ padding: 0 }}><h2 style={{ padding: '20px 22px 0' }}>Messages</h2>
      {list.length ? list.map((n) => <div className={'note' + (n.read.includes(u.id) ? '' : ' new')} key={n.id}><span>{n.msg}<br /><small>{when(n.t)}</small></span><Link href={n.href}>Open</Link></div>) : <p className="sub" style={{ padding: '0 22px 20px' }}>No messages yet.</p>}</div>
  </>);
}
