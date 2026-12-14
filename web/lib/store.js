import fs from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { snapshotLandedCost } from '../../src/proforma/landed-cost.js';
import {
  createContact,
  createProduct,
  createConversation,
  createMessage,
} from '../../src/models/index.js';
import { summarizeConversation } from '../../src/negotiation/summarize.js';
import { draftReply } from '../../src/negotiation/draftReply.js';
import { buildAgentBrief, createNegotiationPlan, getDealReadiness } from '../../src/negotiation/agent-tools.js';
import { scheduleFollowUp } from '../../src/followup/scheduler.js';
import { checkOffer } from '../../src/policy/guardrails.js';
import { prepareProforma } from '../../src/proforma/prepare.js';
import { approve, reject, createApprovalRequest } from '../../src/approval/checkpoint.js';
import { buildPackingList } from '../../src/trade/packing-list.js';
import { documentReadiness } from '../../src/trade/documents.js';
import { buildTradeAlerts, latestProformasByDeal } from './dashboard.js';
import { compareQuotes } from '../../src/trade/quote-comparison.js';
import { reviewSignals } from '../../src/trade/compliance.js';
import { isDocumentType } from '../../src/trade/reference.js';

import { initializeWorkspace, readWorkspace, updateWorkspace, database } from '../../src/storage/database.js';
import { reviewer } from '../../src/auth/accounts.js';

// Read the policy with a plain path: webpack rewrites new URL(..., import.meta.url)
// literals into build assets, which breaks the server bundle.
const policyPath = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'config', 'policy.example.json');
const policy = JSON.parse(fs.readFileSync(policyPath, 'utf8'));

// Bumping this refreshes sample workspaces once; real workspaces are never touched.
const DEMO_SEED_VERSION = 3;
const DEMO_OFF = new Set(['0', 'false', 'off', 'no']);
const LEGACY_DEMO_EMAILS = new Set([
  'ahmed@farsitrading.ae', 'elena@baltictools.ru', 'mert@anadolugida.com.tr',
  'li.wei@ningbopack.cn', 'sara@gulfretail.ae',
]);

initializeWorkspace(() => (isDemoMode() ? seed() : emptyWorkspace()));
if (isDemoMode()) refreshDemoWorkspace();

function emptyWorkspace() {
  return { contacts: [], products: [], conversations: [], approvals: [], documents: [] };
}

// Demo mode is on by default so a fresh checkout opens on a realistic sample
// workspace. Set NEGOTIA_DEMO_MODE=0 (or false/off/no) for a clean workspace.
// The legacy NEGOTIA_SEED_DEMO flag is still honoured, and a build never seeds.
export function isDemoMode(env = process.env) {
  if (env.NEXT_PHASE === 'phase-production-build') return false;
  const flag = env.NEGOTIA_DEMO_MODE ?? env.NEGOTIA_SEED_DEMO;
  if (flag === undefined || String(flag).trim() === '') return true;
  return !DEMO_OFF.has(String(flag).trim().toLowerCase());
}

function refreshDemoWorkspace() {
  const workspace = readWorkspace();
  const version = workspace.demoSeedVersion;
  const contacts = workspace.contacts ?? [];
  const legacy = version == null
    && contacts.length > 0 && contacts.length <= LEGACY_DEMO_EMAILS.size
    && contacts.every((contact) => LEGACY_DEMO_EMAILS.has(contact.email))
    && (workspace.conversations ?? []).length <= LEGACY_DEMO_EMAILS.size;
  const stale = Number.isInteger(version) && version < DEMO_SEED_VERSION;
  if (!legacy && !stale) return;
  updateWorkspace((store) => {
    for (const key of Object.keys(store)) delete store[key];
    Object.assign(store, seed());
  });
}

