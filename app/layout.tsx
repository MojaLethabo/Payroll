import './globals.css';
import Link from 'next/link';
import { cur, ROLE } from '../lib/auth';
import { load } from '../lib/db';
import { reminders, unread } from '../lib/mgmt';
import { logout } from '../lib/actions';
import Nav from '../components/Nav';
import Submit from '../components/Submit';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Payroll' };
const NAV = {
  co: [['/hours', 'Hours'], ['/roster', 'Roster'], ['/leave', 'Leave']],
  adm: [['/payrun', 'Pay run'], ['/dashboard', 'Dashboard'], ['/hours', 'Hours'], ['/roster', 'Roster'], ['/leave', 'Leave'], ['/workers', 'Workers'], ['/budget', 'Budget'], ['/payslips', 'Payslips'], ['/audit', 'Audit log'], ['/settings', 'Settings']],
  dir: [['/dashboard', 'Dashboard'], ['/payrun', 'Pay run'], ['/workers', 'Workers'], ['/budget', 'Budget'], ['/users', 'Users'], ['/audit', 'Audit log']],
} as const;
export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await cur(), d = u ? await load() : null, rem = u && d ? reminders(d, u).slice(0, 3) : [], nu = u && d ? unread(d, u) : 0;
  return (
    <html lang="en"><body>
      {u ? <>
        <header className="top">
          <span className="word">Payroll<i>.</i></span>
          {u.role !== 'co' && <form className="find" action="/workers" role="search"><input type="search" name="q" placeholder="Search workers or sites" aria-label="Search workers" /></form>}
          <div className="who2"><Link href="/notifications" className="bell">Notifications{nu > 0 && <span className="badge">{nu}</span>}</Link><span><b>{u.name}</b> · {ROLE[u.role]}{u.pf ? ' · ' + u.pf : ''}</span>
            <form action={logout}><Submit className="btn ghost">Sign out</Submit></form></div>
        </header>
        <div className="tabs"><Nav items={NAV[u.role]} /></div>
        {rem.length > 0 && <div className="remind">{rem.map((r, i) => <div className={'rem ' + r.lvl} key={i}><span>{r.msg}</span><Link href={r.href}>Open</Link></div>)}</div>}
        <main>{children}</main>
      </> : <div className="solo">{children}</div>}
    </body></html>
  );
}
