// Fictional fixtures only. Money is in USD cents; dates use a fixed demo clock.
const dayMs = 86_400_000;
const epoch = Date.UTC(2026, 11, 1);
const dateAt = (day) => new Date(epoch + day * dayMs).toISOString().slice(0, 10);

export const rehearsalShipment = Object.freeze({
  reference: 'SIM-042', product: 'چراغ کارگاهی', origin: 'جبل‌علی', destination: 'صحار',
  orderedUnits: 480, unitsPerCarton: 12, goodsCents: 2_400_000, scheduledFreightCents: 90_000,
  storagePerDayCents: 8_500, promisedDay: 7,
});

export const rehearsalScenarios = Object.freeze([
  Object.freeze({ id: 'rollover', label: 'جا ماندن از کشتی', detail: 'کشتی عوض شده و تعداد کارتن‌ها با فاکتور نمی‌خواند.', delay: 4, extraFreight: 22_000, invoiceUnits: 480, cartons: 39, bookingConfirmed: false }),
  Object.freeze({ id: 'paperwork', label: 'اختلاف اسناد', detail: 'حرکت به‌موقع است، اما مقدار فاکتور با سفارش نمی‌خواند.', delay: 0, extraFreight: 0, invoiceUnits: 468, cartons: 40, bookingConfirmed: true }),
  Object.freeze({ id: 'on-track', label: 'طبق برنامه', detail: 'رزرو تأیید شده و اسناد اولیه با سفارش همخوان‌اند.', delay: 0, extraFreight: 0, invoiceUnits: 480, cartons: 40, bookingConfirmed: true }),
]);

export const rehearsalRoutes = Object.freeze([
  Object.freeze({ id: 'planned', label: 'مسیر دریایی', description: 'رزرو موجود؛ هزینه انبارداری برای هر روز تأخیر محاسبه می‌شود.' }),
  Object.freeze({ id: 'expedited', label: 'مسیر جایگزین سریع', description: 'هزینه حمل بیشتر است؛ تأخیر به حداکثر یک روز محدود می‌شود و رزرو جدید باید تأیید شود.' }),
]);

export function evaluateRehearsal({ scenarioId, routeId, changes = {} }) {
  const scenario = rehearsalScenarios.find(({ id }) => id === scenarioId);
  const route = rehearsalRoutes.find(({ id }) => id === routeId);
  if (!scenario || !route) throw new RangeError('Unknown rehearsal scenario or route');
  const shipment = rehearsalShipment;
  const expedited = route.id === 'expedited';
  const delayDays = expedited ? Math.min(scenario.delay, 1) : scenario.delay;
  const freightCents = expedited ? 160_000 : shipment.scheduledFreightCents + scenario.extraFreight;
  const storageCents = delayDays * shipment.storagePerDayCents;
  const totalCents = shipment.goodsCents + freightCents + storageCents;
  const baselineCents = shipment.goodsCents + shipment.scheduledFreightCents;
  const invoiceUnits = changes.invoice === true ? shipment.orderedUnits : scenario.invoiceUnits;
  const cartons = changes.packing === true ? shipment.orderedUnits / shipment.unitsPerCarton : scenario.cartons;
  const packingUnits = cartons * shipment.unitsPerCarton;
  const bookingConfirmed = changes.booking === true || (!expedited && scenario.bookingConfirmed);
  const checks = [
    { id: 'invoice', label: 'فاکتور در برابر سفارش', expected: shipment.orderedUnits, actual: invoiceUnits },
    { id: 'packing', label: 'پکینگ لیست در برابر سفارش', expected: shipment.orderedUnits, actual: packingUnits },
    { id: 'cross', label: 'پکینگ لیست در برابر فاکتور', expected: invoiceUnits, actual: packingUnits },
  ].map((check) => ({ ...check, matches: check.expected === check.actual }));
  const queue = [
    ...(!bookingConfirmed ? [{ id: 'booking', section: 'lab-timeline', blocking: true, label: 'تأیید رزرو مسیر انتخابی', owner: 'لجستیک' }] : []),
    ...checks.slice(0, 2).filter(({ matches }) => !matches).map(({ id, label }) => ({ id, section: 'lab-docs', blocking: true, label: `رفع اختلاف ${label}`, owner: 'اسناد' })),
    ...(delayDays ? [{ id: 'eta', section: 'lab-cost', blocking: false, label: 'بازبینی اثر تأخیر و اطلاع‌رسانی به خریدار', owner: 'فروش' }] : []),
  ];
  return {
    delayDays, cartons, checks, queue, bookingConfirmed, readyForReview: !queue.some(({ blocking }) => blocking),
    clock: dateAt(0), promisedDate: dateAt(shipment.promisedDay),
    milestones: [
      { id: 'received', label: 'تحویل نمونه به انبار مبدأ', kind: 'recorded', date: dateAt(-1) },
      { id: 'departure', label: 'حرکت از مبدأ', kind: 'forecast', date: dateAt(2 + delayDays) },
      { id: 'arrival', label: 'ورود به مقصد', kind: 'forecast', date: dateAt(shipment.promisedDay + delayDays) },
    ],
    costs: { goodsCents: shipment.goodsCents, freightCents, storageCents, baselineCents, totalCents, deltaCents: totalCents - baselineCents },
  };
}

export function recordRehearsalReview(result, { role, decision, note }) {
  if (!['admin', 'reviewer'].includes(role)) throw new Error('Review role required');
  if (!['ready', 'hold'].includes(decision)) throw new Error('Unknown rehearsal decision');
  if (decision === 'ready' && !result.readyForReview) throw new Error('Blocking exceptions remain');
  const reason = typeof note === 'string' ? note.trim() : '';
  if (!reason || reason.length > 300) throw new Error('A review note of 1–300 characters is required');
  return { decision, note: reason };
}
