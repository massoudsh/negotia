'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useCurrentUser } from '../../ui/shell';
import { Button, Field, Hint, Notice } from '../../ui/primitives';
import { snapshotLandedCost, CURRENCIES } from '../../../../src/proforma/landed-cost';
import { INCOTERMS, allocateByIncoterm, DEFAULT_INCOTERM } from '../../../../src/trade/incoterms';
import { num } from '../../ui/format';

const CURRENCY = { IRT: 'تومان', IRR: 'ریال', USD: 'دلار', EUR: 'یورو', AED: 'درهم', CNY: 'یوان' };
const BREAKDOWN = { goods: 'بهای خرید کالا', shipping: 'حمل', insurance: 'بیمه', customs: 'گمرک و مالیات', other: 'سایر هزینه‌ها' };
const COST = { exportClearance: 'ترخیص صادرات', mainCarriage: 'کرایه حمل اصلی', insurance: 'بیمه محموله', importClearance: 'ترخیص واردات' };
const START = { quantity: '', unitPrice: '', currency: 'USD', freightAmount: '0', freightCurrency: 'USD', insuranceAmount: '0', insuranceCurrency: 'USD', customsCost: '0', otherCost: '0', incoterm: DEFAULT_INCOTERM };

export default function LandedCostPage() {
  const user = useCurrentUser();
  const [form, setForm] = useState(START);
  const [rates, setRates] = useState({});
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [deals, setDeals] = useState([]);
  const [dealId, setDealId] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(null);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    fetch('/api/conversations').then((response) => {
      if (!response.ok) throw new Error();
      return response.json();
    }).then((rows) => setDeals(rows.filter((row) => row.direction === 'import')))
      .catch(() => setSaveError('دریافت پرونده‌ها ناموفق بود؛ صفحه را تازه‌سازی کنید.'));
  }, []);

  const foreign = [...new Set([form.currency, form.freightCurrency, form.insuranceCurrency])].filter((code) => !['IRT', 'IRR'].includes(code));
  const allocation = allocateByIncoterm(form.incoterm, { freight: Number(form.freightAmount) || 0, insurance: Number(form.insuranceAmount) || 0, importClearance: Number(form.customsCost) || 0 });

  function update(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
    setResult(null); setSaved(null); setSaveError(''); setError('');
  }

  function submit(event) {
    event.preventDefault();
    setResult(null); setSaved(null); setSaveError(''); setError('');
    try {
      const covered = allocateByIncoterm(form.incoterm, {
        freight: Number(form.freightAmount) || 0,
        insurance: Number(form.insuranceAmount) || 0,
        importClearance: Number(form.customsCost) || 0,
      }).included;
      const zero = (currency) => ({ amount: 0, currency });
      setResult({
        ...snapshotLandedCost({
          quantity: Number(form.quantity),
          unitPrice: Number(form.unitPrice),
          currency: form.currency,
          freight: Object.hasOwn(covered, 'mainCarriage') ? zero(form.freightCurrency) : { amount: Number(form.freightAmount), currency: form.freightCurrency },
          insurance: Object.hasOwn(covered, 'insurance') ? zero(form.insuranceCurrency) : { amount: Number(form.insuranceAmount), currency: form.insuranceCurrency },
          customsCost: Object.hasOwn(covered, 'importClearance') ? 0 : Number(form.customsCost),
          otherCost: Number(form.otherCost),
          rates: Object.fromEntries(foreign.map((code) => [code, Number(rates[code])])),
        }),
        incoterm: form.incoterm,
        sellerCovered: Object.keys(covered),
      });
    } catch (issue) { setError(issue.message); }
  }

  async function save() {
    setSaving(true); setSaveError(''); setSaved(null);
    try {
      const response = await fetch(`/api/conversations/${dealId}/cost-estimate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(result.inputs) });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error ?? 'ذخیره برآورد ناموفق بود.');
      setSaved(data);
    } catch (issue) { setSaveError(issue.message); }
    finally { setSaving(false); }
  }

  return <main className="page">
    <header className="page-head">
      <div><p className="eyebrow">ابزار مالی</p><h1 className="page-title">بهای تمام‌شده واردات</h1><p className="page-lead">قیمت خرید و هزینه‌های جانبی را با نرخ‌هایی که خودتان وارد می‌کنید به تومان تبدیل کنید، سپس برآورد را به پرونده وارداتی وصل کنید.</p></div>
    </header>

    <Notice tone="info">این محاسبه دستی است، نه نرخ زنده یا محاسبه رسمی گمرک. نرخ هر ارز «تومان برای یک واحد» است و هر تومان ۱۰ ریال. تعرفه و معافیت خودکار اعمال نمی‌شود.</Notice>

    <div className="split">
      <form onSubmit={submit} className="stack">
        <fieldset disabled={saving} className="stack">
          <section className="pane" aria-labelledby="buy">
            <div className="pane-head"><div><h2 className="pane-title" id="buy">۱ · خرید کالا</h2><p className="pane-note">مقدار و قیمت واحد پیش از هزینه‌های جانبی</p></div></div>
            <div className="form-grid">
              <Field label="مقدار سفارش" type="number" min="0.000001" step="any" required value={form.quantity} onChange={(event) => update('quantity', event.target.value)} />
              <Field label="قیمت خرید هر واحد" type="number" min="0" step="any" required value={form.unitPrice} onChange={(event) => update('unitPrice', event.target.value)} />
              <Field as="select" label="ارز خرید" value={form.currency} onChange={(event) => update('currency', event.target.value)}>{CURRENCIES.map((code) => <option key={code} value={code}>{CURRENCY[code]}</option>)}</Field>
            </div>
          </section>

          <section className="pane" aria-labelledby="ship">
            <div className="pane-head">
              <div><h2 className="pane-title" id="ship">۲ · هزینه‌های محموله</h2><p className="pane-note">مبالغ برای کل محموله، نه هر واحد</p></div>
              <Hint label="اینکوترم">با انتخاب اینکوترم، هزینه‌هایی که فروشنده پوشش می‌دهد خودکار از جمع خریدار حذف می‌شوند.</Hint>
            </div>
            <div className="form-grid">
              <Field as="select" label="اینکوترم قرارداد" value={form.incoterm} onChange={(event) => update('incoterm', event.target.value)}>{Object.entries(INCOTERMS).map(([key, value]) => <option key={key} value={key}>{value.label}</option>)}</Field>
              <Field label="هزینه کل حمل" type="number" min="0" step="any" value={form.freightAmount} onChange={(event) => update('freightAmount', event.target.value)} />
              <Field as="select" label="ارز حمل" value={form.freightCurrency} onChange={(event) => update('freightCurrency', event.target.value)}>{CURRENCIES.map((code) => <option key={code} value={code}>{CURRENCY[code]}</option>)}</Field>
              <Field label="هزینه کل بیمه" type="number" min="0" step="any" value={form.insuranceAmount} onChange={(event) => update('insuranceAmount', event.target.value)} />
              <Field as="select" label="ارز بیمه" value={form.insuranceCurrency} onChange={(event) => update('insuranceCurrency', event.target.value)}>{CURRENCIES.map((code) => <option key={code} value={code}>{CURRENCY[code]}</option>)}</Field>
              <Field label="گمرک و مالیات کل (تومان)" type="number" min="0" step="any" value={form.customsCost} onChange={(event) => update('customsCost', event.target.value)} />
              <Field label="سایر هزینه‌های کل (تومان)" type="number" min="0" step="any" value={form.otherCost} onChange={(event) => update('otherCost', event.target.value)} />
            </div>
          </section>

          <section className="pane" aria-labelledby="rates">
            <div className="pane-head"><div><h2 className="pane-title" id="rates">۳ · نرخ تبدیل دستی</h2><p className="pane-note">یک نرخ برای همه هزینه‌های همان ارز</p></div></div>
            {foreign.length ? <div className="form-grid">{foreign.map((code) => <Field key={code} label={`تومان برای یک ${CURRENCY[code]}`} type="number" min="0.000001" step="any" required value={rates[code] ?? ''} onChange={(event) => { setRates((current) => ({ ...current, [code]: event.target.value })); setResult(null); setSaved(null); setSaveError(''); setError(''); }} />)}</div>
              : <p className="small muted">تبدیل ریال به تومان به‌صورت ثابت انجام می‌شود.</p>}
            {error && <Notice tone="danger" role="alert">{error}</Notice>}
            {Object.keys(allocation.included).length > 0 && <p className="small muted">اینکوترم {form.incoterm}: {Object.keys(allocation.included).map((key) => COST[key] ?? key).join('، ')} بر عهده فروشنده است.</p>}
            <div style={{ marginBlockStart: '.8rem' }}><Button type="submit">محاسبه</Button></div>
          </section>
        </fieldset>
      </form>

      <aside className="stack" style={{ position: 'sticky', top: 'calc(var(--topbar) + 1rem)' }}>
        {!result && <section className="pane pane-glass" style={{ textAlign: 'center', padding: '2rem 1.2rem' }}>
          <p className="eyebrow" style={{ justifyContent: 'center' }}>نتیجه</p>
          <p className="muted small">پس از تکمیل فرم، تفکیک هزینه و بهای هر واحد این‌جا نمایش داده می‌شود.</p>
        </section>}
        {result && <>
          <section className="pane" aria-live="polite" aria-label="نتیجه محاسبه">
            <div className="pane-head"><div><h2 className="pane-title">بهای تمام‌شده</h2><p className="pane-note">تومان · حداکثر دو رقم اعشار</p></div></div>
            <dl className="kv">{Object.entries(result.breakdown).map(([key, value]) => <div key={key} style={{ display: 'contents' }}><dt>{BREAKDOWN[key]}</dt><dd>{num(value, 2)}</dd></div>)}</dl>
            <hr className="rule" style={{ marginBlock: '.7rem' }} />
            <div className="stack" style={{ gap: '.6rem' }}>
              <div><span className="small muted">جمع کل محموله</span><div style={{ fontSize: '1.6rem', fontWeight: 800 }}>{num(result.total, 2)} <span className="small muted">تومان</span></div></div>
              <div><span className="small muted">بهای هر واحد</span><div style={{ fontSize: '1.15rem', fontWeight: 700 }}>{num(result.perUnit, 2)} <span className="small muted">تومان</span></div></div>
            </div>
            {result.sellerCovered.length > 0 && <p className="small muted" style={{ marginBlockStart: '.7rem' }}>هزینه‌های فروشنده ({result.sellerCovered.map((key) => COST[key] ?? key).join('، ')}) در جمع خریدار نیامده‌اند.</p>}
          </section>
          <section className="pane" aria-labelledby="attach">
            <div className="pane-head"><div><h2 className="pane-title" id="attach">اتصال به پرونده</h2><p className="pane-note">آخرین برآورد جایگزین می‌شود</p></div></div>
            <Field as="select" label="پرونده وارداتی" value={dealId} disabled={saving} onChange={(event) => { setDealId(event.target.value); setSaved(null); }}>
              <option value="">انتخاب پرونده</option>
              {deals.map((deal) => <option key={deal.id} value={deal.id}>{deal.contact?.company ?? deal.contact?.name} · {deal.productCode}</option>)}
            </Field>
            {deals.length === 0 && <p className="small muted">برای اتصال، پرونده وارداتی لازم است.</p>}
            <div style={{ marginBlockStart: '.7rem' }}><Button variant="ghost" disabled={user.role === 'viewer' || !dealId || saving || Boolean(saved)} busy={saving} onClick={save}>ذخیره برآورد در پرونده</Button></div>
            {saved && <Notice>برآورد ذخیره شد. <Link href={`/conversations/${saved.conversationId}`}>آماده‌سازی پیش‌فاکتور</Link></Notice>}
            {saveError && <Notice tone="danger" role="alert">{saveError}</Notice>}
          </section>
        </>}
      </aside>
    </div>
  </main>;
}