function seed() {
  const now = Date.now();
  const at = (days, hours = 0) => new Date(now - days * 86400000 - hours * 3600000).toISOString();
  const date = (days) => at(days).slice(0, 10);

  const buyerAe = createContact({ name: 'Ahmed Al-Farsi', email: 'ahmed@farsitrading.ae', company: 'Al-Farsi Trading LLC', country: 'AE', role: 'buyer' });
  const supplierEe = createContact({ name: 'Elena Petrova', email: 'elena@baltictools.ee', company: 'Baltic Tools OÜ', country: 'EE', role: 'supplier' });
  const buyerTr = createContact({ name: 'Mert Yılmaz', email: 'mert@anadolugida.com.tr', company: 'Anadolu Gıda A.Ş.', country: 'TR', role: 'buyer' });
  const supplierCn = createContact({ name: 'Li Wei', email: 'li.wei@ningbopack.cn', company: 'Ningbo Packaging Co.', country: 'CN', role: 'supplier' });
  const buyerGulf = createContact({ name: 'Sara Haddad', email: 'sara@gulfretail.ae', company: 'Gulf Retail Group', country: 'AE', role: 'buyer' });
  const buyerDe = createContact({ name: 'Omid Karimi', email: 'o.karimi@zarrinnuts.de', company: 'Zarrin Nuts GmbH', country: 'DE', role: 'buyer' });
  const buyerIq = createContact({ name: 'Yusuf Al-Samarrai', email: 'yusuf@baghdadfresh.iq', company: 'Baghdad Fresh Markets', country: 'IQ', role: 'buyer' });
  const buyerFresh = createContact({ name: 'Noura Al-Mansoori', email: 'noura@emiratesfresh.ae', company: 'Emirates Fresh Foods LLC', country: 'AE', role: 'buyer' });

  const pistachio = createProduct({ code: 'PISTACHIO-500G', name: 'Pistachio Kernels 500g', unit: 'carton' });
  const carton = createProduct({ code: 'PKG-BOX-STD', name: 'Standard Export Carton', unit: 'pcs' });
  const saffron = createProduct({ code: 'SAFFRON-1G', name: 'Saffron 1g Jar', unit: 'jar' });
  const dates = createProduct({ code: 'DATES-MAZAFATI-5KG', name: 'Mazafati Dates 5kg', unit: 'box' });
  const pistachioBulk = createProduct({ code: 'PISTACHIO-10KG', name: 'Pistachio Kernels 10kg', unit: 'carton' });
  const raisin = createProduct({ code: 'RAISIN-1KG', name: 'Green Raisin 1kg', unit: 'carton' });

  // 1) Export deal in negotiation, waiting on a human decision for the pro forma.
  const exportAe = createConversation({ contactId: buyerAe.id, productCode: pistachio.code, direction: 'export' });
  pushMessage(exportAe, { sender: 'contact', text: 'Hello, this is Ahmed from Al-Farsi Trading. We need 2,000 cartons of 500g pistachio kernels, grade A, for our Dubai retail chain. Please quote CIF Jebel Ali.', at: at(6) });
  pushMessage(exportAe, { sender: 'company', text: 'Thank you, Ahmed. For 2,000 cartons we can offer USD 5.20 per carton CIF Jebel Ali, subject to LC at sight and shipment within 30 days of order confirmation.', at: at(5) });
  pushMessage(exportAe, { sender: 'contact', text: 'That works for us. Please issue the pro forma so we can open the LC with Emirates NBD.', at: at(2) });
  pushMessage(exportAe, { sender: 'company', text: 'The pro forma is being prepared for internal approval. We will share it before Thursday and keep the same price and lead time.', at: at(1) });
  exportAe.status = 'serious';
  exportAe.activity = [
    { id: randomUUID(), at: at(6), actor: 'Demo Operator', actorId: 'demo', type: 'note', text: 'Buyer confirmed grade A and Jebel Ali as the destination port.' },
  ];

  // 2) Import deal with a landed-cost estimate, an approved pro forma and missing shipping documents.
  const importEe = createConversation({ contactId: supplierEe.id, productCode: carton.code, direction: 'import' });
  pushMessage(importEe, { sender: 'contact', text: 'We can supply standard export cartons, MOQ 10,000 pcs. Our current price is USD 0.58 per piece for delivery within 50 days.', at: at(9) });
  pushMessage(importEe, { sender: 'company', text: 'We need 10,000 pieces. Can you improve the price to USD 0.55 and confirm a 45-day lead time to Bandar Abbas?', at: at(8) });
  pushMessage(importEe, { sender: 'contact', text: 'Agreed: USD 0.55 per piece, 10,000 pcs, 45 days. Payment by advance transfer as before.', at: at(7) });
  pushMessage(importEe, { sender: 'company', text: 'Confirmed. We are preparing the pro forma and will register the bill of lading and customs declaration once the deposit is cleared.', at: at(6) });
  importEe.status = 'open';
  const estimate = {
    ...snapshotLandedCost({
      quantity: 10000,
      unitPrice: 0.55,
      currency: 'USD',
      freight: { amount: 1800, currency: 'USD' },
      insurance: { amount: 120, currency: 'USD' },
      customsCost: 450000000,
      otherCost: 25000000,
      rates: { USD: 920000 },
    }),
    id: randomUUID(),
    conversationId: importEe.id,
    productCode: carton.code,
    createdAt: at(5),
  };
  importEe.costEstimate = estimate;

  // 3) Export deal waiting on the buyer; the company reply is four days old.
  const exportTr = createConversation({ contactId: buyerTr.id, productCode: saffron.code, direction: 'export' });
  pushMessage(exportTr, { sender: 'contact', text: 'We would like 300 jars of saffron 1g for our retail chain. What is your best price and payment terms?', at: at(8) });
  pushMessage(exportTr, { sender: 'company', text: 'Our price is USD 6.40 per jar for 300 jars, FOB Bandar Abbas. We can accept a 30-day credit or LC at sight; 90-day credit is outside our standard terms.', at: at(4) });
  exportTr.status = 'awaiting_reply';

  // 4) Import inquiry from China that still needs a reply.
  const importCn = createConversation({ contactId: supplierCn.id, productCode: dates.code, direction: 'import' });
  pushMessage(importCn, { sender: 'contact', text: 'We can offer Mazafati dates 5kg boxes at USD 11.20 per box, MOQ 500 boxes, shipment from Ningbo within 25 days.', at: at(2) });
  importCn.status = 'open';

  // 5) German buyer asking for bulk pistachio; a draft reply is waiting for review.
  const exportDe = createConversation({ contactId: buyerDe.id, productCode: pistachioBulk.code, direction: 'export' });
  pushMessage(exportDe, { sender: 'contact', text: 'Guten Tag, we are interested in 600 cartons of 10kg pistachio kernels for the Hamburg market. Could you send your CIF Hamburg price and a sample schedule?', at: at(4) });
  pushMessage(exportDe, { sender: 'company', text: 'Thank you for your interest. We are checking stock for 600 cartons and will confirm the CIF Hamburg price this week.', at: at(3) });
  pushMessage(exportDe, { sender: 'contact', text: 'Thank you. Please also confirm the sample lead time and whether the price can be held for 30 days.', at: at(2) });
  exportDe.status = 'serious';

  // 6) Iraqi distributor with an overdue follow-up.
  const exportIq = createConversation({ contactId: buyerIq.id, productCode: dates.code, direction: 'export' });
  pushMessage(exportIq, { sender: 'contact', text: 'We need 800 boxes of Mazafati dates 5kg for the Baghdad market. Please send your best CFR Umm Qasr price.', at: at(9) });
  pushMessage(exportIq, { sender: 'company', text: 'Our CFR Umm Qasr price is USD 9.80 per box for 800 boxes, with shipment within 21 days. Please confirm the quantity so we can reserve capacity.', at: at(5) });
  exportIq.status = 'open';

  // 7) Fresh raisin inquiry with a recent reply; nothing is overdue yet.
  const exportRaisin = createConversation({ contactId: buyerFresh.id, productCode: raisin.code, direction: 'export' });
  pushMessage(exportRaisin, { sender: 'contact', text: 'Please quote 1,500 cartons of green raisin 1kg, FOB Bandar Abbas, for our Dubai stores.', at: at(2) });
  pushMessage(exportRaisin, { sender: 'company', text: 'For 1,500 cartons we can offer USD 3.10 per carton FOB Bandar Abbas, shipment within 18 days. Samples can leave next week.', at: at(1) });
  exportRaisin.status = 'awaiting_reply';

  // 8) Closed deal kept for history.
  const closedGulf = createConversation({ contactId: buyerGulf.id, productCode: pistachio.code, direction: 'export' });
  pushMessage(closedGulf, { sender: 'contact', text: 'Thanks, the samples arrived and the quality is good.', at: at(20) });
  pushMessage(closedGulf, { sender: 'company', text: 'Glad to hear it. We will keep this file open for your next season order.', at: at(19) });
  closedGulf.status = 'closed';

  const approvals = [];

  const pending = prepareProforma(exportAe, { productCode: pistachio.code, quantity: 2000, unitPrice: 5.2, paymentTerms: 'lc', deliveryDays: 30, destination: 'Jebel Ali' }, policy).approvalRequest;
  pending.createdAt = at(1);
  approvals.push(pending);

  const approved = prepareProforma(importEe, { productCode: carton.code, quantity: 10000, unitPrice: 0.55, paymentTerms: 'advance_payment', deliveryDays: 45, destination: 'Bandar Abbas' }, policy, { costEstimate: estimate }).approvalRequest;
  approved.createdAt = at(5);
  approvals.push(approve(approved, 'Demo Operator'));

  const rejected = prepareProforma(exportTr, { productCode: saffron.code, quantity: 300, unitPrice: 6.4, paymentTerms: 'credit_90', deliveryDays: 21, destination: 'Istanbul' }, policy).approvalRequest;
  rejected.createdAt = at(3);
  approvals.push(reject(rejected, 'Demo Operator', 'شرایط پرداخت ۹۰ روزه خارج از سیاست شرکت است.'))

  const draft = createApprovalRequest({
    type: 'message',
    payload: {
      conversationId: exportDe.id,
      recipient: buyerDe.email,
      requestedBy: 'demo',
      origin: 'assistant-draft-reviewed',
      sourceMessageIds: exportDe.messages.map((message) => message.id),
      originalText: 'Thank you for your interest. We are checking stock for 600 cartons and will confirm the CIF Hamburg price this week.\n\nBest regards,\nNegotia Trade Desk',
      text: 'Dear Mr. Karimi,\n\nThank you for your inquiry. We can offer 600 cartons of 10kg pistachio kernels at EUR 92 per carton CIF Hamburg, with shipment within 28 days of order confirmation. Samples can be dispatched next week.\n\nPlease confirm the quantity and we will prepare the pro forma for your review.\n\nBest regards,\nNegotia Trade Desk',
    },
  });
  draft.createdAt = at(1);
  approvals.push(draft);

  exportAe.activity.push({ id: randomUUID(), at: at(1), actor: 'Demo Operator', actorId: 'demo', type: 'proforma', text: 'پیش‌فاکتور برای بررسی ثبت شد.', referenceId: pending.id });
  importEe.activity = [
    { id: randomUUID(), at: at(5), actor: 'Demo Operator', actorId: 'demo', type: 'cost-estimate', text: 'نسخه جدید برآورد بهای تمام‌شده ذخیره شد.', referenceId: estimate.id },
    { id: randomUUID(), at: at(5), actor: 'Demo Operator', actorId: 'demo', type: 'approval', text: 'درخواست تأیید شد؛ ارسال خارجی انجام نشده است.', referenceId: approved.id },
  ];
  exportTr.activity = [
    { id: randomUUID(), at: at(3), actor: 'Demo Operator', actorId: 'demo', type: 'approval', text: 'درخواست رد شد.', referenceId: rejected.id },
  ];
  exportDe.activity = [
    { id: randomUUID(), at: at(1), actor: 'Demo Operator', actorId: 'demo', type: 'draft-review', text: 'پیش‌نویس برای تأیید ثبت شد؛ هیچ پیامی ارسال نشده است.', referenceId: draft.id },
  ];

  const documents = [
    { id: randomUUID(), conversationId: importEe.id, type: 'proforma_invoice', reference: 'PI-BT-2026-0041', issuedAt: date(5), status: 'registered', registeredBy: 'Demo Operator', registeredById: 'demo', createdAt: at(5) },
    { id: randomUUID(), conversationId: importEe.id, type: 'commercial_invoice', reference: 'INV-BT-2026-0041', issuedAt: date(4), status: 'registered', registeredBy: 'Demo Operator', registeredById: 'demo', createdAt: at(4) },
    { id: randomUUID(), conversationId: importEe.id, type: 'packing_list', reference: 'PL-BT-2026-0041', issuedAt: date(4), status: 'registered', registeredBy: 'Demo Operator', registeredById: 'demo', createdAt: at(4) },
    { id: randomUUID(), conversationId: exportAe.id, type: 'proforma_invoice', reference: 'PI-AF-2026-0107', issuedAt: date(1), status: 'registered', registeredBy: 'Demo Operator', registeredById: 'demo', createdAt: at(1) },
    { id: randomUUID(), conversationId: exportDe.id, type: 'packing_list', reference: 'PL-ZN-2026-0012', issuedAt: date(2), status: 'registered', registeredBy: 'Demo Operator', registeredById: 'demo', createdAt: at(2) },
  ];

  return {
    demoSeedVersion: DEMO_SEED_VERSION,
    contacts: [buyerAe, supplierEe, buyerTr, supplierCn, buyerGulf, buyerDe, buyerIq, buyerFresh],
    products: [pistachio, carton, saffron, dates, pistachioBulk, raisin],
    conversations: [exportAe, importEe, exportTr, importCn, exportDe, exportIq, exportRaisin, closedGulf],
    approvals,
    documents,
  };
}

