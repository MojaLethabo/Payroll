import Link from 'next/link';
import Submit from '../../../components/Submit';
import { load } from '../../../lib/db';
import { me } from '../../../lib/auth';
import { addWorker } from '../../../lib/actions';
export default async function NewWorker() {
  await me(['adm']);
  const d = await load(), sites = Array.from(new Set(d.workers.map((w) => w.site))), off = d.run.status !== 'draft';
  return (<>
    <Link className="crumb" href="/workers">← All workers</Link>
    <h1>Add worker</h1>
    <p className="lead">{off ? 'New workers can only be added before the pay run is approved. Start the pay run over first.' : 'Enter the worker\'s details. Their coordinator then captures their hours.'}</p>
    <form action={addWorker} className="card">
      <div className="grid2">
        <label>Full name<input name="name" required disabled={off} /></label>
        <label>ID number<input name="idno" disabled={off} /></label>
        <label>Site<input name="site" list="sites" required disabled={off} /></label>
        <datalist id="sites">{sites.map((x) => <option key={x} value={x} />)}</datalist>
        <label>Portfolio<select name="pf" disabled={off}>{Object.keys(d.hs).map((p) => <option key={p}>{p}</option>)}</select></label>
        <label>Rate per hour (R)<input name="rate" type="number" step="0.5" min="0" required disabled={off} /></label>
        <label>Bank account<input name="bank" placeholder="e.g. ABSA 4091 2267" disabled={off} /></label>
      </div>
      <Submit className="btn" disabled={off}>Add worker</Submit>
    </form>
  </>);
}
