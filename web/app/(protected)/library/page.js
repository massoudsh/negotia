'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Button, DataTable, Empty, Field, Notice } from '../../ui/primitives';
import { api } from '../../../lib/api';
import { num } from '../../ui/format';

export default function LibraryPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  async function load() {
    setError('');
    try {
      const [library, conversations] = await Promise.all([api('/api/library'), api('/api/conversations')]);
      setData({ ...library, conversations });
    } catch (issue) { setError(issue.message); }
  }
  useEffect(() => { load(); }, []);

  const matches = (row) => Object.values(row).filter((value) => typeof value === 'string').join(' ').toLowerCase().includes(query.toLowerCase());
  const contacts = useMemo(() => (data?.contacts ?? []).filter(matches), [data, query]);
  const products = useMemo(() => (data?.products ?? []).filter(matches), [data, query]);
  const terms = useMemo(() => (data?.terms ?? []).filter((term) => term.toLowerCase().includes(query.toLowerCase())), [data, query]);
  const links = (predicate) => <div className="stack" style={{ gap: '.15rem' }}>{data.conversations.filter(predicate).map((row) => <Link key={row.id} href={`/conversations/${row.id}`} className="small"><bdi>{row.productCode}</bdi></Link>)}</div>;

  return <main className="page">
    <header className="page-head">
      <div><p className="eyebrow">زمینه تجارت</p><h1 className="page-title">طرف‌ها، محصولات و شرایط</h1><p className="page-lead">رکوردهای ثبت‌شده فضای کاری. این صفحه فقط خواندنی است؛ سیاست تجاری از این‌جا ویرایش نمی‌شود.</p></div>
    </header>

    {error && <Notice tone="danger" role="alert">{error} <Button variant="ghost" size="sm" onClick={load}>تلاش مجدد</Button></Notice>}
    <div style={{ minWidth: 'min(100%, 360px)' }}><Field label="جست‌وجو" type="search" placeholder="نام، شرکت، محصول یا شرایط پرداخت" value={query} onChange={(event) => setQuery(event.target.value)} /></div>

    {!data && !error && <div className="skeleton" role="status" aria-label="در حال بارگذاری کتابخانه" />}
    {data && <>
      <section className="pane" aria-labelledby="contacts-title">
        <div className="pane-head"><div><h2 className="pane-title" id="contacts-title">طرف‌های تجاری</h2><p className="pane-note">{num(contacts.length)} رکورد</p></div></div>
        {contacts.length ? <DataTable rows={contacts} caption="طرف‌های ثبت‌شده" columns={[
          { key: 'name', label: 'نام', value: (row) => row.name },
          { key: 'company', label: 'شرکت', value: (row) => row.company },
          { key: 'email', label: 'ایمیل', value: (row) => row.email },
          { key: 'country', label: 'بازار', value: (row) => row.country },
          { key: 'deals', label: 'پرونده‌ها', render: (row) => links((deal) => deal.contactId === row.id) },
        ]} /> : <Empty title="طرفی با این جست‌وجو نیست" />}
      </section>

      <section className="pane" aria-labelledby="products-title">
        <div className="pane-head"><div><h2 className="pane-title" id="products-title">محصولات</h2><p className="pane-note">{num(products.length)} رکورد</p></div></div>
        {products.length ? <DataTable rows={products} caption="کاتالوگ ثبت‌شده" columns={[
          { key: 'code', label: 'کد محصول', value: (row) => row.code },
          { key: 'name', label: 'نام', value: (row) => row.name },
          { key: 'unit', label: 'واحد', value: (row) => row.unit },
          { key: 'deals', label: 'پرونده‌ها', render: (row) => links((deal) => deal.productCode === row.code) },
        ]} /> : <Empty title="محصولی با این جست‌وجو نیست" />}
      </section>

      <section className="pane" aria-labelledby="terms-title">
        <div className="pane-head"><div><h2 className="pane-title" id="terms-title">شرایط پرداخت پذیرفته‌شده</h2><p className="pane-note mono">{data.source}</p></div></div>
        {terms.length ? <div className="btn-row">{terms.map((term) => <span className="badge badge-info" key={term}><bdi>{term}</bdi></span>)}</div> : <Empty title="شرطی با این جست‌وجو نیست" />}
        <p className="small muted" style={{ marginBlockStart: '.8rem' }}>سیاست جاری بدون تاریخچه نسخه یا زمان تغییر ذخیره می‌شود. زبان ترجیحی، مشخصات تفصیلی کالا، تاریخچه قیمت و قالب قرارداد در مدل داده وجود ندارند.</p>
      </section>
    </>}
  </main>;
}
