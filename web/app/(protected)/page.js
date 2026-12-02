'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Icon } from '../ui/shell';
import { Badge, Button, DataTable, Empty, Field, Hint, Notice, Segmented } from '../ui/primitives';
import { api } from '../../lib/api';
import { summarizeDashboard } from '../../lib/dashboard';
import { day, num } from '../ui/format';

const STAGE = { open: 'باز', awaiting_reply: 'در انتظار پاسخ', serious: 'جدی', closed: 'بسته' };
const QUEUE = [['all', 'همه'], ['active', 'فعال'], ['serious', 'جدی'], ['action', 'نیازمند اقدام']];

const TOOLS = [
  { icon: 'chart', tone: 'accent', title: 'بهای تمام‌شده', text: 'هزینه خرید، حمل، بیمه و گمرک را با نرخ دستی به تومان تبدیل کنید.', href: '/landed-cost', cta: 'محاسبه هزینه' },
  { icon: 'compare', tone: 'info', title: 'مقایسه تأمین‌کننده', text: 'پیشنهادها را بر پایه بهای کل تحویل‌شده و اینکوترم رتبه‌بندی کنید.', href: '/quotes', cta: 'مقایسه پیشنهادها' },
  { icon: 'file', tone: 'ok', title: 'اتاق اسناد', text: 'چک‌لیست اسناد الزامی هر پرونده و وضعیت ثبت آن‌ها.', href: '/documents', cta: 'بررسی اسناد' },
  { icon: 'book', tone: 'warn', title: 'طرف‌ها و محصولات', text: 'مخاطبان، کاتالوگ و شرایط پرداخت پذیرفته‌شده.', href: '/library', cta: 'مشاهده فهرست' },
];

