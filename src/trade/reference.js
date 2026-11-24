/**
 * Trade reference data used by the packing list, quotation comparison and the
 * document room. Everything here is static reference data, not compliance advice:
 * HS codes are indicative groupings only and customs classification must be
 * confirmed by a licensed broker.
 */

/** Indicative 6-digit HS groupings for the demo catalogue, plus free-entry support. */
export const HS_GROUPS = Object.freeze({
  '0802': 'خشکبار و مغزها (پسته، بادام، گردو)',
  '0900': 'قهوه، چای و ادویه',
  '0910': 'زعفران و ادویه‌های ترکیبی',
  '0804': 'خرما، انجیر و میوه‌های خشک گرمسیری',
  '4819': 'کارتن، جعبه و بسته‌بندی کاغذی',
  '4415': 'جعبه و پالت چوبی',
  '3923': 'بسته‌بندی پلاستیکی',
});

/**
 * Suggests an indicative HS grouping from the product's unit of measure and code.
 * Returns null rather than guessing when nothing matches.
 */
export function suggestHsGroup(product) {
  if (!product) return null;
  const code = String(product.code ?? '').toUpperCase();
  if (/PISTACHIO|NUT|ALMOND|WALNUT/.test(code)) return '0802';
  if (/SAFFRON|SPICE/.test(code)) return '0910';
  if (/DATE|FIG/.test(code)) return '0804';
  if (/CARTON|BOX|PKG/.test(code)) return '4819';
  if (/TEA|COFFEE/.test(code)) return '0900';
  return null;
}

/** Document types exchanged in foreign trade, ordered by the usual execution order. */
export const DOCUMENT_TYPES = Object.freeze([
  { key: 'proforma_invoice', label: 'پیش‌فاکتور', stage: 'quotation' },
  { key: 'sales_contract', label: 'قرارداد فروش', stage: 'order' },
  { key: 'commercial_invoice', label: 'فاکتور تجاری', stage: 'shipment' },
  { key: 'packing_list', label: 'لیست بسته‌بندی', stage: 'shipment' },
  { key: 'certificate_of_origin', label: 'گواهی مبدا', stage: 'shipment' },
  { key: 'bill_of_lading', label: 'بارنامه', stage: 'shipment' },
  { key: 'insurance_certificate', label: 'گواهی بیمه', stage: 'shipment' },
  { key: 'inspection_certificate', label: 'گواهی بازرسی', stage: 'shipment' },
  { key: 'customs_declaration', label: 'اظهارنامه گمرکی', stage: 'customs' },
  { key: 'payment_evidence', label: 'مدرک پرداخت / حواله', stage: 'payment' },
]);

export const DOCUMENT_LABEL = Object.freeze(Object.fromEntries(DOCUMENT_TYPES.map((type) => [type.key, type.label])));

export function isDocumentType(key) {
  return DOCUMENT_TYPES.some((type) => type.key === key);
}
