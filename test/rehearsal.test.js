import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateRehearsal, recordRehearsalReview } from '../src/trade/rehearsal.js';

const run = (scenarioId, routeId = 'planned', changes) => evaluateRehearsal({ scenarioId, routeId, changes });

test('rollover has a fixed recorded milestone and a four-day forecast slip', () => {
  const result = run('rollover');
  assert.equal(result.promisedDate, '2026-12-08');
  assert.deepEqual(result.milestones.map(({ kind, date }) => [kind, date]), [
    ['recorded', '2026-11-30'], ['forecast', '2026-12-07'], ['forecast', '2026-12-12'],
  ]);
  assert.equal(result.delayDays, 4);
});

test('expediting cuts three days at a higher cost and needs a new booking', () => {
  const normal = run('rollover');
  const fast = run('rollover', 'expedited');
  assert.equal(normal.costs.totalCents, 2_546_000);
  assert.equal(normal.costs.deltaCents, 56_000);
  assert.equal(fast.costs.totalCents, 2_568_500);
  assert.equal(fast.costs.deltaCents, 78_500);
  assert.equal(fast.delayDays, 1);
  assert.equal(run('on-track', 'expedited').bookingConfirmed, false);
});

test('packing counts normalize to units and a simulated correction only affects that run', () => {
  const initial = run('rollover');
  assert.deepEqual(initial.checks.map(({ expected, actual, matches }) => [expected, actual, matches]), [
    [480, 480, true], [480, 468, false], [480, 468, false],
  ]);
  assert.ok(run('rollover', 'planned', { packing: true }).checks.every(({ matches }) => matches));
  assert.equal(run('rollover').cartons, 39);
});

test('invoice-only mismatch produces one actionable blocker, not duplicate tasks', () => {
  const result = run('paperwork');
  assert.deepEqual(result.checks.map(({ matches }) => matches), [false, true, false]);
  assert.deepEqual(result.queue.map(({ id }) => id), ['invoice']);
  assert.deepEqual(run('paperwork', 'planned', { invoice: true }).queue, []);
});

test('booking and packing blockers clear independently; delay remains advisory', () => {
  assert.deepEqual(run('rollover').queue.map(({ id }) => id), ['booking', 'packing', 'eta']);
  assert.equal(run('rollover', 'planned', { booking: true }).readyForReview, false);
  const resolved = run('rollover', 'planned', { booking: true, packing: true });
  assert.deepEqual(resolved.queue.map(({ id, blocking }) => [id, blocking]), [['eta', false]]);
  assert.equal(resolved.readyForReview, true);
});

test('human rehearsal decision requires role, a reason, and no blockers for ready', () => {
  const clear = run('on-track');
  const blocked = run('rollover');
  const ready = { role: 'reviewer', decision: 'ready', note: ' Checked booking and documents. ' };
  assert.throws(() => recordRehearsalReview(clear, { ...ready, role: 'viewer' }), /role/);
  assert.throws(() => recordRehearsalReview(blocked, ready), /Blocking/);
  assert.throws(() => recordRehearsalReview(clear, { ...ready, note: '   ' }), /note/);
  assert.throws(() => recordRehearsalReview(clear, { ...ready, note: 'x'.repeat(301) }), /note/);
  assert.deepEqual(recordRehearsalReview(clear, ready), { decision: 'ready', note: 'Checked booking and documents.' });
  assert.deepEqual(recordRehearsalReview(blocked, { role: 'admin', decision: 'hold', note: 'Wait for booking.' }), { decision: 'hold', note: 'Wait for booking.' });
});

test('unknown fixture or route IDs cannot silently fall back', () => {
  assert.throws(() => run('unknown'), RangeError);
  assert.throws(() => run('on-track', 'unknown'), RangeError);
});