export default function DashboardPage() {
  const [records, setRecords] = useState(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [stage, setStage] = useState('all');
  const [market, setMarket] = useState('');
  const [after, setAfter] = useState('');
  const [before, setBefore] = useState('');
  const [queue, setQueue] = useState('all');

  async function load() {
    setError('');
    try {
      const [conversations, approvals] = await Promise.all([api('/api/conversations'), api('/api/approvals')]);
      setRecords({ conversations, approvals });
    } catch (issue) { setError(issue.message); }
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

  const stats = useMemo(() => records
    ? summarizeDashboard(scoped, records.approvals.filter((approval) => scoped.some((conversation) => conversation.id === approval.payload.conversationId)))
    : null, [scoped, records]);

  const actionIds = useMemo(() => new Set([...(stats?.awaitingResponse ?? []), ...(stats?.overdue ?? [])].map((item) => item.id)), [stats]);

  const filtered = useMemo(() => scoped.filter((conversation) => queue === 'all'
    || (queue === 'active' && conversation.status !== 'closed')
    || (queue === 'serious' && conversation.status === 'serious')
    || (queue === 'action' && actionIds.has(conversation.id))), [scoped, queue, actionIds]);

  const actions = useMemo(() => {
    const seen = new Set((stats?.awaitingResponse ?? []).map((item) => item.id));
    const overdue = (stats?.overdue ?? []).filter((item) => !seen.has(item.id) && seen.add(item.id));
    return [
      ...(stats?.awaitingResponse ?? []).map((item) => ({ tone: 'info', icon: 'inbox', label: 'پاسخ شما منتظر است', item })),
      ...overdue.map((item) => ({ tone: 'warn', icon: 'clock', label: 'موعد پیگیری رسیده', item })),
    ].slice(0, 8);
  }, [stats]);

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

  return <main className="page">
    <header className="hero">
      <p className="eyebrow">مرکز فرمان</p>
      <h1 className="hero-title">امروز چه چیزی<br />منتظر تصمیم شماست؟</h1>
      <p className="hero-lead">Negotia از رکوردهای همین فضای کاری، پرونده‌های نیازمند پاسخ، پیگیری و تأیید را جدا می‌کند. هیچ عدد یا هشداری شبیه‌سازی نشده است.</p>
      <div className="hero-row">
        <a href="#inbox" className="btn">جست‌وجوی پرونده‌ها <Icon name="arrow" size={16} /></a>
        <Link href="/approvals" className="btn btn-ghost">صف تأییدها {stats ? <span className="badge badge-pending">{num(stats.pending)}</span> : null}</Link>
      </div>
    </header>

    {error && <Notice tone="danger" role="alert">{error} <Button variant="ghost" size="sm" onClick={load}>تلاش مجدد</Button></Notice>}

    <section className="stat-grid" aria-label="خلاصه پرونده‌ها" aria-busy={!records && !error}>
      {[
        ['پرونده‌های فعال', stats?.active, 'به‌جز پرونده‌های بسته', 'inbox', ''],
        ['مذاکره جدی', stats?.serious, 'بر پایه وضعیت ثبت‌شده', 'spark', 'accent'],
        ['نیازمند اقدام', stats?.needsAttention, 'پاسخ یا پیگیری معوق', 'clock', 'warn'],
        ['در انتظار تأیید', stats?.pending, 'تصمیم انسانی', 'check', ''],
      ].map(([label, value, note, icon, tone]) => (
        <article className="stat" key={label} data-tone={tone || undefined}>
          <span className="stat-label"><Icon name={icon} size={15} />{label}</span>
          <strong className="stat-value">{value === undefined ? '—' : num(value)}</strong>
          <span className="stat-note">{note}</span>
        </article>
      ))}
    </section>

    <div className="split">
      <section className="pane pane-glass" aria-labelledby="actions-title">
        <div className="pane-head">
          <div><h2 className="pane-title" id="actions-title">اقدام‌های بعدی</h2><p className="pane-note">بر پایه پیام آخر و فاصله زمانی؛ اولویت‌بندی خودکار نیست.</p></div>
          <Button variant="ghost" size="sm" onClick={load}>به‌روزرسانی</Button>
        </div>
        {!records && !error && <div className="skeleton" role="status" aria-label="در حال بارگذاری" />}
        {stats && actions.length === 0 && stats.pending === 0 && <Empty title="صف اقدام خالی است">پاسخ، پیگیری یا تأیید معوقی وجود ندارد.</Empty>}
        {stats && (actions.length > 0 || stats.pending > 0) && <ul className="plain-list">
          {actions.map(({ tone, icon, label, item }) => (
            <li key={`${label}-${item.id}`}>
              <Link href={`/conversations/${item.id}`} className="row-link">
                <span className="row-icon" data-tone={tone}><Icon name={icon} size={16} /></span>
                <span className="grow"><strong>{item.contact?.company ?? item.contact?.name ?? 'پرونده بدون نام'}</strong><small>{label} · {item.productCode}</small></span>
                <Icon name="arrow" size={15} />
              </Link>
            </li>
          ))}
          {stats.pending > 0 && <li><Link href="/approvals" className="row-link"><span className="row-icon" data-tone="accent"><Icon name="check" size={16} /></span><span className="grow"><strong>{num(stats.pending)} درخواست تأیید منتظر تصمیم است</strong><small>مشاهده صف تأییدهای انسانی</small></span><Icon name="arrow" size={15} /></Link></li>}
        </ul>}
      </section>

      <section className="pane" aria-labelledby="stages-title">
        <div className="pane-head"><div><h2 className="pane-title" id="stages-title">توزیع مراحل</h2><p className="pane-note">در نتایج فیلترشده</p></div><Hint label="توزیع مراحل">تعداد پرونده‌ها در هر مرحله از نتایج همین صفحه محاسبه می‌شود. مالک، اولویت و ارزش معامله در مدل داده وجود ندارند و نمایش داده نمی‌شوند.</Hint></div>
        <div className="stack">
          {Object.entries(STAGE).map(([key, label]) => {
            const count = scoped.filter((row) => row.status === key).length;
            return <div className="meter-row" key={key}>
              <span><span>{label}</span><bdi>{num(count)}</bdi></span>
              <meter className="meter" min={0} max={Math.max(scoped.length, 1)} value={count} aria-label={`${label}: ${num(count)} از ${num(scoped.length)}`} />
            </div>;
          })}
        </div>
      </section>
    </div>

    <section className="pane" id="inbox" aria-labelledby="inbox-title">
      <div className="section-head">
        <div><h2 className="pane-title" id="inbox-title">پرونده‌های تجاری</h2><p className="pane-note">{records ? `${num(scoped.length)} پرونده در فیلتر فعلی` : 'در حال بارگذاری'}</p></div>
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
        <div className="field"><span className="field-label">صف کاری <Hint label="صف کاری">«نیازمند اقدام» پرونده‌هایی را نشان می‌دهد که آخرین پیام از طرف مقابل است یا سه روز از پیام شرکت گذشته است.</Hint></span><Segmented value={queue} onChange={setQueue} options={QUEUE} label="صف کاری" /></div>
      </div>
      <div className="btn-row" style={{ marginBottom: '.8rem' }}><Button variant="quiet" size="sm" onClick={clear}>پاک کردن فیلترها</Button></div>
      {!records && !error && <div className="skeleton" role="status" aria-label="در حال بارگذاری پرونده‌ها" />}
      {records && filtered.length === 0 && <Empty title="پرونده‌ای مطابق فیلتر نیست">{records.conversations.length ? 'فیلترها را تغییر دهید.' : 'هنوز مکالمه‌ای ثبت نشده است.'}</Empty>}
      {records && filtered.length > 0 && <DataTable rows={filtered} columns={columns} caption="پرونده‌های تجاری · برای مرتب‌سازی عنوان ستون را انتخاب کنید" />}
    </section>

    <section aria-labelledby="tools-title">
      <div className="section-head"><div><h2 className="pane-title" id="tools-title">ابزارهای تجارت</h2><p className="pane-note">هر ابزار مستقل کار می‌کند و نتیجه را در پرونده ثبت می‌کند.</p></div></div>
      <div className="tool-cards">{TOOLS.map((tool) => <article className="tool-card" key={tool.title}>
        <div className="tool-card-top"><span className="tool-card-icon"><Icon name={tool.icon} /></span><Icon name="arrow" size={15} /></div>
        <h3>{tool.title}</h3>
        <p>{tool.text}</p>
        <Link href={tool.href}>{tool.cta} <Icon name="arrow" size={13} /></Link>
      </article>)}</div>
    </section>
  </main>;
}
