'use client';

import { useState } from 'react';
import { Button, Field } from '../ui/primitives.js';
import { Icon } from '../ui/shell.js';

const POINTS = [
  ['check', 'هر پیام و پیش‌فاکتور از تأیید انسانی عبور می‌کند.'],
  ['file', 'اتاق اسناد، بهای تمام‌شده و مقایسه تأمین‌کننده در یک فضا.'],
  ['route', 'پیگیری‌ها و اقدام‌های بعدی، خودکار از رکوردهای واقعی.'],
];

export default function LoginForm({ demo }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    const data = new FormData(event.currentTarget);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: data.get('email'), password: data.get('password') }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error ?? 'ورود انجام نشد.');
      window.location.assign('/');
    } catch (issue) {
      setError(issue.message);
      setBusy(false);
    }
  }

  return <main className="auth">
    <section className="auth-copy">
      <div className="brand"><span className="brand-logo"><Icon name="brand" size={24} /></span><span className="brand-copy"><strong>Negotia</strong><span>Trade operations</span></span></div>
      <div>
        <p className="eyebrow">فضای کاری تجارت خارجی</p>
        <h1>معامله را از گفت‌وگو تا تصمیم هدایت کنید.</h1>
        <p className="lead">Negotia مکالمه، شرایط، اسناد و بهای تمام‌شده را کنار هم می‌گذارد تا تیم شما پیش از هر اقدام، تصویر کامل داشته باشد.</p>
      </div>
      <div className="auth-points">{POINTS.map(([icon, text]) => <div key={text}><Icon name={icon} size={16} /><span>{text}</span></div>)}</div>
    </section>

    <section className="auth-card" aria-labelledby="signin">
      <h2 id="signin">ورود به فضای کاری</h2>
      <p className="muted small">با حسابی که مدیر فضای کاری ساخته است وارد شوید.</p>
      {demo && <div className="demo-box" role="note">
        <strong>حالت نمایشی روشن است</strong>
        <span>داده‌های این فضا نمونه‌اند و برای استفاده عملیاتی نیستند.</span>
        <span><code>{demo.email}</code> / <code>{demo.password}</code></span>
      </div>}
      <form onSubmit={submit} noValidate>
        <fieldset disabled={busy}>
          <Field label="ایمیل" name="email" type="email" dir="ltr" autoComplete="username" maxLength={254} defaultValue={demo?.email ?? ''} required />
          <div style={{ height: '.7rem' }} />
          <Field label="گذرواژه" name="password" type="password" dir="ltr" autoComplete="current-password" maxLength={256} defaultValue={demo?.password ?? ''} required />
          {error && <p className="notice" data-tone="danger" role="alert">{error}</p>}
          <Button type="submit" busy={busy}>{busy ? 'در حال ورود…' : 'ورود به فضای کاری'} <Icon name="arrow" size={16} /></Button>
        </fieldset>
      </form>
      <p className="muted small" style={{ marginTop: '.8rem' }}>ثبت‌نام عمومی وجود ندارد؛ برای ساخت حساب با مدیر فضای کاری تماس بگیرید.</p>
    </section>
  </main>;
}
