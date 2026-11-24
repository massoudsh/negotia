/**
 * Packing list derived from an approved proforma.
 *
 * Export/import suites (Eximly, Octa, cieTrade) generate the packing list from the
 * order rather than from a spreadsheet, so quantities, weights and volumes cannot
 * drift from the invoice. This module does the arithmetic only: the user supplies
 * per-unit weight/volume, nothing is estimated or invented.
 */

function nonNegative(value, label) {
  if (value === undefined || value === null || value === '') return 0;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new Error(`${label} باید عدد نامنفی باشد.`);
  return value;
}

function positiveInt(value, label) {
  if (!Number.isInteger(value) || value <= 0) throw new Error(`${label} باید عدد صحیح مثبت باشد.`);
  return value;
}

/**
 * @param {object} input
 * @param {string} [input.proformaId]
 * @param {string} input.productCode
 * @param {number} input.quantity total units in the shipment
 * @param {number} input.unitsPerPackage units per carton/pallet/box
 * @param {number} [input.netWeightPerUnit] kg
 * @param {number} [input.grossWeightPerUnit] kg
 * @param {number} [input.volumePerPackage] m³
 * @param {string} [input.packageType]
 */
export function buildPackingList(input) {
  if (!input || typeof input !== 'object') throw new Error('ورودی لیست بسته‌بندی معتبر نیست.');
  if (typeof input.productCode !== 'string' || !input.productCode.trim()) throw new Error('کد محصول الزامی است.');
  const quantity = Number.isFinite(input.quantity) && input.quantity > 0 ? input.quantity : null;
  if (!quantity) throw new Error('مقدار کل باید عدد مثبت باشد.');
  const unitsPerPackage = positiveInt(input.unitsPerPackage, 'تعداد در هر بسته');
  const netWeightPerUnit = nonNegative(input.netWeightPerUnit, 'وزن خالص هر واحد');
  const grossWeightPerUnit = nonNegative(input.grossWeightPerUnit, 'وزن ناخالص هر واحد');
  const volumePerPackage = nonNegative(input.volumePerPackage, 'حجم هر بسته');

  if (grossWeightPerUnit && netWeightPerUnit && grossWeightPerUnit < netWeightPerUnit) {
    throw new Error('وزن ناخالص هر واحد نمی‌تواند کمتر از وزن خالص باشد.');
  }

  const packages = Math.ceil(quantity / unitsPerPackage);
  const unitsInLastPackage = quantity % unitsPerPackage || unitsPerPackage;
  const netWeight = Number((netWeightPerUnit * quantity).toFixed(3));
  const grossWeight = Number((grossWeightPerUnit * quantity).toFixed(3));
  const volume = Number((volumePerPackage * packages).toFixed(3));

  return {
    proformaId: input.proformaId ?? null,
    productCode: input.productCode.trim(),
    packageType: typeof input.packageType === 'string' && input.packageType.trim() ? input.packageType.trim() : null,
    quantity,
    unitsPerPackage,
    packages,
    unitsInLastPackage,
    partialLastPackage: unitsInLastPackage !== unitsPerPackage,
    netWeight,
    grossWeight,
    volume,
    lines: [
      { label: 'تعداد کل واحد', value: quantity },
      { label: 'تعداد در هر بسته', value: unitsPerPackage },
      { label: 'تعداد بسته', value: packages },
      { label: 'وزن خالص کل (kg)', value: netWeight },
      { label: 'وزن ناخالص کل (kg)', value: grossWeight },
      { label: 'حجم کل (m³)', value: volume },
    ],
    assumptions: [
      'وزن و حجم از ورودی کاربر محاسبه شده‌اند و برآورد خودکار نیستند.',
      'تعداد بسته به بالا گرد می‌شود؛ بسته آخر ممکن است کامل نباشد.',
    ],
  };
}
