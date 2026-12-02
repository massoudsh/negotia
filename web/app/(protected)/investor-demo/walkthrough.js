'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useCurrentUser } from '../../ui/shell';
import { Badge, Button, Field, Hint, Notice } from '../../ui/primitives';
import { createInvestorMemo, demoPolicies, investorCase } from '../../../../src/trade/investor-demo.js';

const STEPS = ['Shipment timeline', 'Cost and policy', 'Document match', 'Exception desk', 'Reviewer memo'];
const ROUTES = { planned: 'Ocean rebooking', expedited: 'Faster alternative' };
const POLICIES = { standard: 'Standard policy', strict: 'Tighter budget' };
const usd = (cents) => `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function Walkthrough() {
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

  function clear() { setMemo(null); setNote(''); setDecision('hold'); setError(''); }
  function evidence(key, value) { setChanges((current) => ({ ...current, [key]: value })); clear(); }
  function pickRoute(value) { setRoute(value); evidence('booking', false); }
  function reset() { setStep(0); setRoute('planned'); setPolicy('standard'); setChanges({}); clear(); }
  function review(event) {
    event.preventDefault();
    try { setMemo(createInvestorMemo(state, { role: user?.role, decision, note })); setError(''); }
    catch { setError('Enter a review reason of 1–300 characters. Ready requires an authorized reviewer and zero open blockers.'); }
  }

  return <main className="page" dir="ltr" lang="en">
    <header className="hero">
      <p className="eyebrow">Investor demo · fictional data · SIM-042</p>
      <h1 className="hero-title">A shipment missed its vessel.<br />What now?</h1>
      <p className="hero-lead">Guide a 480-unit shipment through five decisions. Nothing here is written to the live workspace and no message, booking, or approval leaves this page.</p>
      <div className="hero-row">
        <Badge status="info">Jebel Ali → Sohar</Badge>
        <Badge>480 units</Badge>
        <Button variant="ghost" size="sm" onClick={reset}>Restart demo</Button>
      </div>
    </header>

    <nav className="section-nav" aria-label="Demo steps">
      {STEPS.map((label, index) => <button key={label} type="button" onClick={() => setStep(index)} aria-current={step === index ? 'step' : undefined} className="small" style={{ fontWeight: 700, color: step === index ? 'var(--accent)' : undefined }}>{index + 1}. {label}</button>)}
    </nav>

    <section className="pane pane-glass" aria-labelledby="step-title">
      <div className="pane-head">
        <div><h2 className="pane-title" id="step-title">{step + 1}. {STEPS[step]}</h2><p className="pane-note">Fictional scenario · no live carrier or customs feed</p></div>
        <Hint label="What this is">A guided product walkthrough using invented data. It demonstrates workflow ideas, not commercial traction or validated savings.</Hint>
      </div>

      {step === 0 && <>
        <p className="small muted">Promised arrival {state.promisedDate} · forecast slip {state.delayDays} days</p>
        <ol className="timeline">{state.milestones.map((entry, index) => <li key={entry.id}>
          <strong>{['Received at origin', 'Depart origin', 'Arrive at destination'][index]}</strong>
          <time>{entry.date}</time>
          <p>{entry.kind === 'recorded' ? 'Mock recorded event' : 'Scenario forecast'}</p>
        </li>)}</ol>
        <label className="check"><input type="checkbox" checked={changes.booking === true} onChange={(event) => evidence('booking', event.target.checked)} /> Simulate confirming the selected booking</label>
      </>}

      {step === 1 && <>
        <Field as="select" label="Compare routes" value={route} onChange={(event) => pickRoute(event.target.value)}>
          {Object.entries(ROUTES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </Field>
        <div className="stat-grid" style={{ marginBlock: '.8rem' }}>
          <article className="stat"><span className="stat-label">Delivered total</span><strong className="stat-value">{usd(state.costs.totalCents)}</strong><span className="stat-note">{state.delayDays} days late</span></article>
          <article className="stat"><span className="stat-label">Compared with the other route</span><strong className="stat-value">{usd(Math.abs(state.comparison.costDelta))}</strong><span className="stat-note">{state.comparison.costDelta > 0 ? 'more' : 'less'} cost · {Math.abs(state.comparison.daysSaved)} days {state.comparison.daysSaved >= 0 ? 'saved' : 'slower'}</span></article>
        </div>
        <Field as="select" label="Simulated company policy" value={policy} onChange={(event) => { setPolicy(event.target.value); clear(); }}>
          {Object.entries(POLICIES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </Field>
        <ul className="plain-list" style={{ marginBlock: '.8rem' }}>
          <li className="row-link" style={{ cursor: 'default' }}><span className="grow"><strong>Cost cap {usd(demoPolicies[policy].maxCents)}</strong><small>{state.budgetHeadroom < 0 ? `${usd(-state.budgetHeadroom)} over cap` : `${usd(state.budgetHeadroom)} under cap`}</small></span></li>
          <li className="row-link" style={{ cursor: 'default' }}><span className="grow"><strong>Maximum slip {state.policy.maxDays} days</strong><small>{state.scheduleHeadroom < 0 ? `${-state.scheduleHeadroom} days over tolerance` : 'Within tolerance'}</small></span></li>
        </ul>
        <p className="small muted">Indicative mock cost only; excludes duties, taxes, and insurance. Changing route requires confirming the new booking.</p>
      </>}

      {step === 2 && <>
        <p className="small muted">Compare the invoice, order, and packing list in units instead of cartons.</p>
        <ul className="plain-list">{state.checks.map((check, index) => <li key={check.id} className="row-link" style={{ cursor: 'default' }}>
          <span className="row-icon" data-tone={check.matches ? 'ok' : 'warn'}>{check.matches ? '✓' : '✕'}</span>
          <span className="grow"><strong>{['Invoice vs. order', 'Packing list vs. order', 'Packing list vs. invoice'][index]}</strong><small>{check.actual} vs. {check.expected} units · {check.matches ? 'Match' : 'Mismatch'}</small></span>
        </li>)}</ul>
        <label className="check" style={{ marginBlockStart: '.5rem' }}><input type="checkbox" checked={changes.packing === true} onChange={(event) => evidence('packing', event.target.checked)} /> Simulate correcting the packing list to 40 cartons</label>
      </>}

      {step === 3 && <>
        <p className="small muted">{state.issues.length} open blockers</p>
        {state.issues.length ? <ul className="plain-list">{state.issues.map((issue) => <li key={issue.id} className="row-link">
          <span className="row-icon" data-tone="warn">!</span>
          <span className="grow"><strong>{issue.label}</strong><small>{issue.team}</small></span>
          <Button variant="ghost" size="sm" onClick={() => setStep(issue.step)}>Review {STEPS[issue.step].toLowerCase()}</Button>
        </li>)}</ul> : <Notice>No blockers. A human reviewer still needs to decide.</Notice>}
      </>}

      {step === 4 && <>
        <p className="small muted">{state.readyForReview ? 'The case is eligible for a simulated ready decision.' : 'Open blockers mean the reviewer can only place the case on hold.'}</p>
        {canReview ? <form onSubmit={review} className="stack">
          <Field as="select" label="Simulated decision" value={decision} onChange={(event) => setDecision(event.target.value)}>
            <option value="hold">Hold</option><option value="ready" disabled={!state.readyForReview}>Ready in simulation</option>
          </Field>
          <Field as="textarea" label="Reason" value={note} onChange={(event) => setNote(event.target.value)} maxLength={300} required />
          <div className="btn-row"><Button type="submit">Create demo memo</Button></div>
          {error && <Notice tone="danger" role="alert">{error}</Notice>}
        </form> : <Notice tone="info">An admin or reviewer is required to create a mock memo.</Notice>}
        {memo && <div className="output" style={{ marginBlockStart: '.8rem' }}>
          <strong>{memo.decision === 'ready' ? 'Ready in simulation' : 'On hold'}</strong>
          <p>{ROUTES[memo.routeId]} · {POLICIES[memo.policyId]} · {usd(memo.totalCents)} · {memo.delayDays} days late</p>
          <p>{memo.openIssues.length ? memo.openIssues.join('; ') : 'No blockers'}</p>
          <p className="small">{memo.note}</p>
        </div>}
        <p className="small muted" style={{ marginBlockStart: '.8rem' }}>The memo is local to this page and clears if you change the evidence, policy, or route. It does not release a shipment or create an operational approval.</p>
      </>}

      <div className="btn-row" style={{ marginBlockStart: '1rem' }}>
        {step > 0 && <Button variant="ghost" onClick={() => setStep(step - 1)}>Back</Button>}
        {step < STEPS.length - 1 ? <Button onClick={() => setStep(step + 1)}>Next: {STEPS[step + 1]}</Button> : <Link href="/trade-lab" className="btn btn-ghost">Explore the full Trade Lab</Link>}
      </div>
    </section>
  </main>;
}
