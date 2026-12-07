import Submit from '../../components/Submit';
import { load } from '../../lib/db';
import { me, ROLE } from '../../lib/auth';
import { addUser, toggleUser } from '../../lib/actions';
export default async function Users() {
  const u = await me(['dir']), d = await load(), dirs = d.users.filter((x) => x.role === 'dir' && x.on).length;
  return (<>
    <h1>Users</h1>
    <div className="card"><table><thead><tr><th>Name</th><th>Role</th><th>Portfolio</th><th>Status</th><th></th></tr></thead><tbody>
      {d.users.map((x) => <tr key={x.id}><td>{x.name}</td><td>{ROLE[x.role]}</td><td>{x.pf || '–'}</td>
        <td>{x.on ? <span className="good">Active</span> : <span className="flag">Inactive</span>}</td>
        <td><form action={toggleUser}><input type="hidden" name="id" value={x.id} />
          <Submit className="btn alt" disabled={x.id === u.id || (x.role === 'dir' && x.on && dirs <= 2)}>{x.on ? 'Deactivate' : 'Reactivate'}</Submit></form></td></tr>)}</tbody></table>
      <p className="sub">You cannot deactivate yourself, and at least two directors must stay active.</p></div>
    <div className="card"><h2>Add a user</h2>
      <form action={addUser} className="row" style={{ border: 0 }}>
        <input name="name" placeholder="Full name" required />
        <select name="role"><option value="co">Portfolio coordinator</option><option value="adm">Payroll administrator</option><option value="dir">Director</option></select>
        <select name="pf"><option>Sandton</option><option>Midrand</option><option>Head office</option></select>
        <Submit className="btn">Add user</Submit></form>
      <p className="sub">The portfolio only applies to coordinators. Only directors can add users or change access.</p></div>
  </>);
}
