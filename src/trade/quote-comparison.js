/**
 * Supplier quotation comparison for import deals.
 *
 * Import suites (Sepidar foreign orders, Parmis Star, Yarа) compare vendor quotes on
 * price *and* on the total landed cost of the terms offered, because a cheaper unit
 * price on EXW can still be the most expensive delivered option. This module ranks
 * quotes on an equal basis using the caller-supplied freight/insurance/clearance
 * numbers; it does not fetch rates or tariffs.
 */
import { allocateByIncoterm, INCOTERMS } from './incoterms.js';

const isPositive = (value) => typeof value === 'number' && Number.isFinite(value) && value > 0;
const nonNegative = (value) => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null);

/**
 * @param {object} quote
 * @param {string} quote.supplier
 * @param {string} [quote.incoterm]
 * @param {number} quote.unitPrice
 * @param {number} quote.quantity
 * @param {number} [quote.freight]
 * @param {number} [quote.insurance]
 * @param {number} [quote.importClearance]
 * @param {number} [quote.leadTimeDays]
 * @param {number} [quote.moq]
 * @param {string} [quote.paymentTerms]
 */
export function evaluateQuote(quote) {
  if (!quote || typeof quote !== 'object') throw new Error('پیشنهاد تأمین‌کننده معتبر نیست.');
  if (typeof quote.supplier !== 'string' || !quote.supplier.trim() || quote.supplier.length > 120) throw new Error('نام تأمین‌کننده معتبر نیست.');
  if (!isPositive(quote.unitPrice)) throw new Error('قیمت واحد باید عدد مثبت باشد.');
  if (!isPositive(quote.quantity)) throw new Error('مقدار سفارش باید عدد مثبت باشد.');
  const incoterm = quote.incoterm ?? 'FOB';
  if (!INCOTERMS[incoterm]) throw new Error('اینکوترم پیشنهاد پشتیبانی نمی‌شود.');

  const goods = quote.unitPrice * quote.quantity;
  const allocation = allocateByIncoterm(incoterm, {
    freight: nonNegative(quote.freight) ?? 0,
    insurance: nonNegative(quote.insurance) ?? 0,
    importClearance: nonNegative(quote.importClearance) ?? 0,
  });
  const total = goods + allocation.ancillaryTotal;
  if (!Number.isFinite(total) || total > Number.MAX_SAFE_INTEGER) throw new Error('مبلغ کل از محدوده محاسبه دقیق بیشتر است.');

  return {
    supplier: quote.supplier.trim(),
    incoterm,
    quantity: quote.quantity,
    unitPrice: quote.unitPrice,
    goods: Number(goods.toFixed(2)),
    ancillary: Number(allocation.ancillaryTotal.toFixed(2)),
    total: Number(total.toFixed(2)),
    perUnit: Number((total / quote.quantity).toFixed(2)),
    includedCosts: allocation.included,
    leadTimeDays: nonNegative(quote.leadTimeDays),
    moq: nonNegative(quote.moq),
    paymentTerms: quote.paymentTerms ?? null,
  };
}

/**
 * Ranks quotes on delivered total, then on lead time when totals tie.
 * @param {object[]} quotes
 */
export function compareQuotes(quotes) {
  if (!Array.isArray(quotes) || quotes.length === 0) throw new Error('برای مقایسه حداقل یک پیشنهاد لازم است.');
  if (quotes.length > 20) throw new Error('حداکثر ۲۰ پیشنهاد در یک مقایسه پشتیبانی می‌شود.');
  const evaluated = quotes.map(evaluateQuote).sort((a, b) => a.total - b.total || (a.leadTimeDays ?? Infinity) - (b.leadTimeDays ?? Infinity));
  const cheapest = evaluated[0];
  return evaluated.map((quote, index) => ({
    ...quote,
    rank: index + 1,
    difference: Number((quote.total - cheapest.total).toFixed(2)),
    isCheapest: index === 0,
    meetsMoq: quote.moq == null || quote.quantity >= quote.moq,
  }));
}
