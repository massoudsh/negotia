import test from 'node:test';
import assert from 'node:assert/strict';
import { createInvestorMemo, investorCase } from '../src/trade/investor-demo.js';

const fixed = { booking: true, packing: true };
const ready = { role: 'reviewer', decision: 'ready', note: 'Verified demo evidence.' };

test('demo starts with actionable timing, booking and document blockers', () => {
  const state = investorCase('planned', 'standard');
  assert.deepEqual(state.issues.map(({ id, step }) => [id, step]), [['timing', 0], ['booking', 0], ['packing', 2]]);
  assert.equal(state.readyForReview, false);
});

test('faster route saves three days and trades $225 for schedule headroom', () => {
  const state = investorCase('expedited', 'standard', fixed);
  assert.deepEqual(state.comparison, { costDelta: 22_500, daysSaved: 3 });
  assert.equal(state.budgetHeadroom, 1_500);
  assert.equal(state.scheduleHeadroom, 1);
  assert.equal(state.readyForReview, true);
});

test('tighter policy blocks the faster route even when booking and documents are reconciled', () => {
  const state = investorCase('expedited', 'strict', fixed);
  assert.equal(state.budgetHeadroom, -8_500);
  assert.deepEqual(state.issues.map(({ id, step }) => [id, step]), [['budget', 1]]);
  assert.throws(() => createInvestorMemo(state, ready), /Blocking/);
});

test('memo captures a detached scenario snapshot and requires a reviewer', () => {
  const state = investorCase('planned', 'standard', fixed);
  const memo = createInvestorMemo(state, { ...ready, decision: 'hold' });
  assert.deepEqual(memo, {
    decision: 'hold', note: ready.note, routeId: 'planned', policyId: 'standard',
    totalCents: 2_546_000, delayDays: 4, openIssues: ['Forecast exceeds the delay tolerance'],
  });
  state.issues[0].label = 'Changed';
  assert.equal(memo.openIssues[0], 'Forecast exceeds the delay tolerance');
  assert.throws(() => createInvestorMemo(state, { ...ready, role: 'viewer', decision: 'hold' }), /role/);
});

test('unknown policy and route values do not fall back silently', () => {
  assert.throws(() => investorCase('planned', 'constructor'), /policy/);
  assert.throws(() => investorCase('unknown', 'standard'), /route/);
});
