'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useCurrentUser, Icon } from '../../../ui/shell';
import { Badge, Button, Empty, Field, Hint, Modal, Notice } from '../../../ui/primitives';
import { api, post } from '../../../../lib/api';
import { validateOffer } from '../../../../lib/validation';
import { moment, num } from '../../../ui/format';

const TOOLS = [
  ['summarize', 'خلاصه مکالمه', 'نیت و جدیت طرف مقابل'],
  ['draft-reply', 'پیش‌نویس پاسخ', 'پیش‌نویس انگلیسی قابل ویرایش'],
  ['agent-brief', 'نمای کلی پرونده', 'وضعیت و گام پیشنهادی'],
  ['deal-readiness', 'آمادگی اطلاعات', 'چه داده‌ای کم است'],
  ['negotiation-plan', 'نقشه مذاکره', 'مرزهای تجاری و اقدام‌ها'],
  ['follow-up', 'بررسی پیگیری', 'موعد پیگیری رسیده؟'],
  ['compliance-review', 'بازبینی انطباق', 'سیگنال‌های پیش از ارسال'],
];
const EVENT_LABEL = { message: 'پیام', note: 'یادداشت', 'draft-review': 'درخواست بررسی پیش‌نویس', approval: 'تصمیم تأیید', 'cost-estimate': 'ذخیره برآورد', proforma: 'ثبت پیش‌فاکتور', document: 'ثبت سند', 'packing-list': 'لیست بسته‌بندی', 'agent-brief': 'نمای کلی پرونده' };