function pushMessage(conversation, { sender, text, channel = 'email', at }) {
  const message = createMessage({ conversationId: conversation.id, channel, sender, text, at });
  conversation.messages.push(message);
  conversation.lastMessageAt = message.at;
  return message;
}

export function getDashboardRecords() {
  const store = readWorkspace();
  const conversations = store.conversations.map((conversation) => withContact(conversation, store));
  const alerts = buildTradeAlerts(conversations, store.approvals, store.documents ?? []);
  return { conversations, alerts, refreshedAt: new Date().toISOString() };
}

export function listConversations() {
  const store = readWorkspace();
  return store.conversations.map((conversation) => withContact(conversation, store));
}

export function getConversation(id) {
  const store = readWorkspace();
  const conversation = store.conversations.find((c) => c.id === id);
  return conversation ? withContact(conversation, store) : null;
}

function withContact(conversation, store) {
  return { ...conversation, contact: store.contacts.find((c) => c.id === conversation.contactId) ?? null };
}

export function addMessage(conversationId, { sender, text, channel = 'email' }, actorId) {
  return updateWorkspace((store) => {
    const conversation = store.conversations.find((c) => c.id === conversationId);
    if (!conversation) throw new Error('مکالمه پیدا نشد');
    const message = pushMessage(conversation, { sender, text, channel });
    if (actorId) { const actor = reviewer(actorId); message.recordedBy = actor.id; message.recordedByName = actor.name; }
    if (conversation.status === 'closed') conversation.status = 'open';
    return message;
  });
}

