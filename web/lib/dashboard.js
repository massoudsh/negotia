import { scheduleFollowUp } from '../../src/followup/scheduler.js';
import { documentReadiness } from '../../src/trade/documents.js';

export function summarizeDashboard(conversations, approvals, now = new Date()) {
  const active = conversations.filter((conversation) => conversation.status !== 'closed');
  const awaitingResponse = active.filter((conversation) => conversation.messages.at(-1)?.sender === 'contact');
  const overdue = active.filter((conversation) => scheduleFollowUp(conversation, { now }).needsFollowUp);
  const pending = approvals.filter((approval) => approval.status === 'pending').length;
  return {
    active: active.length,
    serious: active.filter((conversation) => conversation.status === 'serious').length,
    awaitingResponse,
    overdue,
    pending,
    needsAttention: new Set([...awaitingResponse, ...overdue].map((conversation) => conversation.id)).size,
  };
}

export function latestProformasByDeal(approvals) {
  const latest = new Map();
  for (const approval of approvals) {
    if (approval.type !== 'proforma') continue;
    const dealId = approval.payload.conversationId;
    if (!latest.has(dealId) || approval.createdAt >= latest.get(dealId).createdAt) latest.set(dealId, approval);
  }
  return latest;
}

export function buildTradeAlerts(conversations, approvals, documents, now = new Date()) {
  const latestProformas = latestProformasByDeal(approvals);
  const registered = new Map();
  const alerts = [];
  for (const document of documents) {
    if (!registered.has(document.conversationId)) registered.set(document.conversationId, []);
    registered.get(document.conversationId).push(document);
  }
  for (const approval of approvals) {
    const dealId = approval.payload.conversationId;
    if (approval.status === 'pending') alerts.push({
      kind: 'approval', id: approval.id, type: approval.type, dealId, at: approval.createdAt,
    });
  }
  for (const deal of conversations) {
    if (deal.status === 'closed') continue;
    const last = deal.messages.at(-1);
    if (last?.sender === 'contact') alerts.push({ kind: 'reply', id: deal.id, dealId: deal.id, at: last.at });
    const followUp = scheduleFollowUp(deal, { now });
    if (followUp.needsFollowUp) alerts.push({ kind: 'followup', id: deal.id, dealId: deal.id, at: followUp.dueAt });
    // Only raise document gaps once the deal has reached an approved pro forma.
    const proforma = latestProformas.get(deal.id);
    if (proforma?.status === 'approved') {
      const { incoterm, paymentTerms } = proforma.payload;
      const readiness = documentReadiness({ direction: deal.direction, incoterm, paymentTerms }, registered.get(deal.id));
      if (!readiness.ready) alerts.push({
        kind: 'documents', id: deal.id, dealId: deal.id, at: proforma.decidedAt ?? proforma.createdAt,
        missing: readiness.missing.map(({ label }) => label),
      });
    }
  }
  const order = { approval: 0, followup: 1, reply: 2, documents: 3 };
  return alerts.sort((a, b) => order[a.kind] - order[b.kind] || (a.at ?? '').localeCompare(b.at ?? '') || a.id.localeCompare(b.id));
}
