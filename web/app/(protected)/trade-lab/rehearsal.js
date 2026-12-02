'use client';

import { useState } from 'react';
import { useCurrentUser, Icon } from '../../ui/shell';
import { Badge, Button, Field, Hint, Notice, Segmented } from '../../ui/primitives';
import { evaluateRehearsal, recordRehearsalReview, rehearsalRoutes, rehearsalScenarios, rehearsalShipment } from '../../../../src/trade/rehearsal.js';
import { num } from '../../ui/format';

const usd = (cents) => `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const date = (value) => <time dateTime={value}><bdi dir="ltr">{value}</bdi></time>;

export default function Rehearsal() {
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
  const blocking = result.queue.filter(({ blocking: isBlocking }) => isBlocking).length;

  function clear() { setReview(null); setNote(''); setDecision('hold'); setError(''); }
  function pickScenario(id) { setScenario(id); setRoute(rehearsalRoutes[0].id); setChanges({}); clear(); }
  function pickRoute(id) { setRoute(id); setChanges((current) => ({ ...current, booking: false })); clear(); }
  function change(key, value) { setChanges((current) => ({ ...current, [key]: value })); clear(); }
  function submit(event) {
    event.preventDefault();
    try { setReview(recordRehearsalReview(result, { role: user?.role, decision, note })); setError(''); }
    catch { setError('برای ثبت تصمیم مجاز، توضیحی بین ۱ تا ۳۰۰ نویسه لازم است.'); }
  }

  const milestones = ['دریافت در مبدأ', 'حرکت از مبدأ', 'ورود به مقصد'];

  return <main className="page">
    <header className="hero">
      <p className="eyebrow">Trade Lab · <bdi dir="ltr">{shipment.reference}</bdi></p>
      <h1 className="hero-title">شبیه‌ساز عملیات تجارت</h1>
      <p className="hero-lead">یک محموله، سه سناریو. مسیر را تغییر دهید، اختلاف اسناد را پیدا کنید و تصمیم انسانی را تمرین کنید. همه داده‌ها ساختگی‌اند و در فضای کاری ذخیره نمی‌شوند.</p>
      <div className="hero-row">
        <Badge status="info"><bdi>{shipment.origin}</bdi> ← <bdi>{shipment.destination}</bdi></Badge>
        <Badge>{num(shipment.orderedUnits)} عدد {shipment.product}</Badge>
        <Badge>تاریخ تمرین {date(result.clock)}</Badge>
      </div>
    </header>

    <section className="pane" aria-labelledby="scenario">
      <div className="section-head" style={{ marginBottom: 0 }}>
        <div><h2 className="pane-title" id="scenario">سناریو</h2><p className="pane-note">{scenario.detail}</p></div>
        <Segmented value={scenarioId} onChange={pickScenario} options={rehearsalScenarios.map(({ id, label }) => [id, label])} label="انتخاب سناریو" />
      </div>
    </section>

    <div className="grid-2">
      <section className="pane" aria-labelledby="timeline">
        <div className="pane-head">
          <div><h2 className="pane-title" id="timeline">مسیر و زمان‌بندی</h2><p className="pane-note">موعد توافق‌شده {date(result.promisedDate)} · تأخیر {num(result.delayDays)} روز</p></div>
          <Hint label="تفاوت رویداد و پیش‌بینی">«ثبت‌شده» یک رویداد نمونه است؛ «پیش‌بینی» از سناریو محاسبه می‌شود. هیچ اتصال زنده‌ای به حمل‌کننده وجود ندارد.</Hint>
        </div>
        <ol className="timeline">{result.milestones.map((step, index) => <li key={step.id}>
          <strong>{milestones[index]}</strong>
          <time>{date(step.date)}</time>
          <p>{step.kind === 'recorded' ? 'رویداد ثبت‌شده نمونه' : 'پیش‌بینی سناریو'}</p>
        </li>)}</ol>
        <p className="small muted">رزرو مسیر: {result.bookingConfirmed ? 'تأییدشده در سناریو' : 'نیازمند تأیید نمونه'}</p>
        {(!scenario.bookingConfirmed || routeId === 'expedited') && <label className="check" style={{ marginBlockStart: '.5rem' }}><input type="checkbox" checked={changes.booking === true} onChange={(event) => change('booking', event.target.checked)} /> شبیه‌سازی دریافت تأیید رزرو</label>}
      </section>

      <section className="pane" aria-labelledby="cost">
        <div className="pane-head">
          <div><h2 className="pane-title" id="cost">هزینه و مسیر</h2><p className="pane-note">ارقام نمونه؛ بدون عوارض، مالیات و بیمه</p></div>
          <Hint label="مقایسه مسیر">مسیر سریع‌تر هزینه حمل بیشتری دارد و تأخیر را به حداکثر یک روز می‌رساند، اما رزرو جدید لازم دارد.</Hint>
        </div>
        <Segmented value={routeId} onChange={pickRoute} options={rehearsalRoutes.map(({ id, label }) => [id, label])} label="انتخاب مسیر" />
        <p className="small muted" style={{ marginBlock: '.6rem' }}>{rehearsalRoutes.find(({ id }) => id === routeId).description}</p>
        <dl className="kv">
          <div style={{ display: 'contents' }}><dt>کالا</dt><dd>{usd(result.costs.goodsCents)}</dd></div>
          <div style={{ display: 'contents' }}><dt>حمل</dt><dd>{usd(result.costs.freightCents)}</dd></div>
          <div style={{ display: 'contents' }}><dt>انبارداری تأخیر</dt><dd>{usd(result.costs.storageCents)}</dd></div>
          <div style={{ display: 'contents' }}><dt><strong>جمع مسیر</strong></dt><dd><strong>{usd(result.costs.totalCents)}</strong></dd></div>
          <div style={{ display: 'contents' }}><dt>افزایش نسبت به بودجه</dt><dd>{usd(result.costs.deltaCents)}</dd></div>
          <div style={{ display: 'contents' }}><dt>{alternate.label}</dt><dd>{usd(comparison.costs.totalCents)} · {num(comparison.delayDays)} روز تأخیر</dd></div>
        </dl>
      </section>
    </div>

    <section className="pane" aria-labelledby="docs">
      <div className="pane-head">
        <div><h2 className="pane-title" id="docs">تطبیق سفارش، فاکتور و پکینگ لیست</h2><p className="pane-note">{num(result.cartons)} کارتن × {num(shipment.unitsPerCarton)} عدد؛ مقایسه به واحد کالا</p></div>
      </div>
      <ul className="plain-list">{result.checks.map((check) => <li key={check.id} className="row-link" style={{ cursor: 'default' }}>
        <span className="row-icon" data-tone={check.matches ? 'ok' : 'warn'}>{check.matches ? '✓' : '✕'}</span>
        <span className="grow"><strong>{check.label}</strong><small>{num(check.actual)} در برابر {num(check.expected)} · {check.matches ? 'همخوان' : 'اختلاف'}</small></span>
      </li>)}</ul>
      <div className="btn-row" style={{ marginBlockStart: '.7rem' }}>
        {scenario.invoiceUnits !== shipment.orderedUnits && <label className="check"><input type="checkbox" checked={changes.invoice === true} onChange={(event) => change('invoice', event.target.checked)} /> شبیه‌سازی اصلاح فاکتور</label>}
        {scenario.cartons * shipment.unitsPerCarton !== shipment.orderedUnits && <label className="check"><input type="checkbox" checked={changes.packing === true} onChange={(event) => change('packing', event.target.checked)} /> شبیه‌سازی اصلاح پکینگ لیست</label>}
      </div>
    </section>

    <div className="split">
      <section className="pane" aria-labelledby="queue">
        <div className="pane-head">
          <div><h2 className="pane-title" id="queue">صف اقدام‌ها</h2><p className="pane-note">{num(blocking)} مانع برای آمادگی پرونده</p></div>
          <Badge status={blocking ? 'pending' : 'approved'}>{blocking ? 'موانع باز' : 'بدون مانع'}</Badge>
        </div>
        {result.queue.length ? <ul className="plain-list">{result.queue.map((item) => <li key={item.id} className="row-link" style={{ cursor: 'default' }}>
          <span className="row-icon" data-tone={item.blocking ? 'warn' : 'info'}><Icon name={item.blocking ? 'clock' : 'spark'} size={15} /></span>
          <span className="grow"><strong>{item.label}</strong><small>{item.owner} · {item.blocking ? 'مانع' : 'پیگیری پیشنهادی'}</small></span>
        </li>)}</ul> : <p className="small muted">اقدام باز نیست؛ تصمیم نهایی هنوز با بازبین است.</p>}
      </section>

      <section className="pane" aria-labelledby="review">
        <div className="pane-head"><div><h2 className="pane-title" id="review">تصمیم بازبین</h2><p className="pane-note">تمرینی، فقط در همین صفحه</p></div>
          <Hint label="محدوده تصمیم">این تصمیم هیچ رزرو، پیام یا تأیید عملیاتی ایجاد نمی‌کند. تغییر سناریو، مسیر یا شواهد آن را پاک می‌کند.</Hint>
        </div>
        <p className="small muted">{result.readyForReview ? 'مانع باز وجود ندارد؛ بازبین باید تصمیم بگیرد.' : 'تا رفع موانع، فقط تصمیم توقف قابل ثبت است.'}</p>
        {canReview ? <form onSubmit={submit} className="stack">
          <Field as="select" label="تصمیم" value={decision} onChange={(event) => setDecision(event.target.value)}>
            <option value="hold">توقف</option>
            <option value="ready" disabled={!result.readyForReview}>آماده در تمرین</option>
          </Field>
          <Field as="textarea" label="دلیل تصمیم" value={note} onChange={(event) => setNote(event.target.value)} maxLength={300} rows={3} required />
          <div className="btn-row"><Button type="submit">ثبت تصمیم تمرینی</Button></div>
        </form> : <Notice tone="info">ثبت تصمیم تمرینی به نقش مدیر یا بازبین نیاز دارد.</Notice>}
        {error && <Notice tone="danger" role="alert">{error}</Notice>}
        {review && <Notice><strong>{review.decision === 'ready' ? 'آماده در تمرین' : 'توقف'}</strong> · {review.note}</Notice>}
      </section>
    </div>
  </main>;
}
