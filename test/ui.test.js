import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import babel from '../web/node_modules/next/dist/compiled/babel/bundle.js';
import React from '../web/node_modules/react/index.js';
import { renderToStaticMarkup } from '../web/node_modules/react-dom/server.node.js';
import { api, ERRORS } from '../web/lib/api.js';

const file = new URL('../web/app/ui/primitives.js', import.meta.url);
const output = babel.core().transformSync(readFileSync(file, 'utf8'), { filename: file.pathname, configFile: false, babelrc: false, presets: [[babel.presetReact(), { runtime: 'automatic' }]], plugins: [babel.pluginTransformModulesCommonjs()] });
const ui = {};
new Function('require', 'exports', output.code)(createRequire(file), ui);
const render = (component, props) => renderToStaticMarkup(React.createElement(component, props));

test('fields wire labels, errors and help, and busy buttons disable themselves', () => {
  const field = render(ui.Field, { label: 'مقدار', error: 'مقدار معتبر نیست', help: 'مقدار کل سفارش', value: '', readOnly: true });
  const id = field.match(/<input id="([^"]+)"/)[1];
  assert.ok(field.includes(`for="${id}"`));
  assert.match(field, /aria-invalid="true"/);
  assert.ok(field.includes(`${id}-error`));
  assert.ok(field.includes(`${id}-help`));
  const button = render(ui.Button, { busy: true, children: 'ذخیره' });
  assert.match(button, /disabled=""/);
  assert.match(button, /aria-busy="true"/);
});

test('contextual help is a named, focusable control that starts collapsed', () => {
  const html = render(ui.Field, { label: 'اینکوترم', hint: 'هزینه‌ها را چه کسی می‌پردازد؟' });
  assert.match(html, /<button[^>]*type="button"[^>]*aria-label="راهنمای اینکوترم"/);
  assert.match(html, /aria-expanded="false"/);
  const describedBy = html.match(/aria-describedby="([^"]+)"/)[1];
  assert.ok(!html.includes(`id="${describedBy}"`), 'tooltip is only mounted while open');
});

test('table renders at most twenty of ten thousand rows and uses semantic sorting controls', () => {
  const rows = Array.from({ length: 10000 }, (_, id) => ({ id: String(id), name: `row-${id}` }));
  const html = render(ui.DataTable, { rows, columns: [{ key: 'name', label: 'نام', value: (row) => row.name }], caption: 'پرونده‌ها' });
  assert.equal((html.match(/<tr>/g) ?? []).length, 21);
  assert.match(html, /<caption>/);
  assert.match(html, /scope="col"/);
  assert.match(html, /aria-sort="none"/);
  assert.ok(!html.includes('row-9999'));
});

test('status labels carry meaning without color and user content is escaped', () => {
  assert.match(render(ui.Badge, { status: 'approved' }), /تأییدشده/);
  assert.match(render(ui.Badge, { status: 'pending' }), /در انتظار بررسی/);
  assert.match(render(ui.Badge, { children: '<script>alert(1)</script>' }), /&lt;script&gt;/);
});

test('error catalog handles network, session, permission and server failures without leaking server details', async (t) => {
  const original = globalThis.fetch;
  t.after(() => { globalThis.fetch = original; });
  globalThis.fetch = async () => { throw new Error('internal'); };
  await assert.rejects(api('/test'), { message: ERRORS.fa.network });
  for (const status of [401, 403, 404, 409, 500]) {
    globalThis.fetch = async () => new Response(JSON.stringify({ error: 'internal-secret-detail' }), { status });
    await assert.rejects(api('/test', { locale: 'en' }), { message: ERRORS.en[status] ?? ERRORS.en.server });
  }
});

function luminance(hex) {
  const channels = hex.match(/[a-f0-9]{2}/gi).slice(0, 3).map((channel) => parseInt(channel, 16) / 255).map((value) => (value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4));
  return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722;
}
function contrast(a, b) {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}
test('both themes keep text, semantic and accent pairs at AA contrast', () => {
  const css = readFileSync(new URL('../web/app/styles.css', import.meta.url), 'utf8');
  const blocks = [...css.matchAll(/(?::root|:root\[data-theme="dark"\])\s*\{([^}]+)\}/g)].map((match) => match[1]);
  const themes = blocks.map((body) => Object.fromEntries([...body.matchAll(/--([\w-]+):\s*(#[a-fA-F0-9]{6})(?:;|\s)/g)].map((match) => [match[1], match[2]]))).filter((tokens) => tokens.canvas);
  assert.equal(themes.length, 2, 'light and dark token sets');
  for (const tokens of themes) {
    for (const text of ['ink', 'muted', 'subtle']) {
      for (const surface of ['canvas', 'surface', 'surface-2', 'surface-3']) {
        assert.ok(contrast(tokens[text], tokens[surface]) >= 4.5, `${text}/${surface}`);
      }
    }
    for (const semantic of ['ok', 'danger', 'warn', 'info']) {
      assert.ok(contrast(tokens[semantic], tokens[`${semantic}-soft`]) >= 4.5, semantic);
    }
    assert.ok(contrast(tokens.accent, tokens['on-accent']) >= 4.5, 'accent/on-accent');
  }
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /@supports \(backdrop-filter/);
});

test('the design system keeps Persian-first type and glass surfaces with solid fallbacks', () => {
  const css = readFileSync(new URL('../web/app/styles.css', import.meta.url), 'utf8');
  const layout = readFileSync(new URL('../web/app/layout.js', import.meta.url), 'utf8');
  assert.match(layout, /@fontsource-variable\/estedad/, 'the Persian font is self-hosted');
  assert.match(css, /--font:\s*"Estedad Variable"/);
  assert.match(css, /font-size:\s*15\.5px/);
  assert.match(css, /line-height:\s*1\.9;/);
  assert.ok(!/\.eyebrow[^}]*text-transform:\s*uppercase/.test(css), 'Persian labels must not be uppercased');
  for (const selector of ['.pane', '.stat', '.tool-card', '.auth-card']) {
    assert.ok(css.includes(selector), `${selector} exists`);
  }
  assert.match(css, /backdrop-filter:\s*blur\(22px\)/);
  assert.match(css, /prefers-reduced-transparency/, 'glass degrades to a solid surface');
  assert.match(css, /\.table-wrap[^}]*background:\s*var\(--surface\)/, 'tables stay on a solid surface');
});
