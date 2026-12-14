'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/* ---------- Button ---------- */
export function Button({ variant = 'solid', size, busy = false, disabled, className = '', children, ...props }) {
  const cls = ['btn', variant !== 'solid' ? `btn-${variant}` : '', size === 'sm' ? 'btn-sm' : '', className].filter(Boolean).join(' ');
  return <button type="button" className={cls} disabled={disabled || busy} aria-busy={busy || undefined} {...props}>{busy ? 'در حال انجام…' : children}</button>;
}

/* ---------- Contextual hint (tooltip) ---------- */
export function Hint({ label, children, tone }) {
  const id = useId();
  const trigger = useRef(null);
  const wrap = useRef(null);
  const bubble = useRef(null);
  const [tip, setTip] = useState(null);
  const [pinned, setPinned] = useState(false);
  const pinnedRef = useRef(false);

  function place() {
    const anchor = trigger.current;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const width = Math.min(250, window.innerWidth - 24);
    const below = rect.bottom + 150 <= window.innerHeight;
    setTip({
      width,
      left: Math.max(12, Math.min(rect.left + rect.width / 2 - width / 2, window.innerWidth - width - 12)),
      top: below ? rect.bottom + 8 : undefined,
      bottom: below ? undefined : window.innerHeight - rect.top + 8,
      side: below ? 'below' : 'above',
    });
  }

  function close() {
    pinnedRef.current = false;
    setPinned(false);
    setTip(null);
  }

  useEffect(() => {
    if (!tip) return;
    const onKey = (event) => { if (event.key === 'Escape') { close(); trigger.current?.focus(); } };
    const onDown = (event) => { if (!wrap.current?.contains(event.target) && !bubble.current?.contains(event.target)) close(); };
    const onMove = () => { if (!pinnedRef.current) close(); };
    window.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('resize', onMove);
    window.addEventListener('scroll', onMove, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('resize', onMove);
      window.removeEventListener('scroll', onMove, true);
    };
  }, [tip]);

  function toggle() {
    if (pinnedRef.current) { close(); return; }
    pinnedRef.current = true;
    setPinned(true);
    place();
  }

  return <span className="hint" ref={wrap}>
    <button ref={trigger} type="button" className="hint-trigger" aria-label={`راهنمای ${label}`} aria-describedby={id} aria-expanded={Boolean(tip)}
      onMouseEnter={place} onMouseLeave={() => { if (!pinnedRef.current) { setTip(null); } }}
      onFocus={place} onBlur={() => { if (!pinnedRef.current) setTip(null); }} onClick={toggle}>{tone ?? '؟'}</button>
    {tip && typeof document !== 'undefined' && createPortal(
      <span ref={bubble} className="hint-tip" id={id} role="tooltip" data-side={tip.side} style={{ width: tip.width, left: tip.left, top: tip.top, bottom: tip.bottom }}>{children}</span>,
      document.body,
    )}
    {pinned && <span className="visually-hidden" aria-live="polite">{typeof children === 'string' ? children : ''}</span>}
  </span>;
}

/* ---------- Field ---------- */
export function Field({ label, hint, help, error, id: suppliedId, as: Tag = 'input', className = '', ...props }) {
  const generated = useId();
  const id = suppliedId ?? generated;
  const describedBy = [error ? `${id}-error` : '', help ? `${id}-help` : ''].filter(Boolean).join(' ') || undefined;
  return <div className={`field ${className}`}>
    <div className="field-label"><label htmlFor={id}>{label}</label>{hint && <Hint label={label}>{hint}</Hint>}</div>
    <Tag id={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...props} />
    {help && <p className="field-help" id={`${id}-help`}>{help}</p>}
    {error && <p className="field-error" id={`${id}-error`}>{error}</p>}
  </div>;
}

