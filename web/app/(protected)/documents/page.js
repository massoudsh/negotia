'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Button, DataTable, Empty, Field, Hint, Modal, Notice } from '../../ui/primitives';
import { api, post } from '../../../lib/api';
import { DOCUMENT_LABEL, DOCUMENT_TYPES } from '../../../../src/trade/reference';
import { moment, num } from '../../ui/format';

export default function DocumentsPage() {
  const [deals, setDeals] = useState(null);
  const [selected, setSelected] = useState('');
  const [record, setRecord] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ type: 'bill_of_lading', reference: '', issuedAt: '', note: '' });
  const [formError, setFormError] = useState('');

  useEffect(() => {
    api('/api/conversations').then((rows) => {
      setDeals(rows);
      const linked = new URLSearchParams(window.location.search).get('deal');
      if (rows.length) setSelected(rows.find((row) => row.id === linked)?.id ?? rows[0].id);
    }).catch((issue) => setError(issue.message));
  }, []);

  const load = useCallback(async () => {
    if (!selected) return;
    setError('');
    try { setRecord(await api(`/api/conversations/${selected}/documents`)); }
    catch (issue) { setError(issue.message); }
  }, [selected]);
  useEffect(() => { setRecord(null); load(); }, [load]);

  async function submit(event) {
    event.preventDefault();
    setBusy(true); setFormError(''); setNotice('');
    try {
      await post(`/api/conversations/${selected}/documents`, form);
      setForm({ type: 'bill_of_lading', reference: '', issuedAt: '', note: '' });
      setModal(false);
      setNotice('سند در پرونده ثبت شد. فایل یا نسخه رسمی آن در این سامانه نگهداری نمی‌شود.');
      await load();
    } catch (issue) { setFormError(issue.message); }
    finally { setBusy(false); }
  }

  const columns = useMemo(() => [
    { key: 'type', label: 'نوع سند', value: (row) => DOCUMENT_LABEL[row.type] ?? row.type },
    { key: 'reference', label: 'شماره یا مرجع', value: (row) => row.reference },
    { key: 'issued', label: 'تاریخ صدور', value: (row) => row.issuedAt ?? '—' },
    { key: 'by', label: 'ثبت‌کننده', value: (row) => row.registeredBy ?? '—' },
    { key: 'at', label: 'ثبت در سامانه', value: (row) => row.createdAt, render: (row) => moment(row.createdAt) },
  ], []);

  const current = deals?.find((item) => item.id === selected);
  const ready = record?.readiness;

  return <main className="page">
    <header className="page-head">
      <div>
        <p className="eyebrow">اتاق اسناد</p>
        <h1 className="page-title">آمادگی اسناد پرونده</h1>
        <p className="page-lead">اسناد الزامی از جهت معامله، شرایط پرداخت و اینکوترم محاسبه می‌شود. وضعیت آمادگی فقط از اسناد ثبت‌شده به دست می‌آید.</p>
      </div>
      <div className="head-actions"><Button onClick={() => { setFormError(''); setModal(true); }} disabled={!selected}>ثبت سند</Button></div>
    </header>

    <Notice tone="info">این بخش شماره و مرجع سند را ثبت می‌کند، نه فایل را. آپلود PDF، امضای دیجیتال و دریافت خودکار از بانک یا فورواردر پشتیبانی نمی‌شود.</Notice>
    {error && <Notice tone="danger" role="alert">{error} <Button variant="ghost" size="sm" onClick={load}>تلاش مجدد</Button></Notice>}
    {notice && <Notice>{notice}</Notice>}

    <section className="pane" aria-labelledby="picked">
      <div className="section-head" style={{ marginBottom: 0 }}>
        <div style={{ minWidth: 'min(100%, 340px)', flex: 1 }}>
          <Field as="select" id="deal-picker" label="پرونده تجاری" value={selected} onChange={(event) => { setSelected(event.target.value); setNotice(''); }} disabled={!deals}>
            {(deals ?? []).map((item) => <option key={item.id} value={item.id}>{item.contact?.company ?? item.contact?.name} · {item.productCode}</option>)}
          </Field>
        </div>
        {current && <Link href={`/conversations/${current.id}`} className="btn btn-ghost btn-sm">باز کردن پرونده</Link>}
      </div>
      {deals?.length === 0 && <Empty title="پرونده‌ای برای ثبت سند نیست" />}
      {!deals && !error && <div className="skeleton" role="status" aria-label="در حال بارگذاری پرونده‌ها" />}
    </section>

    {record && <>
      <section className="pane" aria-labelledby="readiness">
        <div className="pane-head">
          <div><h2 className="pane-title" id="readiness">آمادگی اسناد</h2><p className="pane-note">{num(ready.readyCount)} از {num(ready.total)} سند الزامی ثبت شده است.</p></div>
          <Hint label="محاسبه آمادگی">سند ردشده یا گم‌شده در شمارش «ثبت‌شده» نمی‌آید. این چک‌لیست جایگزین اعتبارسنجی رسمی اسناد نیست.</Hint>
        </div>
        <meter className="meter" min={0} max={Math.max(ready.total, 1)} value={ready.readyCount} aria-label={`آمادگی اسناد: ${ready.readyCount} از ${ready.total}`} />
        <div className="grid-2" style={{ marginBlockStart: '1rem' }}>
          <div>
            <h3 className="section-title" style={{ marginBlockEnd: '.5rem' }}>اسناد الزامی</h3>
            <ul className="plain-list">{ready.required.map((item) => {
              const present = ready.present.some((entry) => entry.key === item.key);
              return <li key={item.key} className="row-link" style={{ cursor: 'default' }}>
                <span className="row-icon" data-tone={present ? 'ok' : 'warn'}>{present ? '✓' : '✕'}</span>
                <span className="grow"><strong>{item.label}</strong><small>{present ? 'ثبت شده' : 'ثبت نشده'}</small></span>
              </li>;
            })}</ul>
          </div>
          <div className="output" data-tone={ready.ready ? 'ok' : 'warn'} style={{ alignSelf: 'start' }}>
            <h3>{ready.ready ? 'همه اسناد الزامی ثبت شده‌اند' : 'سند الزامی ثبت‌نشده وجود دارد'}</h3>
            <p>{ready.note}</p>
          </div>
        </div>
      </section>

      <section className="pane" aria-labelledby="registered">
        <div className="pane-head"><div><h2 className="pane-title" id="registered">اسناد ثبت‌شده</h2><p className="pane-note">{current?.productCode}</p></div></div>
        <DataTable rows={record.documents} columns={columns} caption={`اسناد ${current?.productCode ?? ''}`} />
      </section>
    </>}

    <Modal open={modal} title="ثبت سند در پرونده" onClose={() => { if (!busy) setModal(false); }}>
      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          <div className="stack">
            <Field as="select" label="نوع سند" value={form.type} onChange={(event) => setForm((value) => ({ ...value, type: event.target.value }))}>
              {DOCUMENT_TYPES.map((type) => <option key={type.key} value={type.key}>{type.label}</option>)}
            </Field>
            <Field label="شماره یا مرجع سند" required maxLength={200} value={form.reference} onChange={(event) => setForm((value) => ({ ...value, reference: event.target.value }))} />
            <Field label="تاریخ صدور (اختیاری، میلادی)" type="date" value={form.issuedAt} onChange={(event) => setForm((value) => ({ ...value, issuedAt: event.target.value }))} />
            <Field as="textarea" label="یادداشت (اختیاری)" maxLength={500} value={form.note} onChange={(event) => setForm((value) => ({ ...value, note: event.target.value }))} />
          </div>
          {formError && <p className="field-error" role="alert">{formError}</p>}
          <p className="small muted" style={{ marginBlock: '.6rem' }}>وضعیت سندی که ثبت می‌کنید «ثبت‌شده» است؛ به معنای تأیید اعتبار یا اصالت سند نیست.</p>
          <div className="btn-row"><Button type="submit" busy={busy}>ثبت سند</Button><Button variant="ghost" disabled={busy} onClick={() => setModal(false)}>انصراف</Button></div>
        </fieldset>
      </form>
    </Modal>
  </main>;
}
