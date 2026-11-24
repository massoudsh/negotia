/**
 * Incoterms 2020 cost allocation.
 *
 * Iranian trade software (Parmis, Parsan, Sepidar, Yarа) consistently exposes the
 * contract type (FOB/CIF/CFR/DDP/...) because it decides which cost lines belong to
 * the buyer and which to the seller. This module answers only that allocation
 * question: given a term and the seller's quoted price, which ancillary costs must
 * the buyer add to reach the same landed cost?
 *
 * It does not compute customs duty, tariff, or tax — those stay manual inputs.
 */

export const INCOTERMS = Object.freeze({
  EXW: { label: 'EXW — Ex Works', sellerPays: [], buyerPays: ['exportClearance', 'mainCarriage', 'insurance', 'importClearance'] },
  FCA: { label: 'FCA — Free Carrier', sellerPays: ['exportClearance'], buyerPays: ['mainCarriage', 'insurance', 'importClearance'] },
  FAS: { label: 'FAS — Free Alongside Ship', sellerPays: ['exportClearance'], buyerPays: ['mainCarriage', 'insurance', 'importClearance'] },
  FOB: { label: 'FOB — Free On Board', sellerPays: ['exportClearance'], buyerPays: ['mainCarriage', 'insurance', 'importClearance'] },
  CFR: { label: 'CFR — Cost and Freight', sellerPays: ['exportClearance', 'mainCarriage'], buyerPays: ['insurance', 'importClearance'] },
  CIF: { label: 'CIF — Cost, Insurance and Freight', sellerPays: ['exportClearance', 'mainCarriage', 'insurance'], buyerPays: ['importClearance'] },
  CPT: { label: 'CPT — Carriage Paid To', sellerPays: ['exportClearance', 'mainCarriage'], buyerPays: ['insurance', 'importClearance'] },
  CIP: { label: 'CIP — Carriage and Insurance Paid To', sellerPays: ['exportClearance', 'mainCarriage', 'insurance'], buyerPays: ['importClearance'] },
  DAP: { label: 'DAP — Delivered At Place', sellerPays: ['exportClearance', 'mainCarriage', 'insurance'], buyerPays: ['importClearance'] },
  DPU: { label: 'DPU — Delivered at Place Unloaded', sellerPays: ['exportClearance', 'mainCarriage', 'insurance'], buyerPays: ['importClearance'] },
  DDP: { label: 'DDP — Delivered Duty Paid', sellerPays: ['exportClearance', 'mainCarriage', 'insurance', 'importClearance'], buyerPays: [] },
});

export const COST_LABELS = Object.freeze({
  goods: 'بهای کالا',
  exportClearance: 'ترخیص و اسناد صادرات',
  mainCarriage: 'کرایه حمل اصلی',
  insurance: 'بیمه محموله',
  importClearance: 'ترخیص واردات و هزینه گمرک',
});

/** Which cost lines the buyer must add on top of the seller's quoted price. */
export function buyerCostLines(incoterm) {
  const entry = INCOTERMS[incoterm];
  if (!entry) throw new Error('اینکوترم انتخاب‌شده پشتیبانی نمی‌شود.');
  return entry.buyerPays;
}

/**
 * Builds the cost breakdown implied by a term. Costs the seller already covered are
 * reported as `included` so the user can see why they are not added twice.
 *
 * @param {string} incoterm
 * @param {{freight?: number, insurance?: number, importClearance?: number, exportClearance?: number}} costs
 * @returns {{incoterm: string, buyerPays: string[], sellerCovered: string[], included: Record<string, number>, added: Record<string, number>, ancillaryTotal: number}}
 */
export function allocateByIncoterm(incoterm, costs = {}) {
  const entry = INCOTERMS[incoterm];
  if (!entry) throw new Error('اینکوترم انتخاب‌شده پشتیبانی نمی‌شود.');
  const supplied = {
    exportClearance: costs.exportClearance ?? 0,
    mainCarriage: costs.freight ?? 0,
    insurance: costs.insurance ?? 0,
    importClearance: costs.importClearance ?? 0,
  };
  for (const [key, value] of Object.entries(supplied)) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new Error(`هزینه ${COST_LABELS[key]} باید عدد نامنفی باشد.`);
  }
  const added = {};
  const included = {};
  for (const [key, value] of Object.entries(supplied)) {
    if (entry.buyerPays.includes(key)) added[key] = value;
    else included[key] = value;
  }
  return {
    incoterm,
    buyerPays: [...entry.buyerPays],
    sellerCovered: [...entry.sellerPays],
    included,
    added,
    ancillaryTotal: Object.values(added).reduce((sum, value) => sum + value, 0),
  };
}

/** The term whose allocation matches historical behaviour: the buyer adds all costs. */
export const DEFAULT_INCOTERM = 'FOB';
