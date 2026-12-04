'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Icon } from '../ui/shell';
import { Badge, Button, DataTable, Empty, Field, Hint, Notice, Segmented } from '../ui/primitives';
import { api } from '../../lib/api';
import { day, moment, num } from '../ui/format';

const STAGE = { open: 'باز', awaiting_reply: 'در انتظار پاسخ', serious: 'جدی', closed: 'بسته' };
const QUEUE = [['all', 'همه'], ['active', 'فعال'], ['serious', 'جدی'], ['action', 'نیازمند اقدام']];

const ALERTS = {
  approval: { label: 'تأیید انسانی', icon: 'check', tone: 'accent', action: 'بازبینی درخواست' },
  followup: { label: 'پیگیری سررسیدشده', icon: 'clock', tone: 'warn', action: 'مشاهده مکالمه' },
  reply: { label: 'پاسخ لازم است', icon: 'inbox', tone: 'info', action: 'مشاهده مکالمه' },
  documents: { label: 'کسری اسناد', icon: 'file', tone: 'warn', action: 'بررسی چک‌لیست' },
};
const ALERT_FILTERS = [['all', 'همه هشدارها'], ...Object.entries(ALERTS).map(([key, { label }]) => [key, label])];

function alertLink(alert) {
  if (alert.kind === 'approval') return `/approvals?request=${encodeURIComponent(alert.id)}`;
  if (alert.kind === 'documents') return `/documents?deal=${encodeURIComponent(alert.dealId)}`;
  return `/conversations/${encodeURIComponent(alert.dealId)}#messages`;
}

const TOOLS = [
  { icon: 'chart', tone: 'accent', title: 'بهای تمام‌شده', text: 'هزینه خرید، حمل، بیمه و گمرک را با نرخ دستی به تومان تبدیل کنید.', href: '/landed-cost', cta: 'محاسبه هزینه' },
  { icon: 'compare', tone: 'info', title: 'مقایسه تأمین‌کننده', text: 'پیشنهادها را بر پایه بهای کل تحویل‌شده و اینکوترم رتبه‌بندی کنید.', href: '/quotes', cta: 'مقایسه پیشنهادها' },
  { icon: 'file', tone: 'ok', title: 'اتاق اسناد', text: 'چک‌لیست اسناد الزامی هر پرونده و وضعیت ثبت آن‌ها.', href: '/documents', cta: 'بررسی اسناد' },
  { icon: 'book', tone: 'warn', title: 'طرف‌ها و محصولات', text: 'مخاطبان، کاتالوگ و شرایط پرداخت پذیرفته‌شده.', href: '/library', cta: 'مشاهده فهرست' },
];

