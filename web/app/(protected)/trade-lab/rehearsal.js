'use client';

import { useState } from 'react';
import { useCurrentUser } from '../../components/app-shell';
import { evaluateRehearsal, recordRehearsalReview, rehearsalRoutes, rehearsalScenarios, rehearsalShipment } from '../../../../src/trade/rehearsal.js';
import styles from './rehearsal.module.css';

const count = new Intl.NumberFormat('fa-IR');
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const usd = (cents) => <bdi dir="ltr">{money.format(cents / 100)}</bdi>;
const date = (value) => <time dateTime={value}><bdi dir="ltr">{value}</bdi></time>;

export default function TradeRehearsal() {
  const user = useCurrentUser();
  const canReview = ['admin', 'reviewer'].includes(user?.role);
  const [scenarioId, setScenario] = useState(rehearsalScenarios[0].id);
  const [routeId, setRoute] = useState(rehearsalRoutes[0].id);
  const [changes, setChanges] = useState({});
  const [decision, setDecision] = useState('hold');
  const [note, setNote] = useState('');
  const [review, setReview] = useState(null);
  const [error, setError] = useState('');
  const result = evaluateRehearsal({ scenarioId, routeId, changes });
  const scenario = rehearsalScenarios.find(({ id }) => id === scenarioId);
  const alternate = rehearsalRoutes.find(({ id }) => id !== routeId);
  const comparison = evaluateRehearsal({ scenarioId, routeId: alternate.id });
  const shipment = rehearsalShipment;

  function clearReview() {
    setReview(null);
    setNote('');
    setDecision('hold');
    setError('');
  }

  function selectScenario(id) {
    setScenario(id);
    setRoute(rehearsalRoutes[0].id);
    setChanges({});
    clearReview();
  }

  function selectRoute(id) {
    setRoute(id);
    setChanges((previous) => ({ ...previous, booking: false }));
    clearReview();
  }

  function changeFixture(id, checked) {
    setChanges((previous) => ({ ...previous, [id]: checked }));
    clearReview();
  }

  function submitReview(event) {
    event.preventDefault();
    try {
      setReview(recordRehearsalReview(result, { role: user?.role, decision, note }));
      setError('');
    } catch {
      setError('برای ثبت تصمیم مجاز، توضیحی بین ۱ تا ۳۰۰ نویسه لازم است.');
    }
  }

  return (
    <div className={`page ${styles.lab}`}>
      <header className={styles.hero}>
        <p><bdi dir="ltr">TRADE LAB / {shipment.reference}</bdi> · فقط داده ساختگی</p>
        <h1>شبیه‌ساز عملیات تجارت</h1>
        <p>یک محموله، سه سناریو. مسیر را عوض کنید، اختلاف اسناد را پیدا کنید و تصمیم انسانی را تمرین کنید.</p>
        <p><strong>{shipment.origin} ← {shipment.destination}</strong> · {count.format(shipment.orderedUnits)} عدد {shipment.product} · تاریخ تمرین: {date(result.clock)}</p>
        <label htmlFor="lab-scenario">سناریو</label>
        <select id="lab-scenario" value={scenarioId} onChange={(event) => selectScenario(event.target.value)}>
          {rehearsalScenarios.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
        <p>{scenario.detail}</p>
      </header>

      <section id="lab-queue" className={styles.panel} aria-labelledby="lab-queue-title">
        <h2 id="lab-queue-title">صف اقدام‌ها</h2>
        <p role="status">{count.format(result.queue.filter(({ blocking }) => blocking).length)} مانع برای آمادگی پرونده</p>
        {result.queue.length ? <ul className={styles.rows}>{result.queue.map((item) => (
          <li key={item.id}><a href={`#${item.section}`}>{item.label}</a><span>{item.owner} · {item.blocking ? 'مانع' : 'پیگیری پیشنهادی'}</span></li>
        ))}</ul> : <p>اقدام باز وجود ندارد؛ تصمیم نهایی تمرین هنوز با بازبین است.</p>}
      </section>

      <div className={styles.grid}>
        <section id="lab-timeline" className={styles.panel} aria-labelledby="lab-timeline-title">
          <h2 id="lab-timeline-title">مسیر و زمان‌بندی محموله</h2>
          <p>موعد توافق‌شده نمونه: {date(result.promisedDate)} · تأخیر سناریو: {count.format(result.delayDays)} روز</p>
          <ol className={styles.rows}>{result.milestones.map((step) => (
            <li key={step.id}><strong>{step.label}</strong><span>{date(step.date)} · {step.kind === 'recorded' ? 'رویداد ثبت‌شده نمونه' : 'برآورد سناریو'}</span></li>
          ))}</ol>
          <p>رزرو مسیر: {result.bookingConfirmed ? 'تأییدشده در سناریو' : 'نیازمند تأیید نمونه'}</p>
          {(!scenario.bookingConfirmed || routeId === 'expedited') && <label className={styles.toggle}><input type="checkbox" checked={changes.booking === true} onChange={(event) => changeFixture('booking', event.target.checked)} /> شبیه‌سازی دریافت تأیید رزرو</label>}
        </section>

        <section id="lab-cost" className={styles.panel} aria-labelledby="lab-cost-title">
          <h2 id="lab-cost-title">مقایسه هزینه و زمان مسیرها</h2>
          <label htmlFor="lab-route">مسیر حمل</label>
          <select id="lab-route" value={routeId} onChange={(event) => selectRoute(event.target.value)}>
            {rehearsalRoutes.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
          <p>{rehearsalRoutes.find(({ id }) => id === routeId).description}</p>
          <dl className={styles.costs}>
            <dt>کالا</dt><dd>{usd(result.costs.goodsCents)}</dd>
            <dt>حمل</dt><dd>{usd(result.costs.freightCents)}</dd>
            <dt>انبارداری ناشی از تأخیر</dt><dd>{usd(result.costs.storageCents)}</dd>
            <dt><strong>جمع مسیر انتخابی</strong></dt><dd><strong>{usd(result.costs.totalCents)}</strong></dd>
            <dt>افزایش نسبت به بودجه نمونه ({usd(result.costs.baselineCents)})</dt><dd>{usd(result.costs.deltaCents)}</dd>
            <dt>{alternate.label} · تأخیر {count.format(comparison.delayDays)} روز</dt><dd>{usd(comparison.costs.totalCents)}</dd>
          </dl>
          <p>ارقام تمرینی‌اند و شامل عوارض، مالیات یا بیمه نیستند.</p>
        </section>
      </div>

      <section id="lab-docs" className={styles.panel} aria-labelledby="lab-docs-title">
        <h2 id="lab-docs-title">تطبیق سفارش، فاکتور و پکینگ لیست</h2>
        <p>{count.format(result.cartons)} کارتن × {count.format(shipment.unitsPerCarton)} عدد؛ تعدادها به واحد کالا مقایسه می‌شوند.</p>
        <ul className={styles.rows}>{result.checks.map((check) => (
          <li key={check.id}><strong>{check.label}</strong><span>{count.format(check.actual)} در برابر {count.format(check.expected)} · {check.matches ? 'همخوان' : 'اختلاف'}</span></li>
        ))}</ul>
        {scenario.invoiceUnits !== shipment.orderedUnits && <label className={styles.toggle}><input type="checkbox" checked={changes.invoice === true} onChange={(event) => changeFixture('invoice', event.target.checked)} /> شبیه‌سازی اصلاح فاکتور</label>}
        {scenario.cartons * shipment.unitsPerCarton !== shipment.orderedUnits && <label className={styles.toggle}><input type="checkbox" checked={changes.packing === true} onChange={(event) => changeFixture('packing', event.target.checked)} /> شبیه‌سازی اصلاح پکینگ لیست</label>}
      </section>

      <section id="lab-review" className={styles.panel} aria-labelledby="lab-review-title">
        <h2 id="lab-review-title">تمرین تصمیم بازبین</h2>
        <p>{result.readyForReview ? 'مانع باز وجود ندارد؛ بازبین باید تصمیم بگیرد.' : 'تا رفع موانع، فقط تصمیم توقف قابل ثبت است.'}</p>
        <p>تصمیم فقط در همین صفحه می‌ماند. تغییر سناریو، مسیر یا شواهد، تصمیم را پاک می‌کند. هیچ رزرو، پیام یا تأیید عملیاتی ثبت نمی‌شود.</p>
        {canReview ? <form className={styles.form} onSubmit={submitReview}>
          <label htmlFor="lab-decision">تصمیم تمرینی</label>
          <select id="lab-decision" value={decision} onChange={(event) => setDecision(event.target.value)}>
            <option value="hold">توقف</option>
            <option value="ready" disabled={!result.readyForReview}>آماده در تمرین</option>
          </select>
          <label htmlFor="lab-note">دلیل تصمیم</label>
          <textarea id="lab-note" value={note} onChange={(event) => setNote(event.target.value)} required maxLength={300} rows={2} />
          <button type="submit" className="btn btn-primary">ثبت تصمیم تمرینی</button>
          {error && <p role="alert">{error}</p>}
        </form> : <p>ثبت تصمیم تمرینی به نقش مدیر یا بازبین نیاز دارد.</p>}
        <div role="status">{review && <p><strong>{review.decision === 'ready' ? 'آماده در تمرین' : 'توقف تمرینی'}</strong> · {review.note}</p>}</div>
      </section>
    </div>
  );
}
