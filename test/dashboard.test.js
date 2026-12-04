import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTradeAlerts, summarizeDashboard } from '../web/lib/dashboard.js';
import { requiredDocuments } from '../src/trade/documents.js';

const now = new Date('2026-10-30T12:00:00Z');
function conversation(id, status, sender, at = '2026-10-27T12:00:00Z') {
  return { id, status, messages: sender ? [{ sender, at }] : [] };
}

test('empty dashboard has zero counts and no invented alerts', () => {
  assert.deepEqual(summarizeDashboard([], [], now), {
    active: 0, serious: 0, awaitingResponse: [], overdue: [], pending: 0, needsAttention: 0,
  });
});

test('dashboard derives counts and overdue alerts from open records', () => {
  const reply = conversation('reply', 'serious', 'contact');
  const overdue = conversation('overdue', 'awaiting_reply', 'company');
  const recent = conversation('recent', 'open', 'company', '2026-10-29T12:00:00Z');
  const closed = conversation('closed', 'closed', 'company');
  const empty = conversation('empty', 'open');
  const result = summarizeDashboard([reply, overdue, recent, closed, empty], [
    { status: 'pending' }, { status: 'approved' }, { status: 'rejected' },
  ], now);
  assert.equal(result.active, 4);
  assert.equal(result.serious, 1);
  assert.equal(result.pending, 1);
  assert.equal(result.needsAttention, 2);
  assert.deepEqual(result.awaitingResponse, [reply]);
  assert.deepEqual(result.overdue, [overdue]);
});

test('follow-up starts at exactly three days and excludes closed incoming messages', () => {
  const record = conversation('due', 'open', 'company');
  assert.equal(summarizeDashboard([record], [], new Date(now.getTime() - 1)).overdue.length, 0);
  assert.equal(summarizeDashboard([record], [], now).overdue.length, 1);
  assert.equal(summarizeDashboard([conversation('closed', 'closed', 'contact')], [], now).needsAttention, 0);
});

test('approval count follows actual decisions, not a fixed badge', () => {
  assert.equal(summarizeDashboard([], [{ status: 'pending' }], now).pending, 1);
  assert.equal(summarizeDashboard([], [{ status: 'approved' }], now).pending, 0);
});

const approval = (id, conversationId, status, type = 'proforma', createdAt = '2026-10-28T12:00:00Z') => ({
  id, status, type, createdAt, payload: { conversationId, incoterm: 'CIF' },
});

test('alert desk sorts the four alert types and excludes closed or not-yet-due messages', () => {
  const deals = [conversation('reply', 'open', 'contact'), conversation('due', 'open', 'company'),
    conversation('recent', 'open', 'company', '2026-10-29T12:00:00Z'), conversation('closed', 'closed', 'contact')];
  const alerts = buildTradeAlerts(deals, [approval('1', 'reply', 'approved'), approval('2', 'closed', 'pending', 'message')], [], now);
  assert.deepEqual(alerts.map(({ kind, id }) => [kind, id]), [
    ['approval', '2'], ['followup', 'due'], ['reply', 'reply'], ['documents', 'reply'],
  ]);
  assert.equal(alerts[1].at, now.toISOString());
});

test('document alerts follow the latest pro forma and clear when all required references are registered', () => {
  const deal = { ...conversation('deal', 'open'), direction: 'import' };
  const approved = approval('old', 'deal', 'approved');
  const pending = approval('new', 'deal', 'pending', 'proforma', '2026-10-29T12:00:00Z');
  const documents = requiredDocuments({ direction: deal.direction, incoterm: 'CIF' })
    .map(({ key }) => ({ conversationId: deal.id, type: key, status: 'registered' }));
  assert.deepEqual(buildTradeAlerts([deal], [pending, approved], [], now).map(({ kind }) => kind), ['approval']);
  assert.deepEqual(buildTradeAlerts([deal], [approved], documents, now), []);
  const rejected = documents.map((document) => document.type === 'insurance_certificate' ? { ...document, status: 'rejected' } : document);
  const alerts = buildTradeAlerts([deal], [approved], rejected, now);
  assert.equal(alerts[0].kind, 'documents');
  assert.deepEqual(alerts[0].missing, [requiredDocuments({ incoterm: 'CIF' }).find(({ key }) => key === 'insurance_certificate').label]);
});

test('alert desk uses oldest first within each category and never invents records', () => {
  assert.deepEqual(buildTradeAlerts([], [], [], now), []);
  const items = [approval('new', 'deal', 'pending'), approval('old', 'deal', 'pending', 'message', '2026-10-24T12:00:00Z')];
  assert.deepEqual(buildTradeAlerts([], items, [], now).map(({ id }) => id), ['old', 'new']);
});
