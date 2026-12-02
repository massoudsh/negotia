'use client';

import { useState } from 'react';
import { Badge, Button, DataTable, Field, Hint, Notice } from '../../ui/primitives';
import { post } from '../../../lib/api';
import { INCOTERMS } from '../../../../src/trade/incoterms';
import { num } from '../../ui/format';

const blank = () => ({ supplier: '', incoterm: 'FOB', unitPrice: '', quantity: '', freight: '0', insurance: '0', importClearance: '0', leadTimeDays: '', moq: '', paymentTerms: '' });
const show = (value) => (value == null ? '—' : num(value, 2));

export default function QuotesPage() {
  const [quotes, setQuotes] = useState([blank(), blank()]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function update(index, key, value) {
    setQuotes((current) => current.map((quote, position) => (position === index ? { ...quote, [key]: value } : quote)));
    setResult(null); setError('');
  }
  function add() { if (quotes.length < 20) setQuotes((current) => [...current, blank()]); }
  function remove(index) { setQuotes((current) => current.filter((_, position) => position !== index)); setResult(null); }

  async function submit(event) {
    event.preventDefault();
    setBusy(true); setError(''); setResult(null);
    try {
      const payload = quotes.map((quote) => ({
        supplier: quote.supplier,
        incoterm: quote.incoterm,
        unitPrice: Number(quote.unitPrice),
        quantity: Number(quote.quantity),
        freight: Number(quote.freight) || 0,
        insurance: Number(quote.insurance) || 0,
        importClearance: Number(quote.importClearance) || 0,
        leadTimeDays: quote.leadTimeDays === '' ? undefined : Number(quote.leadTimeDays),
        moq: quote.moq === '' ? undefined : Number(quote.moq),
        paymentTerms: quote.paymentTerms || undefined,
      }));
      setResult((await post('/api/quotes/compare', { quotes: payload })).quotes);
    } catch (issue) { setError(issue.message); }
    finally { setBusy(false); }
  }

  const columns = [
    { key: 'rank', label: 'رتبه', value: (row) => row.rank, render: (row) => row.isCheapest ? <Badge status="approved">کم‌هزینه‌ترین</Badge> : num(row.rank) },
    { key: 'supplier', label: 'تأمین‌کننده', value: (row) => row.supplier },
    { key: 'incoterm', label: 'اینکوترم', value: (row) => row.incoterm },
    { key: 'goods', label: 'بهای کالا', value: (row) => row.goods, render: (row) => show(row.goods) },
    { key: 'ancillary', label: 'هزینه خریدار', value: (row) => row.ancillary, render: (row) => show(row.ancillary) },
    { key: 'total', label: 'جمع تحویل‌شده', value: (row) => row.total, render: (row) => <strong>{show(row.total)}</strong> },
    { key: 'diff', label: 'اختلاف', value: (row) => row.difference, render: (row) => show(row.difference) },
    { key: 'lead', label: 'تحویل (روز)', value: (row) => row.leadTimeDays, render: (row) => show(row.leadTimeDays) },
    { key: 'moq', label: 'حداقل سفارش', value: (row) => row.moq, render: (row) => row.moq == null ? '—' : `${show(row.moq)}${row.meetsMoq ? '' : ' · کمتر از MOQ'}` },
  ];
  const best = result?.[0];

  return <main className="page">
    <header className="page-head">
      <div><p className="eyebrow">مسیر واردات</p><h1 className="page-title">مقایسه تأمین‌کنندگان</h1><p className="page-lead">پیشنهادها بر پایه بهای کل تحویل‌شده مقایسه می‌شوند، نه قیمت واحد. هزینه‌هایی که فروشنده پوشش می‌دهد دوباره اضافه نمی‌شوند.</p></div>
    </header>

    <Notice tone="info">مبالغ را در یک ارز و واحد مشترک وارد کنید. نرخ ارز، تعرفه گمرکی و کرایه حمل خودکار به‌دست نمی‌آید و هیچ پیشنهادی به سفارش تبدیل نمی‌شود.</Notice>
    {error && <Notice tone="danger" role="alert">{error}</Notice>}

    <form onSubmit={submit}>
      <fieldset disabled={busy} className="stack">
        <div className="grid-2">
          {quotes.map((quote, index) => <section className="pane" key={index} aria-labelledby={`quote-${index}`}>
            <div className="pane-head">
              <div><h2 className="pane-title" id={`quote-${index}`}>پیشنهاد {index + 1}</h2><p className="pane-note">{quote.supplier || 'بدون نام'}</p></div>
              {quotes.length > 1 && <Button variant="quiet" size="sm" onClick={() => remove(index)}>حذف</Button>}
            </div>
            <div className="stack">
              <Field label="نام تأمین‌کننده" required maxLength={120} value={quote.supplier} onChange={(event) => update(index, 'supplier', event.target.value)} />
              <Field as="select" label="اینکوترم" hint="تعیین می‌کند کدام هزینه‌های حمل، بیمه و ترخیص در برآورد به خریدار تخصیص یابد." value={quote.incoterm} onChange={(event) => update(index, 'incoterm', event.target.value)}>
                {Object.entries(INCOTERMS).map(([key, value]) => <option key={key} value={key}>{value.label}</option>)}
              </Field>
              <div className="form-grid">
                <Field label="قیمت واحد" type="number" min="0.000001" step="any" required value={quote.unitPrice} onChange={(event) => update(index, 'unitPrice', event.target.value)} />
                <Field label="مقدار سفارش" type="number" min="0.000001" step="any" required value={quote.quantity} onChange={(event) => update(index, 'quantity', event.target.value)} />
                <Field label="کرایه حمل" type="number" min="0" step="any" value={quote.freight} onChange={(event) => update(index, 'freight', event.target.value)} />
                <Field label="بیمه" type="number" min="0" step="any" value={quote.insurance} onChange={(event) => update(index, 'insurance', event.target.value)} />
                <Field label="ترخیص و گمرک" type="number" min="0" step="any" value={quote.importClearance} onChange={(event) => update(index, 'importClearance', event.target.value)} />
                <Field label="تحویل (روز)" type="number" min="0" step="any" value={quote.leadTimeDays} onChange={(event) => update(index, 'leadTimeDays', event.target.value)} />
                <Field label="حداقل سفارش" type="number" min="0" step="any" value={quote.moq} onChange={(event) => update(index, 'moq', event.target.value)} />
                <Field as="select" label="شرایط پرداخت" value={quote.paymentTerms} onChange={(event) => update(index, 'paymentTerms', event.target.value)}>
                  <option value="">نامشخص</option><option value="advance_payment">پیش‌پرداخت</option><option value="lc">اعتبار اسنادی</option><option value="credit_30">اعتبار ۳۰ روز</option><option value="credit_90">اعتبار ۹۰ روز</option>
                </Field>
              </div>
            </div>
          </section>)}
        </div>
        <div className="btn-row">
          <Button variant="ghost" onClick={add} disabled={quotes.length >= 20}>افزودن پیشنهاد</Button>
          <Button type="submit" busy={busy}>مقایسه</Button>
          <Hint label="حداکثر پیشنهاد">در هر مقایسه حداکثر ۲۰ پیشنهاد پشتیبانی می‌شود. مبالغ باید در یک ارز باشند.</Hint>
        </div>
      </fieldset>
    </form>

    {result && <section className="pane" aria-labelledby="result-title">
      <div className="pane-head">
        <div><h2 className="pane-title" id="result-title">نتیجه مقایسه</h2><p className="pane-note">مرتب‌سازی بر پایه جمع تحویل‌شده، سپس زمان تحویل</p></div>
        {best && <Badge status="approved">{best.supplier}</Badge>}
      </div>
      <DataTable rows={result} columns={columns} caption="پیشنهادها بر اساس بهای کل تحویل‌شده" />
      <p className="small muted" style={{ marginBlockStart: '.8rem' }}>قیمت واحد ارزان‌تر همیشه کم‌هزینه‌ترین گزینه نیست؛ مقدار MOQ و زمان تحویل را جدا بررسی کنید.</p>
    </section>}
  </main>;
}
