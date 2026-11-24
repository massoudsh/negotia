/**
 * Document readiness checklist for a deal.
 *
 * Global trade suites (e2open, Livingston TradeSphere, cieTrade) treat documents as
 * a compliance gate: a shipment is not "ready" until every required document is on
 * file. Here the requirement set is derived from the deal's direction and payment
 * term, and readiness is computed from registration records — never assumed.
 */
import { DOCUMENT_LABEL, DOCUMENT_TYPES } from './reference.js';

const BASE_EXPORT = ['proforma_invoice', 'commercial_invoice', 'packing_list', 'certificate_of_origin', 'bill_of_lading'];
const BASE_IMPORT = ['proforma_invoice', 'commercial_invoice', 'packing_list', 'bill_of_lading', 'customs_declaration'];

/**
 * Which documents the deal needs, with a short reason for each requirement.
 * @param {{direction: 'export'|'import', paymentTerms?: string, incoterm?: string}} deal
 */
export function requiredDocuments(deal) {
  const direction = deal?.direction === 'import' ? 'import' : 'export';
  const keys = [...(direction === 'import' ? BASE_IMPORT : BASE_EXPORT)];
  if (deal?.paymentTerms === 'lc') keys.push('payment_evidence');
  if (deal?.paymentTerms === 'advance_payment' || deal?.paymentTerms === 'tt') keys.push('payment_evidence');
  if (['CIF', 'CIP'].includes(deal?.incoterm)) keys.push('insurance_certificate');
  return [...new Set(keys)].map((key) => ({
    key,
    label: DOCUMENT_LABEL[key] ?? key,
    reason: direction === 'import' ? 'الزام معمول پرونده واردات' : 'الزام معمول پرونده صادرات',
    stage: DOCUMENT_TYPES.find((type) => type.key === key)?.stage ?? 'shipment',
  }));
}

/**
 * @param {{direction: 'export'|'import', paymentTerms?: string, incoterm?: string}} deal
 * @param {{type: string, status: string}[]} documents registered documents for the deal
 */
export function documentReadiness(deal, documents = []) {
  const required = requiredDocuments(deal);
  const present = new Set(
    documents.filter((document) => document.status !== 'rejected' && document.status !== 'missing').map((document) => document.type),
  );
  const missing = required.filter((item) => !present.has(item.key));
  return {
    required,
    present: required.filter((item) => present.has(item.key)),
    missing,
    total: required.length,
    readyCount: required.length - missing.length,
    ready: missing.length === 0,
    note: missing.length === 0
      ? 'همه اسناد الزامی ثبت شده‌اند؛ صدور یا ارسال واقعی آن‌ها خارج از این سامانه است.'
      : 'تا ثبت اسناد باقی‌مانده، پرونده برای ارسال یا اظهار گمرکی کامل نیست.',
  };
}
