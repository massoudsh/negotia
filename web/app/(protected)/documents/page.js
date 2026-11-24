'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { api, post } from '../../../lib/api';
import { DataTable, ErrorNotice, Field, GlassButton, GlassModal, GlassSurface } from '../../components/glass';
import { DOCUMENT_LABEL, DOCUMENT_TYPES } from '../../../../src/trade/reference';

const statusLabel = { registered: 'ثبت‌شده', missing: 'ثبت‌نشده', rejected: 'ردشده' };

export default function DocumentsPage() {
  const [conversations, setConversations] = useState(null);
  const [selectedId, setSelectedId] = useState('');
  const [deal, setDeal] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');
  const [form, setForm] = useState({ type: 'bill_of_lading', reference: '', issuedAt: '', note: '' });
  const [formError, setFormError] = useState('');
  const [modal, setModal] = useState(false);

  useEffect(() => {
    api('/api/conversations')
      .then((rows) => {
        setConversations(rows);
        if (rows.length > 0) setSelectedId(rows[0].id);
      })
      .catch((err) => setError(err.message));
  }, []);

  const load = useCallback(async () => {
    if (!selectedId) return;
    setError('');
    try { setDeal(await api(`/api/conversations/${selectedId}/documents`)); }
    catch (err) { setError(err.message); }
  }, [selectedId]);
  useEffect(() => { setDeal(null); load(); }, [load]);

  async function submit(event) {
    event.preventDefault();
    setBusy('save');
    setFormError('');
    setNotice('');
    try {
      await post(`/api/conversations/${selectedId}/documents`, form);
      setForm({ type: 'bill_of_lading', reference: '', issuedAt: '', note: '' });
      setModal(false);
      setNotice('سند در پرونده ثبت شد. فایل یا نسخه رسمی آن در این سامانه نگهداری نمی‌شود.');
      await load();
    } catch (err) { setFormError(err.message); }
    finally { setBusy(''); }
  }

  const columns = useMemo(() => [
    { key: 'type', label: 'نوع سند', value: row => DOCUMENT_LABEL[row.type] ?? row.type },
    { key: 'reference', label: 'شماره/مرجع', value: row => row.reference },
    { key: 'issued', label: 'تاریخ صدور', value: row => row.issuedAt ?? '', render: row => row.issuedAt ?? '—' },
    { key: 'by', label: 'ثبت‌کننده', value: row => row.registeredBy ?? '—' },
    { key: 'at', label: 'ثبت در سامانه', value: row => row.createdAt, render: row => new Date(row.createdAt).toLocaleString('fa-IR') },
  ], []);

  const conversation = conversations?.find((item) => item.id === selectedId);

  return <main className="page">
    <div className="page-heading"><div><p className="eyebrow">اصلاحیه اسناد تجاری</p><h1>اتاق اسناد پرونده</h1><p className="lead">اسناد الزامی هر پرونده از نوع معامله و شرایط پرداخت محاسبه می‌شود؛ وضعیت آمادگی فقط از اسناد ثبت‌شده به دست می‌آید.</p></div><Link href="/" className="back-link">بازگشت به مرکز فرمان</Link></div>
    <GlassSurface variant="subtle"><p>این بخش شماره و مرجع سند را ثبت می‌کند، نه فایل سند را. آپلود PDF، امضای دیجیتال، دریافت خودکار از بانک یا فورواردر پشتیبانی نمی‌شود و هیچ سندی به‌صورت خودکار صادر یا ارسال نمی‌شود.</p></GlassSurface>
    <ErrorNotice error={error} retry={load} />
    {notice && <p className="result-box ok" role="status">{notice}</p>}
    <Field as="select" label="پرونده تجاری" value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
      {(conversations ?? []).map((item) => <option key={item.id} value={item.id}>{item.contact?.company ?? item.contact?.name} · {item.productCode}</option>)}
    </Field>
    {!conversations && !error && <div className="skeleton" role="status" aria-label="بارگذاری اسناد" />}
    {conversations?.length === 0 && <p className="empty">هنوز پرونده‌ای برای ثبت سند وجود ندارد.</p>}
    {deal && <>
      <GlassSurface className="section">
        <div className="section-header"><div><h2>آمادگی اسناد</h2><span className="section-kicker">{deal.readiness.readyCount.toLocaleString('fa-IR')} از {deal.readiness.total.toLocaleString('fa-IR')} سند الزامی</span></div><GlassButton onClick={() => { setFormError(''); setModal(true); }}>ثبت سند جدید</GlassButton></div>
        <p className={deal.readiness.ready ? 'result-box ok' : 'result-box warn'}>{deal.readiness.note}</p>
        <div className="pipeline-bars">
          <meter min={0} max={deal.readiness.total} value={deal.readiness.readyCount} aria-label={`آمادگی اسناد: ${deal.readiness.readyCount} از ${deal.readiness.total}`} />
        </div>
        <h3>اسناد الزامی</h3>
        <ul className="agent-list">{deal.readiness.required.map((item) => {
          const present = deal.readiness.present.some((entry) => entry.key === item.key);
          return <li key={item.key}><span aria-hidden="true">{present ? '✔' : '✕'}</span> <bdi>{item.label}</bdi> — {present ? 'ثبت شده' : 'ثبت نشده'}</li>;
        })}</ul>
      </GlassSurface>
      <GlassSurface className="section">
        <h2>اسناد ثبت‌شده این پرونده</h2>
        <DataTable rows={deal.documents} columns={columns} caption={`اسناد ${conversation?.productCode ?? ''}`} />
        {deal.documents.length === 0 && <p className="empty">برای این پرونده سندی ثبت نشده است.</p>}
      </GlassSurface>
    </>}
    {conversation && <p className="muted small"><Link href={`/conversations/${conversation.id}`}>بازگشت به پرونده {conversation.contact?.company ?? conversation.productCode}</Link></p>}
    <GlassModal open={modal} title="ثبت سند در پرونده" onClose={() => { if (!busy) setModal(false); }}>
      <form onSubmit={submit}>
        <fieldset className="calculator-fields" disabled={Boolean(busy)}>
          <Field as="select" label="نوع سند" value={form.type} onChange={(event) => setForm((current) => ({ ...current, type: event.target.value }))}>
            {DOCUMENT_TYPES.map((type) => <option key={type.key} value={type.key}>{type.label}</option>)}
          </Field>
          <Field label="شماره یا مرجع سند" required maxLength={200} value={form.reference} onChange={(event) => setForm((current) => ({ ...current, reference: event.target.value }))} />
          <Field label="تاریخ صدور (اختیاری، میلادی)" type="date" value={form.issuedAt} onChange={(event) => setForm((current) => ({ ...current, issuedAt: event.target.value }))} />
          <Field as="textarea" label="یادداشت (اختیاری)" maxLength={500} value={form.note} onChange={(event) => setForm((current) => ({ ...current, note: event.target.value }))} />
          {formError && <p className="field-error" role="alert">{formError}</p>}
          <p className="muted small">وضعیت سندی که ثبت می‌کنید «ثبت‌شده» است؛ این ادعا که سند معتبر یا تأییدشده است نیست.</p>
          <GlassButton type="submit" busy={busy === 'save'}>ثبت سند</GlassButton>
        </fieldset>
      </form>
    </GlassModal>
  </main>;
}
