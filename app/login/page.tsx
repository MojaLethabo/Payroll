import { load } from '../../lib/db';
import { ROLE } from '../../lib/auth';
import { login } from '../../lib/actions';
export default async function Login() {
  return (
    <div className="login">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.jpg" alt="Scorpion Tactical" style={{ height: 110, display: 'block', margin: '0 auto 18px' }} />
      <h1>Welcome</h1>
      <p className="lead">Choose who you are signing in as.</p>
      <form action={login}>
        {(await load()).users.filter((u) => u.on).map((u) => (
          <button key={u.id} name="uid" value={u.id} className="who"><b>{u.name}</b><span>{ROLE[u.role]}{u.pf ? ' · ' + u.pf : ''}</span></button>
        ))}
      </form>
      <p className="sub">Demo sign-in only. Replace with real authentication before use.</p>
    </div>
  );
}