export default function DealPage() {
  const { id } = useParams();
  const user = useCurrentUser();
  const readOnly = user.role === 'viewer';

  const [deal, setDeal] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');
  const [results, setResults] = useState({});
  const [draft, setDraft] = useState('');
  const [message, setMessage] = useState('');
  const [note, setNote] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [offer, setOffer] = useState({ quantity: '', unitPrice: '', paymentTerms: 'advance_payment', deliveryDays: '', destination: '', country: '' });
  const [offerErrors, setOfferErrors] = useState({});
  const [estimateId, setEstimateId] = useState('');
  const [pack, setPack] = useState({ unitsPerPackage: '250', netWeightPerUnit: '', grossWeightPerUnit: '', volumePerPackage: '', packageType: 'carton' });
  const [packError, setPackError] = useState('');
  const [packList, setPackList] = useState(null);
  const [docs, setDocs] = useState(null);
  const [proforma, setProforma] = useState(null);
  const [messageLimit, setMessageLimit] = useState(30);
  const [historyType, setHistoryType] = useState('all');
  const [historyActor, setHistoryActor] = useState('');
  const [historyFrom, setHistoryFrom] = useState('');
  const [historyLimit, setHistoryLimit] = useState(30);

  const load = useCallback(async () => {
    try {
      setDeal(await api(`/api/conversations/${id}`));
      return true;
    } catch (issue) { setError(issue.message); return false; }
  }, [id]);

  useEffect(() => { setDeal(null); setResults({}); setError(''); load(); }, [load]);

  const loadDocs = useCallback(async () => {
    try { setDocs(await api(`/api/conversations/${id}/documents`)); } catch { setDocs(null); }
  }, [id]);
  useEffect(() => { setDocs(null); loadDocs(); }, [loadDocs]);

  async function run(tool) {
    setBusy(tool); setError(''); setNotice('');
    try {
      const data = await post(`/api/conversations/${id}/${tool}`);
      setResults((current) => ({ ...current, [tool]: { data, at: new Date().toISOString(), sources: deal.messages.map((item) => item.id) } }));
      if (tool === 'draft-reply') setDraft(data.draft.text);
    } catch (issue) { setError(issue.message); }
    finally { setBusy(''); }
  }

  async function confirmAction() {
    setBusy('save'); setError(''); setNotice('');
    try {
      if (confirm === 'regenerate') { setConfirm(null); await run('draft-reply'); return; }
      if (confirm === 'draft') {
        await post(`/api/conversations/${id}/draft-approval`, { text: draft, originalText: results['draft-reply'].data.draft.text });
        setDraft(''); setResults((current) => ({ ...current, 'draft-reply': null }));
        setNotice('نسخه مستقل پیش‌نویس برای بررسی ثبت شد؛ هیچ پیام خارجی ارسال نشده است.');
      } else {
        await post(`/api/conversations/${id}/messages`, { text: message, sender: confirm });
        setMessage(''); setNotice('پیام فقط در سابقه محلی ثبت شد؛ ارسال خارجی انجام نشده است.');
      }
      setConfirm(null); await load();
    } catch (issue) { setError(issue.message); }
    finally { setBusy(''); }
  }

  async function saveNote(event) {
    event.preventDefault(); setBusy('note'); setError('');
    try { await post(`/api/conversations/${id}/notes`, { text: note }); setNote(''); setNotice('یادداشت داخلی ذخیره شد.'); await load(); }
    catch (issue) { setError(issue.message); }
    finally { setBusy(''); }
  }

  async function savePacking(event) {
    event.preventDefault(); setBusy('packing'); setPackError('');
    try {
      setPackList(await post(`/api/conversations/${id}/packing-list`, {
        unitsPerPackage: Number(pack.unitsPerPackage),
        netWeightPerUnit: pack.netWeightPerUnit === '' ? undefined : Number(pack.netWeightPerUnit),
        grossWeightPerUnit: pack.grossWeightPerUnit === '' ? undefined : Number(pack.grossWeightPerUnit),
        volumePerPackage: pack.volumePerPackage === '' ? undefined : Number(pack.volumePerPackage),
        packageType: pack.packageType,
      }));
      setNotice('لیست بسته‌بندی از مقدار تأییدشده سفارش ساخته و در پرونده ذخیره شد.');
      await load();
    } catch (issue) { setPackError(issue.message); }
    finally { setBusy(''); }
  }

  async function submitOffer(event) {
    event.preventDefault();
    const fields = validateOffer(offer);
    setOfferErrors(fields);
    if (Object.keys(fields).length) return;
    setBusy('proforma'); setError(''); setProforma(null);
    try {
      setProforma(await post(`/api/conversations/${id}/proforma`, { ...offer, productCode: deal.productCode, costEstimateId: estimateId || undefined }));
      setNotice('پیش‌فاکتور برای تأیید انسانی ثبت شد.');
      await load();
    } catch (issue) { setError(issue.message); }
    finally { setBusy(''); }
  }

  const timeline = useMemo(() => {
    if (!deal) return [];
    return [...deal.messages.map((item) => ({ id: item.id, at: item.at, type: 'message', actor: item.recordedByName ?? (item.sender === 'contact' ? 'طرف خارجی' : 'شرکت'), text: item.text })), ...(deal.activity ?? [])]
      .filter((item) => (historyType === 'all' || item.type === historyType)
        && (!historyActor || item.actor?.toLowerCase().includes(historyActor.toLowerCase()))
        && (!historyFrom || item.at.slice(0, 10) >= historyFrom))
      .sort((a, b) => b.at.localeCompare(a.at));
  }, [deal, historyType, historyActor, historyFrom]);

  if (!deal) return <main className="page">
    <Link href="/" className="btn btn-quiet btn-sm" style={{ width: 'fit-content' }}><Icon name="arrow" size={15} /> بازگشت به پرونده‌ها</Link>
    {error ? <Notice tone="danger" role="alert">{error} <Button variant="ghost" size="sm" onClick={load}>تلاش مجدد</Button></Notice> : <div className="skeleton" role="status" aria-label="در حال بارگذاری پرونده" />}
  </main>;

  const disabled = readOnly || Boolean(busy);
  const summary = results.summarize;
  const readiness = results['deal-readiness']?.data ?? results['agent-brief']?.data.readiness;
  const plan = results['negotiation-plan']?.data;
  const compliance = results['compliance-review']?.data;
  const draftResult = results['draft-reply'];

  return <main className="page">
    <Link href="/" className="btn btn-quiet btn-sm" style={{ width: 'fit-content' }}><Icon name="arrow" size={15} /> بازگشت به پرونده‌ها</Link>

    <header className="hero" style={{ padding: 'clamp(1.2rem, 3vw, 2rem)' }}>
      <p className="eyebrow">{deal.direction === 'import' ? 'پرونده واردات' : 'پرونده صادرات'} · <bdi>{deal.productCode}</bdi></p>
      <div className="page-head">
        <div>
          <h1 className="page-title"><bdi>{deal.contact?.company ?? deal.contact?.name ?? 'بدون نام'}</bdi></h1>
          <p className="page-lead"><bdi>{deal.contact?.name}</bdi> · <bdi>{deal.contact?.email}</bdi> · بازار <bdi>{deal.contact?.country}</bdi> · {num(deal.messages.length)} پیام</p>
        </div>
        <div className="head-actions"><Badge status={deal.status} /></div>
      </div>
    </header>

    <nav className="section-nav" aria-label="بخش‌های پرونده">
      {[['messages', 'پیام‌ها'], ['terms', 'شرایط و پیش‌فاکتور'], ['packing', 'بسته‌بندی'], ['notes', 'یادداشت'], ['history', 'تاریخچه']].map(([anchor, label]) => <a key={anchor} href={`#${anchor}`}>{label}</a>)}
      <Link href="/documents">اسناد ثبت‌شده</Link>
      <Link href="/approvals">تأییدها</Link>
    </nav>

    {error && <Notice tone="danger" role="alert">{error}</Notice>}
    {notice && <Notice>{notice} <Link href="/approvals" className="btn btn-ghost btn-sm">صف تأییدها</Link></Notice>}
    {readOnly && <Notice tone="info">حساب شما فقط دسترسی مشاهده دارد؛ ثبت و تصمیم‌گیری غیرفعال است.</Notice>}

    <div className="split">
      <div className="stack">
        <section id="messages" className="pane" aria-labelledby="messages-title">
          <div className="pane-head">
            <div><h2 className="pane-title" id="messages-title">پیام‌های ثبت‌شده</h2><p className="pane-note">سابقه محلی؛ اتصال ارسال ایمیل فعال نیست.</p></div>
            <Hint label="درباره thread">یادداشت‌های داخلی در بخش جدا نگهداری می‌شوند و هرگز به طرف خارجی نمایش داده نمی‌شوند.</Hint>
          </div>
          {deal.messages.length > messageLimit && <Button variant="ghost" size="sm" onClick={() => setMessageLimit((value) => value + 30)}>نمایش ۳۰ پیام قدیمی‌تر</Button>}
          <div className="thread" style={{ marginBlock: '.8rem' }}>
            {deal.messages.slice(-messageLimit).map((item) => <article id={`message-${item.id}`} key={item.id} className={`bubble ${item.sender === 'contact' ? 'bubble-in' : 'bubble-out'}`}>
              <div dir="auto">{item.text}</div>
              <div className="bubble-meta"><span>{item.sender === 'contact' ? 'طرف خارجی' : 'شرکت'}</span><time dateTime={item.at}>{moment(item.at)}</time></div>
            </article>)}
          </div>
          {deal.messages.length === 0 && <Empty title="پیامی ثبت نشده است" />}
          <Field label="ثبت دستی پیام در سابقه (بدون ارسال)" as="textarea" dir="auto" maxLength={20000} value={message} onChange={(event) => setMessage(event.target.value)} disabled={disabled} />
          <div className="btn-row" style={{ marginBlockStart: '.6rem' }}>
            <Button variant="ghost" disabled={disabled || !message.trim()} onClick={() => setConfirm('contact')}>ثبت پیام طرف خارجی</Button>
            <Button variant="ghost" disabled={disabled || !message.trim()} onClick={() => setConfirm('company')}>ثبت سابقه پیام شرکت</Button>
          </div>
        </section>

        <section id="terms" className="pane" aria-labelledby="terms-title">
          <div className="pane-head">
            <div><h2 className="pane-title" id="terms-title">شرایط پیشنهادی و پیش‌فاکتور</h2><p className="pane-note">ثبت فرم فقط درخواست تأیید می‌سازد؛ سفارش یا ارسال خارجی ایجاد نمی‌شود.</p></div>
            <Hint label="درخواست تأیید">هر پیش‌فاکتور پیش از استفاده در صف تأیید انسانی قرار می‌گیرد. تأیید یک بازبین نیز سفارش نمی‌سازد.</Hint>
          </div>
          {deal.direction === 'import' && <div className="output" style={{ marginBlockEnd: '1rem' }}>
            <h3>بهای تمام‌شده با نرخ دستی</h3>
            {deal.costEstimate ? <>
              <p>جمع {num(deal.costEstimate.total)} تومان · هر واحد {num(deal.costEstimate.perUnit)} تومان</p>
              <label className="check"><input type="checkbox" checked={Boolean(estimateId)} disabled={disabled} onChange={(event) => setEstimateId(event.target.checked ? deal.costEstimate.id : '')} /> پیوست نسخه فعلی برآورد ({num(deal.costEstimate.inputs.quantity)} واحد)</label>
            </> : <p>برآوردی ثبت نشده است.</p>}
            <div className="btn-row"><Link href="/landed-cost" className="btn btn-ghost btn-sm">محاسبه بهای تمام‌شده</Link><Button variant="quiet" size="sm" disabled={Boolean(busy)} onClick={() => { setEstimateId(''); load(); }}>تازه‌سازی برآورد</Button></div>
          </div>}
          <form onSubmit={submitOffer} noValidate>
            {Object.keys(offerErrors).length > 0 && <Notice tone="danger" role="alert"><span>فیلدهای زیر را اصلاح کنید؛ ورودی حفظ شده است.</span><span className="small">{[...Object.values(offerErrors)].join(' ')}</span></Notice>}
            <fieldset disabled={disabled}>
              <div className="form-grid">
                <Field id="offer-quantity" error={offerErrors.quantity} label="مقدار سفارش" type="number" min="0.000001" step="any" required value={offer.quantity} onChange={(event) => setOffer((current) => ({ ...current, quantity: event.target.value }))} />
                <Field id="offer-unitPrice" error={offerErrors.unitPrice} label="قیمت هر واحد" type="number" min="0" step="any" required value={offer.unitPrice} onChange={(event) => setOffer((current) => ({ ...current, unitPrice: event.target.value }))} />
                <Field id="offer-deliveryDays" error={offerErrors.deliveryDays} label="مهلت تحویل (روز)" type="number" min="0" step="any" required value={offer.deliveryDays} onChange={(event) => setOffer((current) => ({ ...current, deliveryDays: event.target.value }))} />
                <Field id="offer-destination" error={offerErrors.destination} label="مقصد" required value={offer.destination} onChange={(event) => setOffer((current) => ({ ...current, destination: event.target.value }))} />
                <Field id="offer-country" error={offerErrors.country} label="کد کشور" value={offer.country} onChange={(event) => setOffer((current) => ({ ...current, country: event.target.value }))} />
                <Field as="select" id="offer-paymentTerms" error={offerErrors.paymentTerms} label="شرایط پرداخت" hint="شرایط غیرمتعارف مثل اعتبار ۹۰ روز مجاز است اما در صف تأیید علامت‌گذاری می‌شود." value={offer.paymentTerms} onChange={(event) => setOffer((current) => ({ ...current, paymentTerms: event.target.value }))}>
                  <option value="advance_payment">پیش‌پرداخت</option><option value="lc">اعتبار اسنادی (LC)</option><option value="credit_30">اعتبار ۳۰ روز</option><option value="credit_90">اعتبار ۹۰ روز</option>
                </Field>
              </div>
              <div style={{ marginBlockStart: '.8rem' }}><Button type="submit" busy={busy === 'proforma'}>ثبت برای تأیید انسانی</Button></div>
            </fieldset>
          </form>
          {proforma && <div className="output" style={{ marginBlockStart: '1rem' }}>
            <Badge status={proforma.approvalRequest.status} />
            <p>مبلغ پیشنهادی: {num(proforma.proforma.totalPrice)}</p>
            {proforma.proforma.violations?.length > 0 && <p>موارد نیازمند بررسی: {proforma.proforma.violations.join('، ')}</p>}
            {proforma.proforma.paymentRecommendation && <p>{proforma.proforma.paymentRecommendation.reason}</p>}
            <Link href="/approvals" className="btn btn-ghost btn-sm" style={{ width: 'fit-content' }}>بررسی نسخه ثبت‌شده</Link>
          </div>}
        </section>

        <section id="packing" className="pane" aria-labelledby="packing-title">
          <div className="pane-head">
            <div><h2 className="pane-title" id="packing-title">لیست بسته‌بندی</h2><p className="pane-note">تعداد از مقدار تأییدشده سفارش گرفته می‌شود؛ وزن و حجم ورودی شماست.</p></div>
            <Hint label="مقدار مبنای بسته‌بندی">اگر پیش‌فاکتور تأییدشده وجود داشته باشد، تعداد آن مبنا است؛ در غیر این صورت مقدار برآورد هزینه. عدد ارسالی از این فرم نادیده گرفته می‌شود.</Hint>
          </div>
          {(deal.packingList ?? packList) && <div className="output" data-tone="ok" style={{ marginBlockEnd: '1rem' }}>
            <strong>ذخیره‌شده</strong>
            <p>{num((deal.packingList ?? packList).packages)} بسته · وزن ناخالص {num((deal.packingList ?? packList).grossWeight, 2)} kg · حجم {num((deal.packingList ?? packList).volume, 2)} m³</p>
          </div>}
          <form onSubmit={savePacking}>
            <fieldset disabled={disabled}>
              <div className="form-grid">
                <Field label="تعداد در هر بسته" type="number" min="1" step="1" required value={pack.unitsPerPackage} onChange={(event) => setPack((current) => ({ ...current, unitsPerPackage: event.target.value }))} />
                <Field label="نوع بسته" maxLength={40} value={pack.packageType} onChange={(event) => setPack((current) => ({ ...current, packageType: event.target.value }))} />
                <Field label="وزن خالص هر واحد (kg)" type="number" min="0" step="any" value={pack.netWeightPerUnit} onChange={(event) => setPack((current) => ({ ...current, netWeightPerUnit: event.target.value }))} />
                <Field label="وزن ناخالص هر واحد (kg)" type="number" min="0" step="any" value={pack.grossWeightPerUnit} onChange={(event) => setPack((current) => ({ ...current, grossWeightPerUnit: event.target.value }))} />
                <Field label="حجم هر بسته (m³)" type="number" min="0" step="any" value={pack.volumePerPackage} onChange={(event) => setPack((current) => ({ ...current, volumePerPackage: event.target.value }))} />
              </div>
              {packError && <p className="field-error" role="alert">{packError}</p>}
              <div style={{ marginBlockStart: '.8rem' }}><Button type="submit" disabled={disabled} busy={busy === 'packing'}>ساخت و ذخیره لیست</Button></div>
            </fieldset>
          </form>
        </section>

        <section id="notes" className="pane" aria-labelledby="notes-title">
          <div className="pane-head"><div><h2 className="pane-title" id="notes-title">یادداشت داخلی</h2><p className="pane-note">برای اعضای فضای کاری؛ به طرف خارجی ارسال نمی‌شود.</p></div></div>
          <form onSubmit={saveNote}>
            <Field label="متن یادداشت" as="textarea" dir="auto" required maxLength={10000} value={note} disabled={disabled} onChange={(event) => setNote(event.target.value)} />
            <div style={{ marginBlockStart: '.6rem' }}><Button type="submit" disabled={disabled || !note.trim()} busy={busy === 'note'}>ذخیره یادداشت</Button></div>
          </form>
        </section>
      </div>

      <aside className="stack">
        <section id="assistant" className="pane pane-glass" aria-labelledby="assistant-title">
          <div className="pane-head">
            <div><h2 className="pane-title" id="assistant-title">دستیار مذاکره</h2><p className="pane-note">قاعده‌محور، نه مدل زبانی</p></div>
            <Hint label="محدوده دستیار">امتیاز آمادگی فقط کامل‌بودن اطلاعات است، نه احتمال موفقیت یا اطمینان مدل. خروجی‌ها تا ثبت صریح، فقط در همین صفحه می‌مانند.</Hint>
          </div>
          <div className="tool-grid">
            {TOOLS.map(([tool, label, note]) => <button key={tool} type="button" className="tool" disabled={disabled} onClick={() => { if (tool === 'draft-reply' && draft) setConfirm('regenerate'); else run(tool); }}>
              <strong>{busy === tool ? 'در حال اجرا…' : label}</strong><span>{note}</span>
            </button>)}
          </div>
        </section>

        {summary && <section className="output" aria-label="خلاصه خودکار">
          <h3>خلاصه خودکار</h3>
          <p>{summary.data.summary}</p>
          <p>نیت: <bdi>{summary.data.intent}</bdi> · جدیت: <bdi>{summary.data.seriousness}</bdi></p>
          <p className="small">تولید: {moment(summary.at)} · مبتنی بر {num(summary.sources.length)} پیام بارگذاری‌شده</p>
          <div className="btn-row"><Button variant="ghost" size="sm" onClick={() => setResults((current) => ({ ...current, summarize: null }))}>بستن</Button></div>
        </section>}

        {draftResult && <section className="output" aria-label="پیش‌نویس پاسخ">
          <h3>پیش‌نویس قابل ویرایش · انگلیسی</h3>
          <p className="small">گیرنده: <bdi>{deal.contact?.email ?? 'ثبت نشده'}</bdi></p>
          <details><summary>متن اولیه تولیدشده</summary><p className="pre" dir="auto">{draftResult.data.draft.text}</p></details>
          <Field label="نسخه نهایی برای بررسی انسانی" as="textarea" dir="auto" rows={10} maxLength={20000} value={draft} disabled={disabled} onChange={(event) => setDraft(event.target.value)} />
          <p className="small">{draft !== draftResult.data.draft.text ? 'ویرایش انسانی · هنوز ثبت نشده' : 'متن اولیه · هنوز ثبت نشده'}</p>
          <div className="btn-row">
            <Button disabled={disabled || !draft.trim()} onClick={() => setConfirm('draft')}>درخواست تأیید</Button>
            <Button variant="ghost" disabled={Boolean(busy)} onClick={() => { setDraft(''); setResults((current) => ({ ...current, 'draft-reply': null })); }}>کنار گذاشتن</Button>
          </div>
        </section>}

        {readiness && <section className="output" aria-label="آمادگی اطلاعات">
          <h3>کامل‌بودن اطلاعات: {num(readiness.score)}٪</h3>
          <p>موجود: {readiness.confirmed.join('، ') || 'هیچ‌کدام'}</p>
          <p>لازم: {readiness.missing.join('، ') || 'موردی نیست'}</p>
          <p>{readiness.risk.note}</p>
        </section>}

        {results['agent-brief'] && <section className="output" aria-label="نمای کلی پرونده"><p>گام پیشنهادی: {results['agent-brief'].data.nextMove}</p></section>}

        {plan && <section className="output" aria-label="نقشه مذاکره">
          <h3>نقشه مذاکره</h3><p>{plan.objective}</p>
          <p>کف قیمت: <bdi>{plan.commercialBoundaries.minimumUnitPrice}</bdi> · پرداخت مجاز: {plan.commercialBoundaries.acceptedPaymentTerms.join(' / ')}</p>
          <ol style={{ margin: 0, paddingInlineStart: '1.2rem' }}>{plan.actions.map((action) => <li key={action}>{action}</li>)}</ol>
        </section>}

        {results['follow-up'] && <section className="output" aria-label="بررسی پیگیری"><p>{results['follow-up'].data.needsFollowUp ? 'موعد پیگیری رسیده است.' : 'فعلاً پیگیری لازم نیست.'} {results['follow-up'].data.dueAt && moment(results['follow-up'].data.dueAt)}</p></section>}

        {compliance && <section className="output" data-tone={compliance.requiresHumanReview ? 'warn' : undefined} aria-label="بازبینی انطباق">
          <h3>بازبینی انطباق</h3>
          <p>{compliance.requiresHumanReview ? 'این معامله پیش از ارسال نیازمند بازبینی انسانی است.' : 'سیگنال بحرانی یافت نشد.'}</p>
          <ul style={{ margin: 0, paddingInlineStart: '1.2rem' }}>{compliance.signals.map((signal) => <li key={signal.code}>{signal.message}</li>)}</ul>
          <p className="small">{compliance.screening.note}</p>
        </section>}

        {docs && <section className="output" aria-label="آمادگی اسناد">
          <h3>آمادگی اسناد</h3>
          <p>{num(docs.readiness.readyCount)} از {num(docs.readiness.total)} سند الزامی ثبت شده است.</p>
          {docs.readiness.missing.length > 0 && <p>باقی‌مانده: {docs.readiness.missing.map((item) => item.label).join('، ')}</p>}
          <Link href="/documents" className="btn btn-ghost btn-sm" style={{ width: 'fit-content' }}>مدیریت اسناد پرونده</Link>
        </section>}
      </aside>
    </div>

    <section id="history" className="pane" aria-labelledby="history-title">
      <div className="pane-head"><div><h2 className="pane-title" id="history-title">تاریخچه ثبت‌شده</h2><p className="pane-note">پیام‌ها، یادداشت‌ها و اقدام‌های انسانی با فاعل ثبت‌شده.</p></div></div>
      <div className="filters" style={{ marginBlockEnd: '1rem' }}>
        <Field as="select" label="نوع رویداد" value={historyType} onChange={(event) => setHistoryType(event.target.value)}>
          <option value="all">همه</option>{Object.entries(EVENT_LABEL).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </Field>
        <Field label="نام ثبت‌کننده" value={historyActor} onChange={(event) => setHistoryActor(event.target.value)} />
        <Field label="از تاریخ" type="date" value={historyFrom} onChange={(event) => setHistoryFrom(event.target.value)} />
      </div>
      {timeline.length === 0 ? <Empty title="رویدادی برای این فیلتر نیست" /> : <ol className="timeline">
        {timeline.slice(0, historyLimit).map((item) => <li key={item.id}>
          <strong>{EVENT_LABEL[item.type] ?? 'اقدام'} · <bdi>{item.actor}</bdi></strong>
          <time dateTime={item.at}>{moment(item.at)}</time>
          <p dir="auto" className="pre">{item.text}</p>
          {item.referenceId && (item.type === 'cost-estimate' ? <a href="#terms" className="small">مشاهده برآورد جاری</a> : <Link href="/approvals" className="small">مشاهده درخواست تأیید</Link>)}
        </li>)}
      </ol>}
      {timeline.length > historyLimit && <Button variant="ghost" size="sm" onClick={() => setHistoryLimit((value) => value + 30)}>نمایش ۳۰ رویداد بیشتر</Button>}
    </section>

    <Modal open={Boolean(confirm)} title={confirm === 'regenerate' ? 'جایگزینی پیش‌نویس' : confirm === 'draft' ? 'ثبت نسخه نهایی برای تأیید' : 'ثبت سابقه محلی'} onClose={() => { if (!busy) setConfirm(null); }}>
      <p className="muted small">هیچ ایمیل یا سفارشی ارسال نمی‌شود. طرف پرونده: <bdi>{deal.contact?.email}</bdi></p>
      {confirm === 'regenerate' && <p className="small">پس از تولید موفق، متن و ویرایش‌های فعلی جایگزین می‌شوند.</p>}
      <div className="pane pane-glass" style={{ marginBlock: '.8rem' }}><p className="pre" dir="auto">{confirm === 'draft' || confirm === 'regenerate' ? draft : message}</p></div>
      <div className="btn-row">
        <Button busy={busy === 'save'} onClick={confirmAction}>{confirm === 'regenerate' ? 'تأیید و تولید مجدد' : 'تأیید و ثبت'}</Button>
        <Button variant="ghost" disabled={Boolean(busy)} onClick={() => setConfirm(null)}>انصراف</Button>
      </div>
    </Modal>
  </main>;
}
