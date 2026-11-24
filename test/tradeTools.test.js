import test from 'node:test';
import assert from 'node:assert/strict';
import { INCOTERMS, allocateByIncoterm, buyerCostLines, DEFAULT_INCOTERM } from '../src/trade/incoterms.js';
import { compareQuotes, evaluateQuote } from '../src/trade/quote-comparison.js';
import { buildPackingList } from '../src/trade/packing-list.js';
import { documentReadiness, requiredDocuments } from '../src/trade/documents.js';
import { reviewSignals, screenParty } from '../src/trade/compliance.js';
import { DOCUMENT_TYPES, suggestHsGroup } from '../src/trade/reference.js';

const costs = { freight: 1000, insurance: 200, importClearance: 500, exportClearance: 150 };

test('incoterms allocate each ancillary cost to exactly one side', () => {
  for (const key of Object.keys(INCOTERMS)) {
    const allocation = allocateByIncoterm(key, costs);
    for (const line of ['exportClearance', 'mainCarriage', 'insurance', 'importClearance']) {
      const inAdded = Object.hasOwn(allocation.added, line);
      const inIncluded = Object.hasOwn(allocation.included, line);
      assert.equal(inAdded !== inIncluded, true, `${key}/${line} must be counted exactly once`);
    }
  }
  assert.deepEqual(buyerCostLines('CIF'), ['importClearance']);
  assert.deepEqual(buyerCostLines('EXW'), ['exportClearance', 'mainCarriage', 'insurance', 'importClearance']);
  assert.equal(allocateByIncoterm('CIF', costs).ancillaryTotal, 500);
  assert.equal(allocateByIncoterm('FOB', costs).ancillaryTotal, 1700);
  assert.equal(allocateByIncoterm('DDP', costs).ancillaryTotal, 0);
  assert.equal(DEFAULT_INCOTERM, 'FOB');
});

test('incoterm allocation rejects unknown terms and invalid costs', () => {
  assert.throws(() => allocateByIncoterm('XYZ', {}), /پشتیبانی/);
  assert.throws(() => allocateByIncoterm('FOB', { freight: -1 }));
  assert.throws(() => allocateByIncoterm('FOB', { freight: Number.NaN }));
});

test('supplier quotes are compared on delivered total, not unit price', () => {
  const ranked = compareQuotes([
    { supplier: 'Cheap EXW', incoterm: 'EXW', unitPrice: 9, quantity: 100, freight: 400, insurance: 100, importClearance: 200, leadTimeDays: 40 },
    { supplier: 'CIF option', incoterm: 'CIF', unitPrice: 11, quantity: 100, importClearance: 200, leadTimeDays: 30 },
  ]);
  assert.equal(ranked[0].supplier, 'CIF option');
  assert.equal(ranked[0].total, 1300);
  assert.equal(ranked[1].total, 1600);
  assert.equal(ranked[1].difference, 300);
  assert.equal(ranked[0].isCheapest, true);
  assert.equal(ranked[0].rank, 1);
});

test('quote comparison validates inputs and flags MOQ shortfalls', () => {
  assert.throws(() => compareQuotes([]), /حداقل یک/);
  assert.throws(() => compareQuotes([{ supplier: 'x', unitPrice: 0, quantity: 10 }]), /مثبت/);
  assert.throws(() => compareQuotes(Array.from({ length: 21 }, () => ({ supplier: 's', unitPrice: 1, quantity: 1 }))), /۲۰/);
  const [row] = compareQuotes([{ supplier: 'MOQ 500', unitPrice: 2, quantity: 400, moq: 500 }]);
  assert.equal(row.meetsMoq, false);
  assert.equal(evaluateQuote({ supplier: 'a', unitPrice: 2, quantity: 10 }).incoterm, 'FOB');
});

test('packing list derives packages and weights from the approved quantity', () => {
  const list = buildPackingList({ productCode: 'PKG-BOX-STD', quantity: 10000, unitsPerPackage: 250, netWeightPerUnit: 0.4, grossWeightPerUnit: 0.45, volumePerPackage: 0.12, packageType: 'carton' });
  assert.equal(list.packages, 40);
  assert.equal(list.partialLastPackage, false);
  assert.equal(list.netWeight, 4000);
  assert.equal(list.grossWeight, 4500);
  assert.equal(list.volume, 4.8);
  const partial = buildPackingList({ productCode: 'X', quantity: 101, unitsPerPackage: 50 });
  assert.equal(partial.packages, 3);
  assert.equal(partial.unitsInLastPackage, 1);
  assert.equal(partial.partialLastPackage, true);
});

