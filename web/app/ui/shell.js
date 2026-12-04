'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useRef, useState } from 'react';

const UserContext = createContext(null);
export const useCurrentUser = () => useContext(UserContext);
const ROLE = { admin: 'مدیر', reviewer: 'بازبین', viewer: 'فقط مشاهده' };

const NAV = [
  { title: 'فضای کاری', items: [
    { href: '/', label: 'مرکز فرمان', icon: 'grid' },
    { href: '/#alerts', label: 'میز هشدارها', icon: 'bell' },
    { href: '/#inbox', label: 'پرونده‌ها', icon: 'inbox' },
    { href: '/approvals', label: 'تأییدهای انسانی', icon: 'check' },
  ] },
  { title: 'ابزارهای تجارت', items: [
    { href: '/landed-cost', label: 'بهای تمام‌شده', icon: 'chart' },
    { href: '/quotes', label: 'مقایسه تأمین‌کننده', icon: 'compare' },
    { href: '/documents', label: 'اتاق اسناد', icon: 'file' },
    { href: '/library', label: 'طرف‌ها و محصولات', icon: 'book' },
  ] },
  { title: 'محیط نمایشی', demo: true, items: [
    { href: '/trade-lab', label: 'شبیه‌ساز تجارت', icon: 'route' },
    { href: '/investor-demo', label: 'دموی سرمایه‌گذار', icon: 'spark' },
  ] },
];

const PATHS = {
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 6-2 6-2 8h16c0-2-2-2-2-8M10 20h4" /></>,
  refresh: <><path d="M20 6v5h-5M4 18v-5h5" /><path d="M19 11a7 7 0 0 0-12-5l-2 2m0 5a7 7 0 0 0 12 5l2-2" /></>,
  brand: <><path d="M5 18V6h4l6 12h4V6M5 6l14 12" /><path d="M15 6h4v4" /></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  inbox: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v13a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18.5z" /><path d="M4 13h4l1.5 2.2h5L16 13h4" /></>,
  check: <><circle cx="12" cy="12" r="9" /><path d="m8 12 2.7 2.7L16 9" /></>,
  chart: <><path d="M4 20V4M4 20h16" /><path d="m7 15 4-4 3 2 5-7" /></>,
  compare: <><path d="M4 7h15m-4-4 4 4-4 4M20 17H5m4-4-4 4 4 4" /></>,
  file: <><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v5h5M9 13h6M9 17h6" /></>,
  book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" /><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5" /></>,
  route: <><circle cx="6" cy="18" r="2.5" /><circle cx="18" cy="6" r="2.5" /><path d="M8.5 18H12a4 4 0 0 0 4-4V8.5" /></>,
  spark: <><path d="m12 3-1.6 5.2L5 10l5.4 1.8L12 17l1.6-5.2L19 10l-5.4-1.8z" /><path d="m19 17-.6 1.9L16.5 20l1.9.6L19 22l.6-1.4L21.5 20l-1.9-.5z" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7.5V12l3 2" /></>,
  arrow: <><path d="M19 12H5" /><path d="m11 6-6 6 6 6" /></>,
  menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
  close: <><path d="m6 6 12 12M18 6 6 18" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  moon: <><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" /></>,
  auto: <><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></>,
  out: <><path d="M9 4H5v16h4" /><path d="M14 8l4 4-4 4M18 12H9" /></>,
};

export function Icon({ name, size = 18 }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{PATHS[name] ?? PATHS.grid}</svg>;
}

const titleOf = (pathname, hash) => {
  if (pathname.startsWith('/conversations/')) return 'جزئیات پرونده';
  if (pathname === '/' && hash) return NAV.flatMap((group) => group.items).find((item) => item.href === `/${hash}`)?.label ?? 'مرکز فرمان';
  return NAV.flatMap((group) => group.items).find((item) => item.href === pathname)?.label ?? 'مرکز فرمان';
};

