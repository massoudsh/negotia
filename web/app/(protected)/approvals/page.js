'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useCurrentUser } from '../../ui/shell';
import { Badge, Button, Empty, Field, Hint, Modal, Notice, Segmented } from '../../ui/primitives';
import { api, post } from '../../../lib/api';
import { day, moment, num } from '../../ui/format';

const TYPE = { message: 'پیام تجاری', proforma: 'پیش‌فاکتور' };
const FILTERS = [['all', 'همه'], ['pending', 'در انتظار'], ['approved', 'تأییدشده'], ['rejected', 'ردشده']];

export default function ApprovalsPage() {
  const user = useCurrentUser();
  const canReview = ['admin', 'reviewer'].includes(user.role);
  const [records, setRecords] = useState(null);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [filter, setFilter] = useState('all');
  const [decision, setDecision] = useState(null);
  const [reason, setReason] = useState('');
  const [limit, setLimit] = useState(20);

  const [requestId, setRequestId] = useState('');
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('status') === 'pending') setFilter('pending');
    setRequestId(params.get('request') ?? '');
  }, []);

  const load = useCallback(async () => {
    try { setError(''); setRecords(await api('/api/approvals')); }
    catch (issue) { setError(issue.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function submit() {
    setBusyId(decision.record.id);
    setError('');
    try {
      await post(`/api/approvals/${decision.record.id}`, { decision: decision.value, reason });
      setDecision(null); setReason('');
      await load();
    } catch (issue) { setError(issue.message); }
    finally { setBusyId(null); }
  }

  const visible = useMemo(() => (records ?? []).filter((item) => requestId ? item.id === requestId : filter === 'all' || item.status === filter), [records, filter, requestId]);
  const count = (status) => (records ?? []).filter((item) => item.status === status).length;

  return <main className="page">
    <header className="page-head">
      <div>
        <p className="eyebrow">کنترل انسانی</p>
        <h1 className="page-title">صف تأیید</h1>
        <p className="page-lead">هر پیام و پیش‌فاکتور پیش از هر اقدام بیرونی از این‌جا عبور می‌کند. تصمیم با نام حساب شما ثبت می‌شود و ارسال یا سفارش نمی‌سازد.</p>
      </div>
      <div className="head-actions"><Badge status="pending">{num(count('pending'))} در انتظار</Badge></div>
    </header>

    {error && <Notice tone="danger" role="alert">{error} <Button variant="ghost" size="sm" onClick={load}>تلاش مجدد</Button></Notice>}
    {!canReview && <Notice tone="info">نقش شما فقط مشاهده است؛ ثبت تصمیم به مدیر یا بازبین نیاز دارد.</Notice>}

    <section className="stat-grid" aria-label="آمار تصمیم‌ها">
      {[['در انتظار بررسی', count('pending'), 'نیازمند تصمیم', 'pending'], ['تأییدشده', count('approved'), 'در این فضای کاری', 'approved'], ['ردشده', count('rejected'), 'با سیاست هم‌راستا نبود', 'rejected'], ['کل درخواست‌ها', (records ?? []).length, 'پیام و پیش‌فاکتور', '']].map(([label, value, note, status]) => (
        <article className="stat" key={label} data-tone={status === 'pending' ? 'warn' : undefined}>
          <span className="stat-label">{label}</span>
          <strong className="stat-value">{records ? num(value) : '—'}</strong>
          <span className="stat-note">{note}</span>
        </article>
      ))}
    </section>

    <section className="pane" aria-labelledby="queue-title">
      <div className="section-head">
        <div><h2 className="pane-title" id="queue-title">درخواست‌ها</h2><p className="pane-note">{records ? `${num(visible.length)} در فیلتر فعلی` : 'در حال بارگذاری'}</p></div>
        <div style={{ display: 'flex', gap: '.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {requestId ? <Button variant="ghost" onClick={() => {
            window.history.replaceState(null, '', '/approvals');
            setRequestId('');
          }}>نمایش همه درخواست‌ها</Button> : <Segmented value={filter} onChange={setFilter} options={FILTERS} label="فیلتر وضعیت" />}
          <Hint label="تصمیم تأیید">تأیید فقط وضعیت درخواست را تغییر می‌دهد؛ پیام ارسال نمی‌شود و سفارشی ساخته نمی‌شود.</Hint>
        </div>
      </div>

      {records === null && <div className="skeleton" role="status" aria-label="در حال بارگذاری درخواست‌ها" />}
      {records?.length === 0 && <Empty title="درخواست تأییدی وجود ندارد">وقتی پیش‌فاکتور یا پیش‌نویسی ثبت شود، این‌جا نمایش داده می‌شود.</Empty>}
      {records?.length > 0 && visible.length === 0 && <Empty title="در این فیلتر درخواستی نیست" />}

      <div className="stack">
        {visible.slice(0, limit).map((record) => <article key={record.id} className="pane pane-glass" style={{ padding: '1.1rem' }}>
          <div className="pane-head" style={{ marginBlockEnd: '.7rem' }}>
            <div style={{ display: 'flex', gap: '.6rem', alignItems: 'center' }}>
              <span className="row-icon" data-tone={record.type === 'proforma' ? 'accent' : 'info'}>{record.type === 'proforma' ? '₪' : '✎'}</span>
              <div><strong>{TYPE[record.type] ?? record.type}</strong><p className="pane-note mono">{record.id.slice(0, 8)}</p></div>
            </div>
            <Badge status={record.status} />
          </div>

          {record.payload.costEstimate && <div className="output" style={{ marginBlockEnd: '.7rem' }}>
            <h3>برآورد بهای تمام‌شده (نرخ دستی)</h3>
            <p>جمع: {num(record.payload.costEstimate.total)} تومان · هر واحد: {num(record.payload.costEstimate.perUnit)} تومان</p>
            <p className="small">مقدار {num(record.payload.costEstimate.inputs.quantity)} · خرید هر واحد {record.payload.costEstimate.inputs.unitPrice} {record.payload.costEstimate.inputs.currency} · ثبت {moment(record.payload.costEstimate.createdAt)}</p>
            <p className="small">این نسخه مستقل از تغییرات بعدی برآورد پرونده است و مبلغ پیش‌فاکتور را جایگزین نمی‌کند.</p>
          </div>}

          {record.type === 'message' && <div className="output" style={{ marginBlockEnd: '.7rem' }}>
            <h3>نسخه بازبینی‌شده · ارسال‌نشده</h3>
            <p className="small">گیرنده: <bdi>{record.payload.recipient}</bdi></p>
            <p className="pre" dir="auto">{record.payload.text}</p>
            <details><summary>نسخه اولیه پیش از ویرایش</summary><p className="pre" dir="auto">{record.payload.originalText}</p></details>
          </div>}

          <details><summary className="small muted">داده کامل نسخه ثبت‌شده</summary><pre className="mono" style={{ overflowX: 'auto', fontSize: '.72rem' }}>{JSON.stringify(record.payload, null, 2)}</pre></details>

          <hr className="rule" style={{ marginBlock: '.7rem' }} />
          <div className="section-head" style={{ marginBottom: 0 }}>
            {record.status === 'pending' ? <div className="btn-row">
              <Button variant="ok" disabled={!canReview || busyId !== null} onClick={() => { setReason(''); setDecision({ record, value: 'approved' }); }}>تأیید</Button>
              <Button variant="danger" disabled={!canReview || busyId !== null} onClick={() => { setReason(''); setDecision({ record, value: 'rejected' }); }}>رد</Button>
            </div> : <p className="small muted">تصمیم: <bdi>{record.approvedBy}</bdi> · {moment(record.decidedAt)}{record.reason ? ` — ${record.reason}` : ''}</p>}
            <span className="small subtle">ایجاد {day(record.createdAt)}</span>
          </div>
        </article>)}
      </div>
      {visible.length > limit && <div style={{ marginBlockStart: '.8rem' }}><Button variant="ghost" onClick={() => setLimit((value) => value + 20)}>نمایش ۲۰ درخواست بیشتر</Button></div>}
    </section>

    <Modal open={Boolean(decision)} title="ثبت تصمیم نهایی" onClose={() => { if (!busyId) setDecision(null); }}>
      {decision && <>
        <p>درخواست <bdi className="mono">{decision.record.id.slice(0, 8)}</bdi> {decision.value === 'approved' ? 'تأیید' : 'رد'} می‌شود.</p>
        <p className="small muted">تصمیم با نام حساب شما ثبت می‌شود و قابل بازگشت نیست. ارسال پیام، ایجاد سفارش یا انتقال وجه انجام نمی‌شود.</p>
        <Field label="توضیح تصمیم یا تغییرات لازم" as="textarea" maxLength={2000} value={reason} onChange={(event) => setReason(event.target.value)} disabled={Boolean(busyId)} />
        <div className="btn-row" style={{ marginBlockStart: '.8rem' }}>
          <Button busy={busyId === decision.record.id} onClick={submit}>ثبت تصمیم</Button>
          <Button variant="ghost" disabled={Boolean(busyId)} onClick={() => setDecision(null)}>انصراف</Button>
        </div>
      </>}
    </Modal>
  </main>;
}
