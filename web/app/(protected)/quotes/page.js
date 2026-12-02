'use client';

import { useState } from 'react';
import Link from 'next/link';
import { post } from '../../../lib/api';
import { DataTable, ErrorNotice, Field, GlassButton, GlassSurface } from '../../components/glass';
import { INCOTERMS } from '../../../../src/trade/incoterms';

const blank = () => ({ supplier: '', incoterm: 'FOB', unitPrice: '', quantity: '', freight: '0', insurance: '0', importClearance: '0', leadTimeDays: '', moq: '', paymentTerms: '' });
const format = (value) => (value == null ? '—' : Number(value).toLocaleString('fa-IR', { maximumFractionDigits: 2 }));

export default function QuotesPage() {
  const [quotes, setQuotes] = useState([blank(), blank()]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function update(index, key, value) {
    setQuotes((current) => current.map((quote, position) => (position === index ? { ...quote, [key]: value } : quote)));
    setResult(null);
    setError('');
  }
  function add() { if (quotes.length < 20) setQuotes((current) => [...current, blank()]); }
  function remove(index) { setQuotes((current) => current.filter((_, position) => position !== index)); setResult(null); }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setResult(null);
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
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  const columns = [
    { key: 'rank', label: 'رتبه', value: row => row.rank, render: row => row.isCheapest ? '۱ · کم‌هزینه‌ترین' : row.rank.toLocaleString('fa-IR') },
    { key: 'supplier', label: 'تأمین‌کننده', value: row => row.supplier },
    { key: 'incoterm', label: 'اینکوترم', value: row => row.incoterm },
    { key: 'goods', label: 'بهای کالا', value: row => row.goods, render: row => format(row.goods) },
    { key: 'ancillary', label: 'هزینه‌های خریدار', value: row => row.ancillary, render: row => format(row.ancillary) },
    { key: 'total', label: 'جمع تحویل‌شده', value: row => row.total, render: row => format(row.total) },
    { key: 'diff', label: 'اختلاف با کم‌هزینه‌ترین', value: row => row.difference, render: row => format(row.difference) },
    { key: 'lead', label: 'زمان تحویل (روز)', value: row => row.leadTimeDays, render: row => format(row.leadTimeDays) },
    { key: 'moq', label: 'حداقل سفارش', value: row => row.moq, render: row => row.moq == null ? '—' : `${format(row.moq)}${row.meetsMoq ? '' : ' ⚠ کمتر از MOQ'}` },
  ];

  return <main className="page">
    <div className="page-heading"><div><p className="eyebrow">مسیر واردات · مقایسه تأمین‌کننده</p><h1>مقایسه پیشنهاد تأمین‌کنندگان</h1><p className="lead">پیشنهادها بر پایه بهای کل تحویل‌شده مقایسه می‌شوند، نه قیمت واحد؛ هزینه‌هایی که فروشنده پوشش می‌دهد دوباره اضافه نمی‌شوند.</p></div><Link href="/" className="back-link">بازگشت به مرکز فرمان</Link></div>
    <GlassSurface variant="subtle"><p>مبالغ را در یک ارز و واحد مشترک وارد کنید. این ابزار نرخ ارز، تعرفه گمرکی یا حمل را خودکار به‌دست نمی‌آورد و هیچ پیشنهادی را به سفارش تبدیل نمی‌کند.</p></GlassSurface>
    <ErrorNotice error={error} />
    <form onSubmit={submit}>
      <fieldset className="calculator-fields" disabled={busy}>
        {quotes.map((quote, index) => <GlassSurface className="section" key={index}>
          <div className="section-header"><h2>پیشنهاد {index + 1}</h2>{quotes.length > 1 && <GlassButton onClick={() => remove(index)}>حذف</GlassButton>}</div>
          <div className="grid-2">
            <Field label="نام تأمین‌کننده" required maxLength={120} value={quote.supplier} onChange={(event) => update(index, 'supplier', event.target.value)} />
            <Field as="select" label="اینکوترم" help="این شرط تعیین می‌کند کدام هزینه‌های حمل، بیمه و ترخیص در برآورد به خریدار تخصیص پیدا می‌کند." value={quote.incoterm} onChange={(event) => update(index, 'incoterm', event.target.value)}>{Object.entries(INCOTERMS).map(([key, value]) => <option key={key} value={key}>{value.label}</option>)}</Field>
            <Field label="قیمت واحد" type="number" min="0.000001" step="any" required value={quote.unitPrice} onChange={(event) => update(index, 'unitPrice', event.target.value)} />
            <Field label="مقدار سفارش" type="number" min="0.000001" step="any" required value={quote.quantity} onChange={(event) => update(index, 'quantity', event.target.value)} />
            <Field label="کرایه حمل اصلی" type="number" min="0" step="any" value={quote.freight} onChange={(event) => update(index, 'freight', event.target.value)} />
            <Field label="بیمه محموله" type="number" min="0" step="any" value={quote.insurance} onChange={(event) => update(index, 'insurance', event.target.value)} />
            <Field label="ترخیص و گمرک" type="number" min="0" step="any" value={quote.importClearance} onChange={(event) => update(index, 'importClearance', event.target.value)} />
            <Field label="زمان تحویل (روز)" type="number" min="0" step="any" value={quote.leadTimeDays} onChange={(event) => update(index, 'leadTimeDays', event.target.value)} />
            <Field label="حداقل سفارش" type="number" min="0" step="any" value={quote.moq} onChange={(event) => update(index, 'moq', event.target.value)} />
            <Field as="select" label="شرایط پرداخت" value={quote.paymentTerms} onChange={(event) => update(index, 'paymentTerms', event.target.value)}><option value="">نامشخص</option><option value="advance_payment">پیش‌پرداخت</option><option value="lc">اعتبار اسنادی</option><option value="credit_30">اعتبار ۳۰ روز</option><option value="credit_90">اعتبار ۹۰ روز</option></Field>
          </div>
        </GlassSurface>)}
        <div className="btn-row"><GlassButton onClick={add} disabled={quotes.length >= 20}>افزودن پیشنهاد</GlassButton><GlassButton type="submit" busy={busy}>مقایسه</GlassButton></div>
      </fieldset>
    </form>
    {result && <GlassSurface className="section"><h2>نتیجه مقایسه</h2><DataTable rows={result} columns={columns} caption="پیشنهادها بر اساس بهای کل تحویل‌شده" /><p className="muted small">هزینه‌هایی که فروشنده در هر اینکوترم پوشش می‌دهد به جمع خریدار اضافه نمی‌شود؛ بنابراین قیمت واحد ارزان‌تر همیشه کم‌هزینه‌ترین گزینه نیست.</p></GlassSurface>}
  </main>;
}
