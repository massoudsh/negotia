import test from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from '../web/node_modules/next/server.js';
import { randomUUID } from 'node:crypto';

process.env.NEGOTIA_DATABASE_PATH = ':memory:';
process.env.NEGOTIA_SEED_DEMO = '1';
const store = await import('../web/lib/store.js');
const { createUser, login } = await import('../src/auth/accounts.js');
const { POST: documentsPost, GET: documentsGet } = await import('../web/app/api/conversations/[id]/documents/route.js');
const { POST: packingPost } = await import('../web/app/api/conversations/[id]/packing-list/route.js');
const { POST: comparePost } = await import('../web/app/api/quotes/compare/route.js');
const { GET: incotermsGet } = await import('../web/app/api/trade/incoterms/route.js');

const password = 'trade-tools-password';
const reviewer = await createUser({ email: `reviewer-${randomUUID()}@trade.test`, name: 'Reviewer', role: 'reviewer', password });
const viewer = await createUser({ email: `viewer-${randomUUID()}@trade.test`, name: 'Viewer', role: 'viewer', password });
const session = await login(reviewer.email, password);
const viewerSession = await login(viewer.email, password);
const exporting = store.listConversations().find((item) => item.direction === 'export');
const context = (id = exporting.id) => ({ params: Promise.resolve({ id }) });

function request(method, body, token, url = 'http://negotia.test/api/test') {
  return new NextRequest(url, {
    method,
    headers: { origin: 'http://negotia.test', ...(token ? { cookie: `negotia_session=${token}` } : {}), 'Content-Type': 'application/json' },
    ...(method === 'GET' ? {} : { body: JSON.stringify(body ?? {}) }),
  });
}

test('document registration is authenticated, validated and audited', async () => {
  assert.equal((await documentsPost(request('POST', {}, null), context())).status, 401);
  assert.equal((await documentsPost(request('POST', { type: 'proforma_invoice', reference: 'X' }, viewerSession.token), context())).status, 403);
  assert.equal((await documentsPost(request('POST', { type: 'not_a_document', reference: 'X' }, session.token), context())).status, 400);
  assert.equal((await documentsPost(request('POST', { type: 'bill_of_lading', reference: '' }, session.token), context())).status, 400);
  assert.equal((await documentsPost(request('POST', { type: 'bill_of_lading', reference: 'BL-1', issuedAt: '2026-13-45' }, session.token), context())).status, 400);

  const created = await documentsPost(request('POST', { type: 'bill_of_lading', reference: 'BL-2026-77', issuedAt: '2026-11-20' }, session.token), context());
  assert.equal(created.status, 201);
  const document = await created.json();
  assert.equal(document.type, 'bill_of_lading');
  assert.equal(document.registeredBy, reviewer.name);
  assert.equal(document.registeredById, reviewer.id);

  const activity = store.getConversation(exporting.id).activity;
  assert.equal(activity.at(-1).type, 'document');
  assert.equal(activity.at(-1).referenceId, document.id);
});

test('document readiness reflects registered documents for the deal', async () => {
  const before = store.getDealDocuments(exporting.id);
  assert.equal(before.readiness.ready, false);
  assert.ok(before.readiness.missing.length > 0);

  for (const item of before.readiness.required) {
    const response = await documentsPost(request('POST', { type: item.key, reference: `REF-${item.key}` }, session.token), context());
    assert.equal(response.status, 201, item.key);
  }
  const after = store.getDealDocuments(exporting.id);
  assert.equal(after.readiness.ready, true);
  assert.equal(after.readiness.missing.length, 0);
  assert.equal(after.documents.length, before.documents.length + before.readiness.required.length);

  const read = await documentsGet(request('GET', null, viewerSession.token), context());
  assert.equal(read.status, 200);
  assert.equal((await read.json()).readiness.ready, true);
});

test('packing list is derived from the approved quantity, never from client input', async () => {
  const importing = store.listConversations().find((item) => item.direction === 'import');
  const { approvalRequest } = store.makeProforma(importing.id, { productCode: importing.productCode, quantity: 10000, unitPrice: 0.55, paymentTerms: 'advance_payment', deliveryDays: 45, destination: 'Bandar Abbas' }, reviewer.id);
  store.decideApproval(approvalRequest.id, 'approved', reviewer.id);

  const response = await packingPost(request('POST', { quantity: 1, unitsPerPackage: 250, netWeightPerUnit: 0.4, grossWeightPerUnit: 0.45, volumePerPackage: 0.12, packageType: 'carton' }, session.token), context(importing.id));
  assert.equal(response.status, 201);
  const list = await response.json();
  assert.equal(list.quantity, 10000, 'client quantity must not override the approved order');
  assert.equal(list.packages, 40);
  assert.equal(list.grossWeight, 4500);

  assert.equal((await packingPost(request('POST', { unitsPerPackage: 0 }, session.token), context(importing.id))).status, 400);
  assert.equal((await packingPost(request('POST', { unitsPerPackage: 250 }, viewerSession.token), context(importing.id))).status, 403);
});

test('packing list refuses deals without a confirmed quantity', () => {
  const empty = store.listConversations().find((item) => item.direction === 'export' && item.id !== exporting.id && !item.costEstimate);
  assert.throws(() => store.savePackingList(empty.id, { unitsPerPackage: 10 }, reviewer.id), /مقدار تأییدشده/);
});

test('quote comparison endpoint is session-protected and returns ranked delivered totals', async () => {
  assert.equal((await comparePost(request('POST', { quotes: [] }, null))).status, 401);
  assert.equal((await comparePost(request('POST', { quotes: [] }, viewerSession.token))).status, 403);
  const response = await comparePost(request('POST', {
    quotes: [
      { supplier: 'EXW Cheap', incoterm: 'EXW', unitPrice: 9, quantity: 100, freight: 400, insurance: 100, importClearance: 200 },
      { supplier: 'CIF Direct', incoterm: 'CIF', unitPrice: 11, quantity: 100, importClearance: 200 },
    ],
  }, session.token));
  assert.equal(response.status, 200);
  const { quotes } = await response.json();
  assert.equal(quotes[0].supplier, 'CIF Direct');
  assert.equal(quotes[1].difference, 300);
  assert.equal((await comparePost(request('POST', { quotes: [{ supplier: '', unitPrice: 1, quantity: 1 }] }, session.token))).status, 400);
});

test('incoterm reference data is readable by any signed-in role', async () => {
  assert.equal((await incotermsGet(request('GET', null, null))).status, 401);
  const response = await incotermsGet(request('GET', null, viewerSession.token));
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.incoterms.length, 11);
  const cif = body.incoterms.find((item) => item.key === 'CIF');
  assert.deepEqual(cif.buyerPays, ['importClearance']);
  assert.equal(body.costLabels.mainCarriage, 'کرایه حمل اصلی');
});

test('compliance review never reports clearance and flags missing terms', () => {
  const review = store.getComplianceReview(exporting.id, { paymentTerms: 'credit_90' });
  assert.ok(review.signals.some((signal) => signal.code === 'incoterm_missing'));
  assert.equal(review.requiresHumanReview, true);
  assert.match(review.screening.note, /جایگزین غربالگری/);
  assert.equal(review.screening.status, 'ready_for_screening');
});

test('demo documents are seeded and visible through the read model', () => {
  const importing = store.listConversations().find((item) => item.direction === 'import');
  const { documents, readiness } = store.getDealDocuments(importing.id);
  assert.ok(documents.length >= 3);
  assert.ok(readiness.present.length > 0);
});
