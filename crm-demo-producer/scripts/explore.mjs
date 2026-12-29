import fs from 'node:fs';
import path from 'node:path';
import { ensureDir } from './lib/config.mjs';
import { launch, newContext, gotoReady } from './lib/browser.mjs';

// Collected in the page: what a presenter would notice, each with a selector usable by the recorder.
function outlinePage() {
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
  };
  const text = (el) => (el.innerText || el.value || el.getAttribute('aria-label') || el.title || '').replace(/\s+/g, ' ').trim().slice(0, 90);
  const cssPath = (el) => {
    if (el.id && !/^\d|__/.test(el.id) && document.querySelectorAll('#' + CSS.escape(el.id)).length === 1) return '#' + CSS.escape(el.id);
    for (const a of ['data-testid', 'data-test', 'name', 'aria-label']) {
      const v = el.getAttribute(a);
      if (v) {
        const sel = `${el.tagName.toLowerCase()}[${a}="${v.replace(/"/g, '\\"')}"]`;
        if (document.querySelectorAll(sel).length === 1) return sel;
      }
    }
    const classes = [...el.classList].filter((c) => !/^(active|show|collapsed|disabled|focus|hover|__demo)/.test(c) && !/^[a-z]-[0-9]/.test(c));
    for (let n = 1; n <= Math.min(3, classes.length); n++) {
      const sel = el.tagName.toLowerCase() + '.' + classes.slice(0, n).map((c) => CSS.escape(c)).join('.');
      if (document.querySelectorAll(sel).length === 1) return sel;
    }
    const t = text(el);
    if (t && t.length <= 40) return `${el.tagName.toLowerCase()}:has-text("${t.replace(/"/g, '\\"')}")`;
    const parent = el.parentElement;
    if (!parent || parent === document.body) return el.tagName.toLowerCase();
    const idx = [...parent.children].indexOf(el) + 1;
    return `${cssPath(parent)} > ${el.tagName.toLowerCase()}:nth-child(${idx})`;
  };
  const rect = (el) => {
    const r = el.getBoundingClientRect();
    return [Math.round(r.left), Math.round(r.top + window.scrollY), Math.round(r.width), Math.round(r.height)];
  };
  const pick = (selector, map, limit = 60) =>
    [...document.querySelectorAll(selector)].filter(visible).slice(0, limit).map((el) => ({ selector: cssPath(el), rect: rect(el), ...map(el) }));

  return {
    url: location.href,
    title: document.title,
    headings: pick('h1,h2,h3,h4,h5,.card-header,.card-title,legend', (el) => ({ tag: el.tagName.toLowerCase(), text: text(el) })),
    tabs: pick('[role=tab], .nav-tabs .nav-link, .nav-pills .nav-link', (el) => ({ text: text(el), active: el.classList.contains('active') })),
    buttons: pick('button, a.btn, [role=button], input[type=submit]', (el) => ({ text: text(el), disabled: !!el.disabled })),
    badges: pick('.badge, .tag, .status, .chip, [class*=statut], [class*=status]', (el) => ({ text: text(el) })),
    alerts: pick('.alert, .toast, .invalid-feedback, [role=alert]', (el) => ({ text: text(el) })),
    tables: pick('table', (el) => ({
      headers: [...el.querySelectorAll('thead th')].map(text).filter(Boolean),
      rows: el.querySelectorAll('tbody tr').length,
    }), 20),
    fields: pick('input:not([type=hidden]), select, textarea', (el) => ({
      type: el.type || el.tagName.toLowerCase(),
      label: (el.labels && el.labels[0] && text(el.labels[0])) || el.placeholder || el.name || '',
    })),
    cards: pick('.card, section, [class*=bloc], [class*=block], [class*=widget]', (el) => ({
      heading: text(el.querySelector('h1,h2,h3,h4,h5,h6,.card-header,.card-title,legend') || el).slice(0, 60),
    }), 40),
  };
}

export async function runExplore(cfg, { outDir, url, name, waitFor, headed, account }) {
  ensureDir(outDir);
  const blocked = [];
  const browser = await launch({ headed });
  try {
    const context = await newContext(browser, cfg, { blocked, account });
    const page = await context.newPage();
    await gotoReady(page, cfg, url, waitFor);
    const base = name || new URL(page.url()).pathname.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'home';
    const shot = path.join(outDir, `${base}.png`);
    const viewShot = path.join(outDir, `${base}-viewport.png`);
    await page.screenshot({ path: viewShot });
    await page.screenshot({ path: shot, fullPage: true });
    const outline = await page.evaluate(outlinePage);
    outline.blockedWrites = blocked;
    const jsonPath = path.join(outDir, `${base}.json`);
    fs.writeFileSync(jsonPath, JSON.stringify(outline, null, 2));
    console.log(JSON.stringify({ outline: jsonPath, screenshot: shot, viewport: viewShot, finalUrl: page.url(), blockedWrites: blocked }, null, 2));
  } finally {
    await browser.close();
  }
}
