/**
 * Export compliance screening and payment-term risk flags.
 *
 * Global suites (e2open, Livingston, Expodite) lead with "denied party screening"
 * and trade compliance. Without a licensed sanctions data feed this cannot be a real
 * screening service, so this module does two honest things instead:
 *  - separates a *structural* check (are the fields a screener needs present?)
 *  - surfaces the company's own policy-sensitive parties as a review flag.
 *
 * It never claims a party is "cleared" or "sanctioned"; it only says what must be
 * reviewed by a human before an offer is sent.
 */
import { INCOTERMS } from './incoterms.js';

const SENSITIVE_TERMS = ['sanction', 'embargo', 'blacklist', 'denied', 'restricted'];

/**
 * @param {object} party - a contact record
 * @param {object} policy - company policy (sensitiveCountries/sensitiveCustomers)
 */
export function screenParty(party, policy = {}) {
  if (!party || typeof party !== 'object') throw new Error('اطلاعات طرف معامله معتبر نیست.');
  const problems = [];
  if (!party.name || typeof party.name !== 'string' || !party.name.trim()) problems.push({ field: 'name', message: 'نام طرف معامله ثبت نشده است.' });
  if (!party.country || !/^[A-Z]{2}$/.test(String(party.country))) problems.push({ field: 'country', message: 'کد کشور دوحرفی ثبت نشده است؛ بررسی تحریمی بدون کشور ممکن نیست.' });
  if (!party.company || typeof party.company !== 'string' || !party.company.trim()) problems.push({ field: 'company', message: 'نام حقوقی شرکت ثبت نشده است.' });

  const flags = [];
  if (party.country && (policy.sensitiveCountries ?? []).includes(party.country)) flags.push('country_under_company_policy');
  if (party.id && (policy.sensitiveCustomers ?? []).includes(party.id)) flags.push('party_under_company_policy');
  const text = `${party.name ?? ''} ${party.company ?? ''}`.toLowerCase();
  if (SENSITIVE_TERMS.some((term) => text.includes(term))) flags.push('name_matches_review_keyword');

  const complete = problems.length === 0;
  return {
    complete,
    problems,
    flags,
    status: !complete ? 'incomplete' : flags.length > 0 ? 'needs_review' : 'ready_for_screening',
    note: !complete
      ? 'اطلاعات ناقص است؛ پیش از بررسی انطباق، فیلدهای مشخص‌شده را تکمیل کنید.'
      : flags.length > 0
        ? 'این طرف با سیاست شرکت یا کلیدواژه‌های بازبینی هم‌خوان است؛ بررسی انسانی لازم است.'
        : 'اطلاعات ساختاری کامل است؛ این نتیجه جایگزین غربالگری انطباق با فهرست‌های رسمی نیست.',
  };
}

/**
 * Invoice-level compliance signals a human reviewer should see before sending.
 * @param {object} offer
 * @param {object} party
 * @param {object} policy
 */
export function reviewSignals(offer, party, policy = {}) {
  const signals = [];
  const screening = screenParty(party, policy);
  if (screening.status !== 'ready_for_screening') signals.push({ code: 'party_screening', severity: 'high', message: screening.note });
  if (!offer?.incoterm) signals.push({ code: 'incoterm_missing', severity: 'high', message: 'اینکوترم مشخص نیست؛ تقسیم هزینه‌ها و مسئولیت روشن نمی‌شود.' });
  else if (!INCOTERMS[offer.incoterm]) signals.push({ code: 'incoterm_invalid', severity: 'high', message: 'اینکوترم واردشده شناخته‌شده نیست.' });
  if (offer?.paymentTerms === 'credit_90' || offer?.paymentTerms === 'open_account') signals.push({ code: 'payment_risk', severity: 'medium', message: 'شرایط پرداخت اعتباری برای فروشنده ریسک نکول دارد.' });
  if (typeof offer?.unitPrice === 'number' && typeof offer?.quantity === 'number' && offer.unitPrice * offer.quantity > 50000) signals.push({ code: 'large_deal', severity: 'medium', message: 'حجم معامله بزرگ است؛ روش پرداخت مطمئن‌تر بررسی شود.' });
  return { signals, screening, requiresHumanReview: signals.some((signal) => signal.severity === 'high') };
}