export function summarize(conversationId) {
  const conversation = getConversation(conversationId);
  if (!conversation) throw new Error('مکالمه پیدا نشد');
  return summarizeConversation(conversation);
}

export function draft(conversationId) {
  const conversation = getConversation(conversationId);
  if (!conversation) throw new Error('مکالمه پیدا نشد');
  const summary = summarizeConversation(conversation);
  return { summary, draft: draftReply(conversation, summary) };
}

export function followUp(conversationId) {
  const conversation = getConversation(conversationId);
  if (!conversation) throw new Error('مکالمه پیدا نشد');
  return scheduleFollowUp(conversation);
}

function getAgentConversation(conversationId) {
  const conversation = getConversation(conversationId);
  if (!conversation) throw new Error('مکالمه پیدا نشد');
  return conversation;
}

export function getAgentBrief(conversationId) {
  return buildAgentBrief(getAgentConversation(conversationId), policy);
}

export function getDealReadinessForConversation(conversationId) {
  return getDealReadiness(getAgentConversation(conversationId), policy);
}

export function getNegotiationPlan(conversationId) {
  return createNegotiationPlan(getAgentConversation(conversationId), policy);
}

export function checkOfferPreview(offer) {
  return checkOffer(offer, policy);
}

export function saveCostEstimate(conversationId, input, actorId) {
  return updateWorkspace((store) => {
    const conversation = store.conversations.find((c) => c.id === conversationId);
    if (!conversation) throw new Error('مکالمه پیدا نشد');
    if (conversation.direction !== 'import') throw new Error('برآورد واردات فقط به پرونده وارداتی متصل می‌شود.');
    const estimate = { ...snapshotLandedCost(input), id: randomUUID(), conversationId, productCode: conversation.productCode, createdAt: new Date().toISOString() };
    conversation.costEstimate = estimate;
    if (actorId) { const actor = reviewer(actorId); (conversation.activity ??= []).push({ id: randomUUID(), at: estimate.createdAt, actor: actor.name, actorId, type: 'cost-estimate', text: 'نسخه جدید برآورد بهای تمام‌شده ذخیره شد.', referenceId: estimate.id }); }
    return estimate;
  });
}