export default function DashboardPage() {
  const [records, setRecords] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [alertKind, setAlertKind] = useState('all');
  const [alertLimit, setAlertLimit] = useState(6);
  const [query, setQuery] = useState('');
  const [stage, setStage] = useState('all');
  const [market, setMarket] = useState('');
  const [after, setAfter] = useState('');
  const [before, setBefore] = useState('');
  const [queue, setQueue] = useState('all');

  async function load() {
    setError('');
    setLoading(true);
    try { setRecords(await api('/api/dashboard')); }
    catch (issue) { setError(issue.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  const scoped = useMemo(() => (records?.conversations ?? []).filter((conversation) => {
    const text = [conversation.contact?.company, conversation.contact?.name, conversation.productCode, ...conversation.messages.map((item) => item.text)].join(' ').toLowerCase();
    const last = (conversation.lastMessageAt ?? '').slice(0, 10);
    return text.includes(query.trim().toLowerCase())
      && (stage === 'all' || conversation.status === stage)
      && (!market || conversation.contact?.country === market)
      && (!after || last >= after)
      && (!before || last <= before);
  }), [records, query, stage, market, after, before]);

  const deals = useMemo(() => new Map((records?.conversations ?? []).map((deal) => [deal.id, deal])), [records]);
  const alerts = records?.alerts ?? [];
  const visibleAlerts = alerts.filter(({ kind }) => alertKind === 'all' || kind === alertKind);
  const actionIds = useMemo(() => new Set((records?.alerts ?? []).map(({ dealId }) => dealId)), [records]);
  const filtered = scoped.filter((conversation) => queue === 'all'
    || (queue === 'active' && conversation.status !== 'closed')
    || (queue === 'serious' && conversation.status === 'serious')
    || (queue === 'action' && actionIds.has(conversation.id)));
  const totals = (records?.conversations ?? []).reduce((result, deal) => {
    result[deal.status] = (result[deal.status] ?? 0) + 1;
    return result;
  }, {});

  const columns = useMemo(() => [
    { key: 'company', label: 'طرف تجاری', value: (row) => row.contact?.company ?? row.contact?.name ?? '', render: (row) => <Link href={`/conversations/${row.id}`}><bdi>{row.contact?.company ?? row.contact?.name ?? 'بدون نام'}</bdi></Link> },
    { key: 'stage', label: 'مرحله', value: (row) => row.status, render: (row) => <Badge status={row.status} /> },
    { key: 'product', label: 'محصول', value: (row) => row.productCode },
    { key: 'market', label: 'بازار', value: (row) => row.contact?.country },
    { key: 'messages', label: 'پیام‌ها', value: (row) => row.messages.length, render: (row) => num(row.messages.length) },
    { key: 'last', label: 'آخرین پیام', value: (row) => row.lastMessageAt ?? '', render: (row) => day(row.lastMessageAt) },
  ], []);

  const markets = [...new Set((records?.conversations ?? []).map((item) => item.contact?.country).filter(Boolean))];
  const clear = () => { setQuery(''); setStage('all'); setMarket(''); setAfter(''); setBefore(''); setQueue('all'); };

  return <main className="page command" aria-busy={loading}>
    <header className="command-header">
      <div>
        <p className="eyebrow">میز عملیات تجارت خارجی</p>
        <h1 className="page-title">مرکز فرمان تجارت</h1>
        <p className="page-lead">هشدارها، پرونده‌ها و ابزارهای تصمیم‌گیری در یک نما.</p>
      </div>
      <div className="command-refresh">
        <Button variant="ghost" busy={loading} onClick={load}><Icon name="refresh" size={17} /> {loading ? 'در حال به‌روزرسانی…' : 'به‌روزرسانی'}</Button>
        {records && <p className="pane-note" role="status">آخرین دریافت: {moment(records.refreshedAt)}</p>}
      </div>
    </header>
    {error && <Notice tone="danger" role="alert">{error}{records && ' · اطلاعات آخرین دریافت نمایش داده می‌شود.'} <Button variant="ghost" size="sm" busy={loading} onClick={load}>تلاش مجدد</Button></Notice>}

    <section className="stat-grid command-stats" aria-label="خلاصه فضای کاری">
      {[
        ['پرونده فعال', records && deals.size - (totals.closed ?? 0), 'پرونده‌های باز', 'inbox', '', '#inbox', () => { clear(); setQueue('active'); }],
        ['مذاکره جدی', records && (totals.serious ?? 0), 'وضعیت ثبت‌شده', 'spark', 'accent', '#inbox', () => { clear(); setQueue('serious'); }],
        ['هشدار باز', records && alerts.length, 'همه دسته‌های هشدار', 'bell', 'warn', '#alerts', () => { setAlertKind('all'); setAlertLimit(6); }],
        ['در انتظار تأیید', records && alerts.filter(({ kind }) => kind === 'approval').length, 'نیازمند تصمیم انسانی', 'check', 'accent', '#alerts', () => { setAlertKind('approval'); setAlertLimit(6); }],
      ].map(([label, value, note, icon, tone, href, onClick]) => (
        <a className="stat" key={label} data-tone={tone || undefined} href={href} onClick={onClick}>
          <span className="stat-label"><Icon name={icon} size={17} />{label}</span>
          <strong className="stat-value">{value == null ? '—' : num(value)}</strong>
          <span className="stat-note">{note}</span>
        </a>
      ))}
    </section>

    <div className="command-grid">
      <section id="alerts" className="pane alert-desk" aria-labelledby="actions-title">
        <div className="pane-head">
          <div><h2 className="pane-title" id="actions-title">میز هشدارها</h2><p className="pane-note">سراسری؛ فیلترهای پرونده این هشدارها را پنهان نمی‌کنند.</p></div>
          <Hint label="ترتیب هشدارها">ابتدا تأیید، سپس پیگیری سررسیدشده، پاسخ و کسری اسناد. در هر دسته، قدیمی‌ترین مورد اول است. کسری اسناد فقط برای پرونده باز با آخرین پیش‌فاکتور تأییدشده نمایش داده می‌شود.</Hint>
        </div>
        <Segmented value={alertKind} onChange={(kind) => { setAlertKind(kind); setAlertLimit(6); }} options={ALERT_FILTERS} label="نوع هشدار" />
        {!records && loading && <div className="skeleton" role="status" aria-label="در حال بارگذاری هشدارها" />}
        {records && visibleAlerts.length === 0 && <Empty title="هشداری در این نما وجود ندارد">{error ? 'این نتیجه بر اساس آخرین دریافت موفق است.' : 'در داده‌های دریافت‌شده موردی برای این فیلتر یافت نشد.'}</Empty>}
        {visibleAlerts.length > 0 && <ul className="plain-list alert-list">
          {visibleAlerts.slice(0, alertLimit).map((alert) => {
            const { icon, tone, label, action } = ALERTS[alert.kind];
            const deal = deals.get(alert.dealId);
            return <li key={`${alert.kind}:${alert.id}`}>
              <Link href={alertLink(alert)} className="row-link alert-link">
                <span className="row-icon" data-tone={tone}><Icon name={icon} size={18} /></span>
                <span className="grow"><strong>{label} · <bdi>{deal?.contact?.company ?? deal?.contact?.name ?? deal?.productCode ?? 'پرونده تجاری'}</bdi></strong>
                  <small>{alert.missing?.join('، ') ?? (alert.kind === 'approval' ? (alert.type === 'proforma' ? 'پیش‌فاکتور' : 'پیش‌نویس پیام') : deal?.productCode)}{alert.at && ` · ${moment(alert.at)}`}</small>
                </span>
                <span className="alert-action">{action}</span><Icon name="arrow" size={16} />
              </Link>
            </li>;
          })}
        </ul>}
        {visibleAlerts.length > alertLimit && <Button variant="ghost" size="sm" onClick={() => setAlertLimit((limit) => limit + 6)}>نمایش بیشتر · {num(visibleAlerts.length - alertLimit)} باقی‌مانده</Button>}
      </section>

      <section className="pane pane-glass" aria-labelledby="stages-title">
        <div className="pane-head"><div><h2 className="pane-title" id="stages-title">وضعیت پرونده‌ها</h2><p className="pane-note">همه پرونده‌های فضای کاری</p></div><Icon name="chart" /></div>
        <div className="stack">
          {Object.entries(STAGE).map(([key, label]) => {
            const count = totals[key] ?? 0;
            return <div className="meter-row" key={key}>
              <span><span>{label}</span><bdi>{records ? num(count) : '—'}</bdi></span>
              {records && <meter className="meter" min={0} max={Math.max(deals.size, 1)} value={count} aria-label={`${label}: ${num(count)} از ${num(deals.size)}`} />}
            </div>;
          })}
        </div>
      </section>
    </div>

    <section className="pane" id="inbox" aria-labelledby="inbox-title">
      <div className="section-head">
        <div><h2 className="pane-title" id="inbox-title">پرونده‌های تجاری</h2><p className="pane-note">{records ? `${num(scoped.length)} پرونده در فیلتر فعلی` : (error ? 'دریافت ناموفق' : 'در حال بارگذاری')}</p></div>
        <div style={{ minWidth: 'min(100%, 260px)' }}>
          <Field label="جست‌وجو" type="search" placeholder="شرکت، محصول یا متن پیام" value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
      </div>
      <div className="filters" style={{ marginBottom: '1rem' }}>
        <Field as="select" label="مرحله" value={stage} onChange={(event) => setStage(event.target.value)}>
          <option value="all">همه</option>{Object.entries(STAGE).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </Field>
        <Field as="select" label="بازار" value={market} onChange={(event) => setMarket(event.target.value)}>
          <option value="">همه</option>{markets.map((code) => <option key={code} value={code}>{code}</option>)}
        </Field>
        <Field label="آخرین پیام از" type="date" value={after} onChange={(event) => setAfter(event.target.value)} />
        <Field label="تا" type="date" value={before} onChange={(event) => setBefore(event.target.value)} />
        <div className="field"><span className="field-label">صف کاری <Hint label="صف کاری">«نیازمند اقدام» فقط پرونده‌هایی را نشان می‌دهد که دست‌کم یک هشدار در میز هشدارها دارند.</Hint></span><Segmented value={queue} onChange={setQueue} options={QUEUE} label="صف کاری" /></div>
      </div>
      <div className="btn-row" style={{ marginBottom: '.8rem' }}><Button variant="quiet" size="sm" onClick={clear}>پاک کردن فیلترها</Button></div>
      {!records && !error && <div className="skeleton" role="status" aria-label="در حال بارگذاری پرونده‌ها" />}
      {records && filtered.length === 0 && <Empty title="پرونده‌ای مطابق فیلتر نیست">{records.conversations.length ? 'فیلترها را تغییر دهید.' : 'هنوز مکالمه‌ای ثبت نشده است.'}</Empty>}
      {records && filtered.length > 0 && <DataTable rows={filtered} columns={columns} caption="پرونده‌های تجاری · برای مرتب‌سازی عنوان ستون را انتخاب کنید" />}
    </section>

    <section aria-labelledby="tools-title">
      <div className="section-head"><div><h2 className="pane-title" id="tools-title">ابزارهای تجارت</h2><p className="pane-note">میان محاسبه هزینه، مقایسه پیشنهاد و بررسی اسناد جابه‌جا شوید.</p></div></div>
      <div className="tool-cards">{TOOLS.map((tool) => <article className="tool-card" data-tone={tool.tone} key={tool.title}>
        <div className="tool-card-top"><span className="tool-card-icon"><Icon name={tool.icon} /></span><Icon name="arrow" size={15} /></div>
        <h3>{tool.title}</h3>
        <p>{tool.text}</p>
        <Link href={tool.href}>{tool.cta} <Icon name="arrow" size={13} /></Link>
      </article>)}</div>
    </section>
  </main>;
}