test('packing list rejects impossible weights and bad input', () => {
  assert.throws(() => buildPackingList({ productCode: 'X', quantity: 10, unitsPerPackage: 0 }), /صحیح مثبت/);
  assert.throws(() => buildPackingList({ productCode: 'X', quantity: 0, unitsPerPackage: 1 }), /مثبت/);
  assert.throws(() => buildPackingList({ productCode: 'X', quantity: 10, unitsPerPackage: 1, netWeightPerUnit: 2, grossWeightPerUnit: 1 }), /کمتر از وزن خالص/);
  assert.throws(() => buildPackingList(null), /معتبر نیست/);
});

test('document readiness is computed from registered documents only', () => {
  const exportDeal = { direction: 'export', paymentTerms: 'lc' };
  const required = requiredDocuments(exportDeal).map((item) => item.key);
  assert.ok(required.includes('bill_of_lading'));
  assert.ok(required.includes('payment_evidence'));

  const empty = documentReadiness(exportDeal, []);
  assert.equal(empty.ready, false);
  assert.equal(empty.readyCount, 0);

  const complete = documentReadiness(exportDeal, required.map((type) => ({ type, status: 'registered' })));
  assert.equal(complete.ready, true);
  assert.equal(complete.missing.length, 0);

  const rejected = documentReadiness(exportDeal, required.map((type) => ({ type, status: 'rejected' })));
  assert.equal(rejected.ready, false);
});

test('import and CIF deals require the customs and insurance documents', () => {
  const keys = requiredDocuments({ direction: 'import', incoterm: 'CIF', paymentTerms: 'advance_payment' }).map((item) => item.key);
  assert.ok(keys.includes('customs_declaration'));
  assert.ok(keys.includes('insurance_certificate'));
  assert.ok(!keys.includes('certificate_of_origin'));
  assert.ok(DOCUMENT_TYPES.length >= 10);
});

test('party screening reports structure problems without claiming clearance', () => {
  const incomplete = screenParty({ name: '', country: 'UAE' });
  assert.equal(incomplete.status, 'incomplete');
  assert.equal(incomplete.problems.some((problem) => problem.field === 'name'), true);
  assert.equal(incomplete.problems.some((problem) => problem.field === 'country'), true);

  const flagged = screenParty({ id: 'c1', name: 'Baltic Tools', company: 'Baltic Tools OÜ', country: 'RU' }, { sensitiveCountries: ['RU'] });
  assert.equal(flagged.status, 'needs_review');
  assert.deepEqual(flagged.flags, ['country_under_company_policy']);
  assert.match(flagged.note, /بررسی انسانی/);

  const ready = screenParty({ id: 'c2', name: 'Anadolu', company: 'Anadolu Gıda', country: 'TR' }, { sensitiveCountries: ['RU'] });
  assert.equal(ready.status, 'ready_for_screening');
});

test('review signals escalate missing terms and sensitive parties', () => {
  const party = { id: 'c1', name: 'Ningbo', company: 'Ningbo Packaging', country: 'CN' };
  const missing = reviewSignals({ paymentTerms: 'credit_90' }, party, {});
  assert.equal(missing.requiresHumanReview, true);
  assert.ok(missing.signals.map((signal) => signal.code).includes('incoterm_missing'));
  assert.ok(missing.signals.map((signal) => signal.code).includes('payment_risk'));

  const clean = reviewSignals({ incoterm: 'FOB', paymentTerms: 'lc', unitPrice: 10, quantity: 10 }, party, {});
  assert.equal(clean.requiresHumanReview, false);
});

test('HS grouping is a suggestion and never insists on a match', () => {
  assert.equal(suggestHsGroup({ code: 'PISTACHIO-500G' }), '0802');
  assert.equal(suggestHsGroup({ code: 'SAFFRON-1G' }), '0910');
  assert.equal(suggestHsGroup({ code: 'PKG-BOX-STD' }), '4819');
  assert.equal(suggestHsGroup({ code: 'UNKNOWN-ITEM' }), null);
  assert.equal(suggestHsGroup(null), null);
});