export function makeProforma(conversationId, offer, actorId) {
  return updateWorkspace((store) => {
    const conversation = store.conversations.find((c) => c.id === conversationId);
    if (!conversation) throw new Error('مکالمه پیدا نشد');
    let costEstimate;
    if (offer.costEstimateId) {
      costEstimate = conversation.costEstimate;
      if (!costEstimate || costEstimate.id !== offer.costEstimateId) throw new Error('برآورد تغییر کرده یا موجود نیست؛ پرونده را تازه‌سازی کنید.');
    }
    const result = prepareProforma(conversation, offer, policy, { costEstimate });
    store.approvals.push(result.approvalRequest);
    if (actorId) { const actor = reviewer(actorId); (conversation.activity ??= []).push({ id: randomUUID(), at: result.approvalRequest.createdAt, actor: actor.name, actorId, type: 'proforma', text: 'پیش‌فاکتور برای بررسی ثبت شد.', referenceId: result.approvalRequest.id }); }
    return result;
  });
}

export function listApprovals() {
  return readWorkspace().approvals.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export function decideApproval(id, decision, approverId, reason) {
  return updateWorkspace((store) => {
    reviewer(approverId);
    if (!['approved', 'rejected'].includes(decision)) throw new Error('تصمیم معتبر نیست.');
    const idx = store.approvals.findIndex((a) => a.id === id);
    if (idx === -1) throw new Error('درخواست تأیید پیدا نشد');
    const current = store.approvals[idx];
    if (current.status !== 'pending') throw new Error('این درخواست قبلاً بررسی شده است.');
    const updated = decision === 'approved' ? approve(current, approverId) : reject(current, approverId, reason ?? 'رد شده از داشبورد');
    store.approvals[idx] = updated;
    const conversation = store.conversations.find(item => item.id === current.payload.conversationId);
    if (conversation) (conversation.activity ??= []).push({ id: randomUUID(), at: updated.decidedAt, actor: reviewer(approverId).name, actorId: approverId, type: 'approval', text: decision === 'approved' ? 'درخواست تأیید شد؛ ارسال خارجی انجام نشده است.' : 'درخواست رد شد.', referenceId: id });
    return updated;
  });
}

export function getPolicy() {
  return policy;
}

export function requestMessageApproval(conversationId, { text, originalText }, actorId) {
  const actor = reviewer(actorId);
  if (typeof text !== 'string' || !text.trim() || text.length > 20000 || typeof originalText !== 'string' || originalText.length > 20000) throw new Error('متن پیش‌نویس معتبر نیست.');
  return updateWorkspace((store) => {
    const conversation = store.conversations.find(item => item.id === conversationId);
    if (!conversation) throw new Error('مکالمه پیدا نشد');
    const contact = store.contacts.find(item => item.id === conversation.contactId);
    const request = createApprovalRequest({ type: 'message', payload: { conversationId, text: text.trim(), originalText, recipient: contact?.email ?? '', requestedBy: actor.id, origin: 'assistant-draft-reviewed', sourceMessageIds: conversation.messages.map(message => message.id) } });
    store.approvals.push(request);
    (conversation.activity ??= []).push({ id: randomUUID(), at: request.createdAt, actor: actor.name, actorId: actor.id, type: 'draft-review', text: 'پیش‌نویس برای تأیید ثبت شد؛ هیچ پیامی ارسال نشده است.', referenceId: request.id });
    return request;
  });
}

export function addNote(conversationId, text, actorId) {
  const actor = reviewer(actorId);
  if (typeof text !== 'string' || !text.trim() || text.length > 10000) throw new Error('یادداشت باید بین ۱ تا ۱۰۰۰۰ نویسه باشد.');
  return updateWorkspace((store) => {
    const conversation = store.conversations.find(item => item.id === conversationId);
    if (!conversation) throw new Error('مکالمه پیدا نشد');
    const note = { id: randomUUID(), at: new Date().toISOString(), actor: actor.name, actorId, type: 'note', text: text.trim() };
    (conversation.activity ??= []).push(note);
    return note;
  });
}

export function getLibrary() {
  const store = readWorkspace();
  return { contacts: store.contacts, products: store.products, terms: policy.acceptedPaymentTerms, source: 'config/policy.example.json' };
}

// ---- Trade execution: documents, packing lists, quote comparison ----

/** Accepts only a real YYYY-MM-DD calendar date (rejects 2026-13-45). */
function isCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function currentDeal(store, conversationId) {
  const conversation = store.conversations.find(item => item.id === conversationId);
  if (!conversation) throw new Error('مکالمه پیدا نشد');
  return conversation;
}

export function getDealDocuments(conversationId) {
  const store = readWorkspace();
  const conversation = currentDeal(store, conversationId);
  const documents = (store.documents ?? []).filter(item => item.conversationId === conversationId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const latestProforma = latestProformasByDeal(store.approvals).get(conversationId);
  return {
    documents,
    readiness: documentReadiness(
      { direction: conversation.direction, paymentTerms: latestProforma?.payload.paymentTerms, incoterm: latestProforma?.payload.incoterm },
      documents,
    ),
  };
}

export function registerDocument(conversationId, { type, reference, issuedAt, note }, actorId) {
  const actor = reviewer(actorId);
  if (!isDocumentType(type)) throw new Error('نوع سند پشتیبانی نمی‌شود.');
  const referenceText = typeof reference === 'string' ? reference.trim() : '';
  if (!referenceText || referenceText.length > 200) throw new Error('شماره یا مرجع سند معتبر نیست.');
  if (issuedAt !== undefined && issuedAt !== null && issuedAt !== '' && !isCalendarDate(issuedAt)) throw new Error('تاریخ صدور معتبر نیست.');
  return updateWorkspace((store) => {
    const conversation = currentDeal(store, conversationId);
    const document = {
      id: randomUUID(),
      conversationId,
      type,
      reference: referenceText,
      issuedAt: issuedAt || null,
      note: typeof note === 'string' && note.trim() ? note.trim().slice(0, 500) : null,
      status: 'registered',
      registeredBy: actor.name,
      registeredById: actor.id,
      createdAt: new Date().toISOString(),
    };
    (store.documents ??= []).push(document);
    (conversation.activity ??= []).push({ id: randomUUID(), at: document.createdAt, actor: actor.name, actorId: actor.id, type: 'document', text: `سند ثبت شد: ${document.reference}`, referenceId: document.id });
    return document;
  });
}

export function savePackingList(conversationId, input, actorId) {
  const actor = reviewer(actorId);
  return updateWorkspace((store) => {
    const conversation = currentDeal(store, conversationId);
    const approved = store.approvals.find(item => item.type === 'proforma' && item.payload.conversationId === conversationId && item.status === 'approved');
    const quantity = approved?.payload.quantity ?? conversation.costEstimate?.inputs.quantity;
    if (!quantity) throw new Error('برای ساخت لیست بسته‌بندی ابتدا مقدار تأییدشده سفارش یا برآورد پرونده لازم است.');
    const packingList = {
      ...buildPackingList({ ...input, productCode: conversation.productCode, quantity }),
      id: randomUUID(),
      conversationId,
      createdAt: new Date().toISOString(),
      createdBy: actor.name,
    };
    conversation.packingList = packingList;
    (conversation.activity ??= []).push({ id: randomUUID(), at: packingList.createdAt, actor: actor.name, actorId: actor.id, type: 'packing-list', text: 'لیست بسته‌بندی از مقدار سفارش ساخته شد.', referenceId: packingList.id });
    return packingList;
  });
}

export function compareSupplierQuotes(quotes) {
  return compareQuotes(quotes);
}

export function getComplianceReview(conversationId, offer = {}) {
  const conversation = getConversation(conversationId);
  if (!conversation) throw new Error('مکالمه پیدا نشد');
  return reviewSignals({ ...offer, country: conversation.contact?.country }, conversation.contact, policy);
}

// Demo mode also provisions a shared, clearly-labelled account so the sample
// workspace can be opened without running the account CLI. It is created only
// when demo mode is on and the account does not exist yet.
export const DEMO_ACCOUNT = { email: 'demo@negotia.local', name: 'Demo Operator', role: 'admin', password: 'demo-mode-password' };

export async function ensureDemoAccount() {
  if (!isDemoMode()) return null;
  const { createUser } = await import('../../src/auth/accounts.js');
  const existing = database.prepare('SELECT id FROM users WHERE email = ?').get(DEMO_ACCOUNT.email);
  if (existing) return null;
  return createUser(DEMO_ACCOUNT);
}
