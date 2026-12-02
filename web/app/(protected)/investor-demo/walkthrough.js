'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useCurrentUser } from '../../components/app-shell';
import { createInvestorMemo, demoPolicies, investorCase } from '../../../../src/trade/investor-demo.js';
import styles from '../trade-lab/rehearsal.module.css';

const steps = ['Shipment timeline', 'Cost and policy', 'Document match', 'Exception desk', 'Reviewer memo'];
const routes = { planned: 'Ocean rebooking', expedited: 'Faster alternative' };
const policies = { standard: 'Standard policy', strict: 'Tighter budget' };
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
const usd = (cents) => money.format(cents / 100);

export default function InvestorWalkthrough() {
  const user = useCurrentUser();
  const canReview = ['admin', 'reviewer'].includes(user?.role);
  const [step, setStep] = useState(0);
  const [route, setRoute] = useState('planned');
  const [policy, setPolicy] = useState('standard');
  const [changes, setChanges] = useState({});
  const [note, setNote] = useState('');
  const [decision, setDecision] = useState('hold');
  const [memo, setMemo] = useState(null);
  const [error, setError] = useState('');
  const state = investorCase(route, policy, changes);

  function clearDecision() { setMemo(null); setNote(''); setDecision('hold'); setError(''); }
  function updateEvidence(key, value) { setChanges((previous) => ({ ...previous, [key]: value })); clearDecision(); }
  function updateRoute(value) { setRoute(value); updateEvidence('booking', false); }
  function reset() { setStep(0); setRoute('planned'); setPolicy('standard'); setChanges({}); clearDecision(); }
  function review(event) {
    event.preventDefault();
    try { setMemo(createInvestorMemo(state, { role: user?.role, decision, note })); setError(''); }
    catch { setError('Enter a review reason of 1–300 characters. Only an authorized reviewer can mark a case ready, and only after all blockers are resolved.'); }
  }

  return <div dir="ltr" lang="en" className={`page ${styles.lab}`}>
    <header className={styles.hero}>
      <p>INVESTOR DEMO · FICTIONAL DATA · SIM-042</p>
      <h1>A shipment missed its vessel. What now?</h1>
      <p>Guide a 480-unit shipment from Jebel Ali to Sohar through five decisions. This exercise never writes to the live workspace.</p>
      <button className="btn btn-outline" type="button" onClick={reset}>Restart demo</button>
    </header>
    <nav className="section-links" aria-label="Investor demo steps">
      {steps.map((label, index) => <button key={label} type="button" className={`btn ${step === index ? 'btn-primary' : 'btn-outline'}`} aria-current={step === index ? 'step' : undefined} onClick={() => setStep(index)}>{index + 1}. {label}</button>)}
    </nav>
    <section className={styles.panel} aria-labelledby="investor-step">
      <h2 id="investor-step" aria-live="polite">{step + 1}. {steps[step]}</h2>
      {step === 0 && <>
        <p>Promised arrival: {state.promisedDate} · Forecast slip: {state.delayDays} days</p>
        <ol className={styles.rows}>{state.milestones.map((entry, index) => <li key={entry.id}><strong>{['Received at origin', 'Depart origin', 'Arrive at destination'][index]}</strong><span><time dateTime={entry.date}>{entry.date}</time> · {entry.kind === 'recorded' ? 'Mock recorded event' : 'Scenario forecast'}</span></li>)}</ol>
        <label className={styles.toggle}><input type="checkbox" checked={changes.booking === true} onChange={(event) => updateEvidence('booking', event.target.checked)} /> Simulate confirming the selected booking</label>
      </>}
      {step === 1 && <>
        <label htmlFor="investor-route">Compare routes</label>
        <select id="investor-route" value={route} onChange={(event) => updateRoute(event.target.value)}>{Object.entries(routes).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
        <p>{usd(state.costs.totalCents)} total · {state.delayDays} days late · {usd(Math.abs(state.comparison.costDelta))} {state.comparison.costDelta > 0 ? 'more' : 'less'} than the other route.</p>
        <label htmlFor="investor-policy">Simulated company policy</label>
        <select id="investor-policy" value={policy} onChange={(event) => { setPolicy(event.target.value); clearDecision(); }}>{Object.entries(policies).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
        <ul className={styles.rows} aria-live="polite"><li>Cost cap: {usd(demoPolicies[policy].maxCents)}<strong>{state.budgetHeadroom < 0 ? `${usd(-state.budgetHeadroom)} over cap` : `${usd(state.budgetHeadroom)} under cap`}</strong></li><li>Maximum slip: {state.policy.maxDays} days<strong>{state.scheduleHeadroom < 0 ? `${-state.scheduleHeadroom} days over tolerance` : 'Within tolerance'}</strong></li></ul>
        <p>Indicative mock cost only; excludes duties, taxes, and insurance. Changing route requires confirming the new booking.</p>
      </>}
      {step === 2 && <>
        <p>Compare the invoice, order, and packing list in units instead of cartons.</p>
        <ul className={styles.rows}>{state.checks.map((check, index) => <li key={check.id}><strong>{['Invoice vs. order', 'Packing list vs. order', 'Packing list vs. invoice'][index]}</strong><span>{check.actual} vs. {check.expected} units · {check.matches ? 'Match' : 'Mismatch'}</span></li>)}</ul>
        <label className={styles.toggle}><input type="checkbox" checked={changes.packing === true} onChange={(event) => updateEvidence('packing', event.target.checked)} /> Simulate correcting packing list to 40 cartons</label>
      </>}
      {step === 3 && <>
        <p role="status">{state.issues.length} open blockers</p>
        {state.issues.length ? <ul className={styles.rows}>{state.issues.map((issue) => <li key={issue.id}><span>{issue.team} · {issue.label}</span><button type="button" className="btn btn-outline" onClick={() => setStep(issue.step)}>Review {steps[issue.step].toLowerCase()}</button></li>)}</ul> : <p>No blockers. A human reviewer still needs to decide.</p>}
      </>}
      {step === 4 && <>
        <p>{state.readyForReview ? 'The case is eligible for a simulated ready decision.' : 'Open blockers mean the reviewer can only place the case on hold.'}</p>
        {canReview ? <form className={styles.form} onSubmit={review}>
          <label htmlFor="investor-decision">Simulated decision</label>
          <select id="investor-decision" value={decision} onChange={(event) => setDecision(event.target.value)}><option value="hold">Hold</option><option value="ready" disabled={!state.readyForReview}>Ready in simulation</option></select>
          <label htmlFor="investor-note">Reason</label>
          <textarea id="investor-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={300} required />
          <button type="submit" className="btn btn-primary">Create demo memo</button>
          {error && <p role="alert">{error}</p>}
        </form> : <p>An admin or reviewer is required to create a mock memo.</p>}
        <div role="status">{memo && <p><strong>{memo.decision === 'ready' ? 'Ready in simulation' : 'On hold'}</strong> · {routes[memo.routeId]} · {policies[memo.policyId]} · {usd(memo.totalCents)} · {memo.delayDays} days late · {memo.openIssues.length ? memo.openIssues.join('; ') : 'No blockers'} · {memo.note}</p>}</div>
        <p>The memo is local to this page and clears if you change the evidence, policy, or route. It does not release a shipment or create an operational approval.</p>
      </>}
      {step < steps.length - 1 ? <button className="btn btn-primary" type="button" onClick={() => setStep(step + 1)}>Next: {steps[step + 1]}</button> : <Link className="btn btn-outline" href="/trade-lab">Explore the full Trade Lab</Link>}
    </section>
  </div>;
}