export default function AppShell({ children, user, environment, demo = false }) {
  const pathname = usePathname();
  const [hash, setHash] = useState('');
  const [theme, setTheme] = useState('system');
  const [offline, setOffline] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const menuButton = useRef(null);

  useEffect(() => {
    try { setTheme(localStorage.getItem('negotia-theme') || 'system'); } catch {}
    const sync = () => setOffline(!navigator.onLine);
    sync();
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => { window.removeEventListener('online', sync); window.removeEventListener('offline', sync); };
  }, []);

  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const root = document.documentElement;
      if (theme === 'system') delete root.dataset.theme;
      else root.dataset.theme = theme;
    };
    apply();
    query.addEventListener('change', apply);
    return () => query.removeEventListener('change', apply);
  }, [theme]);

  useEffect(() => {
    const sync = () => { setHash(window.location.hash); setMenuOpen(false); };
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event) => { if (event.key === 'Escape') { setMenuOpen(false); menuButton.current?.focus(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  function pickTheme(value) {
    setTheme(value);
    try { localStorage.setItem('negotia-theme', value); } catch {}
  }

  async function signOut() {
    setLogoutError('');
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' });
      if (!response.ok) throw new Error();
      window.location.assign('/login');
    } catch { setLogoutError('خروج انجام نشد؛ دوباره تلاش کنید.'); }
  }

  const current = hash ? `/${hash}` : pathname;
  function links(onNavigate) {
    return NAV.filter((group) => demo || !group.demo).map((group) => <div className="nav-group" key={group.title}>
      <span className="nav-group-title">{group.title}</span>
      {group.items.map((item) => {
        const active = item.href.includes('#') ? pathname === '/' && item.href === current : pathname === item.href && (item.href !== '/' || !hash);
        return <Link key={item.href} href={item.href} className="nav-link" aria-current={active ? (item.href.includes('#') ? 'location' : 'page') : undefined} title={item.label}
          onClick={() => { setMenuOpen(false); onNavigate?.(); }}><Icon name={item.icon} /><span>{item.label}</span></Link>;
      })}
    </div>);
  }

  const brand = <Link href="/" className="brand"><span className="brand-logo"><Icon name="brand" size={24} /></span><span className="brand-copy"><strong>Negotia</strong><span>Trade operations</span></span></Link>;
  const themeSwitch = <div className="theme-switch" role="group" aria-label="پوسته">
    {[['system', 'auto', 'پوسته سیستم'], ['light', 'sun', 'پوسته روشن'], ['dark', 'moon', 'پوسته تیره']].map(([value, icon, label]) =>
      <button key={value} type="button" aria-pressed={theme === value} aria-label={label} title={label} onClick={() => pickTheme(value)}><Icon name={icon} size={16} /></button>)}
  </div>;

  return <div className="shell">
    <a className="skip-link" href="#main">رفتن به محتوای اصلی</a>
    <aside className="rail">
      {brand}
      <div className="workspace-chip"><span className="pulse-dot" aria-hidden="true" /><span>{demo ? 'فضای کاری نمایشی' : 'فضای کاری تجارت خارجی'}</span></div>
      <nav className="rail-nav" aria-label="ناوبری اصلی">{links()}</nav>
      <div className="rail-footer">
        <div className="policy-line"><span className="pulse-dot" aria-hidden="true" /><span>سیاست شرکت فعال است</span></div>
        <div className="who"><span className="avatar">{user.name.slice(0, 1)}</span><div><strong>{user.name}</strong><span>{ROLE[user.role] ?? user.role}</span></div></div>
      </div>
    </aside>

    <div className="workspace">
      <header className="mobile-bar">
        {brand}
        <button ref={menuButton} type="button" className="icon-btn" aria-label={menuOpen ? 'بستن منوی ناوبری' : 'باز کردن منوی ناوبری'} aria-expanded={menuOpen} aria-controls="mobile-nav" onClick={() => setMenuOpen((value) => !value)}>
          <Icon name={menuOpen ? 'close' : 'menu'} />
        </button>
      </header>
      <div id="mobile-nav" className="pane" hidden={!menuOpen}>
        <nav aria-label="ناوبری موبایل">{links()}</nav>
      </div>

      <header className="topbar">
        <div className="crumbs"><span>فضای کاری</span><span className="sep" aria-hidden="true">/</span><strong>{titleOf(pathname, hash)}</strong></div>
        <div className="topbar-tools">
          <span className="env-tag">{environment}</span>
          {themeSwitch}
          <button type="button" className="btn btn-ghost btn-sm" onClick={signOut}><Icon name="out" size={15} /> خروج</button>
        </div>
      </header>

      {logoutError && <p className="banner banner-error" role="alert">{logoutError}</p>}
      {demo && <p className="banner banner-demo" role="status">حالت نمایشی روشن است · داده‌های این فضای کاری نمونه‌اند و مبنای تصمیم عملیاتی نیستند.</p>}
      {offline && <p className="banner banner-offline" role="status">ارتباط قطع شده است؛ ممکن است اطلاعات قدیمی باشد.</p>}

      <div id="main" tabIndex={-1}><UserContext.Provider value={user}>{children}</UserContext.Provider></div>
    </div>
  </div>;
}