/* ---------- Badge / empty / notice / meter ---------- */
const STATUS = { open: 'باز', awaiting_reply: 'در انتظار پاسخ', serious: 'جدی', closed: 'بسته', pending: 'در انتظار بررسی', approved: 'تأییدشده', rejected: 'ردشده', registered: 'ثبت‌شده', missing: 'ثبت‌نشده' };
export function Badge({ status, children, className = '' }) {
  return <span className={`badge ${status ? `badge-${status}` : 'badge-info'} ${className}`}>{children ?? STATUS[status] ?? status}</span>;
}
export function Empty({ title, children }) {
  return <div className="empty"><strong>{title}</strong>{children && <span>{children}</span>}</div>;
}
export function Notice({ tone = 'ok', children, role = 'status' }) {
  return <p className="notice" data-tone={tone} role={role}>{children}</p>;
}
export function Meter({ value, max, label, note }) {
  return <div className="meter-row"><span><span>{label}</span><bdi>{note}</bdi></span><meter className="meter" min={0} max={Math.max(max, 1)} value={Math.min(value, Math.max(max, 1))} aria-label={`${label}: ${note ?? value}`} /></div>;
}

/* ---------- Dialog ---------- */
export function Modal({ open, title, children, onClose, size }) {
  const ref = useRef(null);
  const heading = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
    if (!open) return () => { if (dialog.open) dialog.close(); };
  }, [open]);
  return <dialog ref={ref} className="sheet" aria-labelledby={heading} style={size ? { width: size } : undefined}
    onCancel={(event) => { event.preventDefault(); onClose(); }} onClose={onClose}>
    <h2 id={heading}>{title}</h2>
    {children}
  </dialog>;
}

/* ---------- Data table ---------- */
export function DataTable({ rows, columns, caption, pageSize = 20 }) {
  const [sort, setSort] = useState({ key: '', direction: 1 });
  const [page, setPage] = useState(0);
  useEffect(() => { setPage(0); }, [rows]);
  const ordered = useMemo(() => {
    const column = columns.find((item) => item.key === sort.key);
    if (!column?.value) return rows;
    return [...rows].sort((a, b) => String(column.value(a) ?? '').localeCompare(String(column.value(b) ?? ''), 'fa', { numeric: true }) * sort.direction);
  }, [rows, columns, sort]);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages - 1);
  return <>
    <div className="table-wrap" tabIndex={0} role="region" aria-label={caption}>
      <table className="table">
        <caption>{caption} · {rows.length.toLocaleString('fa-IR')} رکورد</caption>
        <thead><tr>{columns.map((column) => {
          const active = sort.key === column.key;
          return <th key={column.key} scope="col" aria-sort={active ? (sort.direction === 1 ? 'ascending' : 'descending') : 'none'}>
            {column.value ? <button type="button" onClick={() => { setSort({ key: column.key, direction: active ? -sort.direction : 1 }); setPage(0); }}>{column.label} <span aria-hidden="true">{active ? (sort.direction === 1 ? '↑' : '↓') : '↕'}</span></button> : column.label}
          </th>;
        })}</tr></thead>
        <tbody>{ordered.slice(current * pageSize, (current + 1) * pageSize).map((row) => <tr key={row.id}>{columns.map((column) => <td key={column.key}>{column.render ? column.render(row) : <bdi>{column.value(row)}</bdi>}</td>)}</tr>)}</tbody>
      </table>
    </div>
    {!rows.length && <Empty title="موردی یافت نشد" >فیلترها را تغییر دهید.</Empty>}
    <div className="pager">
      <Button variant="ghost" size="sm" disabled={current === 0} onClick={() => setPage(current - 1)}>قبلی</Button>
      <span role="status">صفحه {(current + 1).toLocaleString('fa-IR')} از {pages.toLocaleString('fa-IR')}</span>
      <Button variant="ghost" size="sm" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>بعدی</Button>
    </div>
  </>;
}

/* ---------- Segmented filter ---------- */
export function Segmented({ value, onChange, options, label }) {
  return <div className="segmented" role="group" aria-label={label}>{options.map(([key, text]) => <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}>{text}</button>)}</div>;
}
