import Submit from '../../components/Submit';
import { load } from '../../lib/db';
import { me } from '../../lib/auth';
import { monthLabel, longDate } from '../../lib/time';
import { saveSettings, addHoliday, delHoliday } from '../../lib/actions';
export default async function Settings() {
  await me(['adm']); const d = await load(), S = d.settings;
  const N = (label: string, name: string, v: number, extra: any = {}) => <label>{label}<input type="number" name={name} defaultValue={v} step="any" {...extra} /></label>;
  return (<>
    <h1>Settings</h1>
    <p className="lead">Rules and dates used by the roster, leave, reminders and cost reports. Every change is recorded in the audit log with the old and new value. The pay period is {monthLabel(S.period)}.</p>
    <form action={saveSettings}>
      <div className="card"><h2>Deadlines</h2><div className="grid2">
        <label>Hours must be submitted by<input type="date" name="dl_hours" defaultValue={S.deadlines.hours} /></label>
        <label>Pay run must be approved by<input type="date" name="dl_approve" defaultValue={S.deadlines.approve} /></label>
        <label>Pay date<input type="date" name="dl_pay" defaultValue={S.deadlines.pay} /></label></div>
        <p className="sub">Used for the reminders at the top of each page. The pay date is also printed on payslips.</p></div>
      <div className="card"><h2>Shifts and hour rules</h2><div className="grid2">
        {N('Day shift starts (hour, 0 to 23)', 'dS', S.shifts.D.s, { min: 0, max: 23 })}{N('Day shift ends (hour)', 'dE', S.shifts.D.e, { min: 0, max: 23 })}
        {N('Night shift starts (hour)', 'nS', S.shifts.N.s, { min: 0, max: 23 })}{N('Night shift ends (hour)', 'nE', S.shifts.N.e, { min: 0, max: 23 })}
        {N('Night hours start (hour)', 'nfrom', S.night.from, { min: 0, max: 23 })}{N('Night hours end (hour)', 'nto', S.night.to, { min: 0, max: 23 })}
        {N('Ordinary hours per week before overtime', 'cap', S.weeklyCap, { min: 1, max: 80 })}{N('Hours paid for each day of paid leave', 'lh', S.leaveHrs, { min: 1, max: 24 })}
        </div>
        <p className="sub">These are example rules. Confirm them against the client's contracts and the applicable sectoral determination before relying on them.</p></div>
      <div className="card"><h2>Leave and employer costs</h2><div className="grid2">
        {N('Annual leave added each pay period (days)', 'ac_annual', S.accrual.annual, { min: 0, max: 10 })}{N('Sick leave added each pay period (days)', 'ac_sick', S.accrual.sick, { min: 0, max: 10 })}
        {N('Family responsibility leave added each pay period (days)', 'ac_family', S.accrual.family, { min: 0, max: 10 })}<span />
        {N('Employer UIF (%)', 'uif', Math.round(S.oncost.uif * 10000) / 100, { min: 0, max: 20 })}{N('Employer SDL (%)', 'sdl', Math.round(S.oncost.sdl * 10000) / 100, { min: 0, max: 20 })}</div>
        <p className="sub">Employer UIF and SDL feed the cost figures on the dashboard and budget pages only. They do not change what workers are paid.</p></div>
      <div className="bar" style={{ justifyContent: 'flex-start' }}><Submit className="btn">Save settings</Submit></div>
    </form>
    <div className="card"><h2>Public holidays</h2>
      <form action={addHoliday} className="row" style={{ border: 0, alignItems: 'flex-end' }}><label>Date<input type="date" name="date" required /></label><label>Name<input name="name" required placeholder="For example: Election day" /></label><Submit className="btn">Add holiday</Submit></form>
      <table className="slim"><tbody>{S.holidays.map((h) => <tr key={h.date}><td>{longDate(h.date)}</td><td>{h.name}</td><td><form action={delHoliday}><input type="hidden" name="date" value={h.date} /><Submit className="btn alt sm" confirm={`Remove ${h.name}?`}>Remove</Submit></form></td></tr>)}</tbody></table>
      <p className="sub">Hours worked on these days are counted as public holiday hours. Check the list against the official gazette each year.</p></div>
  </>);
}
