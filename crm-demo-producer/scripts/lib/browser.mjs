import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { SKILL_DIR, assertAllowedUrl, authPath } from './config.mjs';
import { sleep } from './human.mjs';

const OVERLAY_SRC = fs.readFileSync(path.join(SKILL_DIR, 'scripts', 'lib', 'overlay.js'), 'utf8');

export function absoluteUrl(cfg, url) {
  const abs = new URL(url, cfg.baseUrl).toString();
  assertAllowedUrl(cfg, abs);
  return abs;
}

export async function launch({ headed = false } = {}) {
  return chromium.launch({ headless: !headed });
}

/**
 * A context that replays the saved login, refuses writes unless allowed, and (when `overlay`
 * is given) injects the demo cursor/highlight/mask layer into every page.
 */
export async function newContext(browser, cfg, { overlay = null, recordDir = null, allowWrites = false, blocked = [], account = null } = {}) {
  const statePath = authPath(cfg, account);
  if (!fs.existsSync(statePath)) {
    throw new Error(`No saved login${account ? ` for account "${account}"` : ''}. Run: produce.mjs auth${account ? ` ${account}` : ''}`);
  }
  const { width, height } = cfg.video;
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    storageState: statePath,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    ...(recordDir ? { recordVideo: { dir: recordDir, size: { width, height } } } : {}),
  });

  if (cfg.safety.blockWrites && !allowWrites) {
    const allow = (cfg.safety.allowWritePatterns || []).map((p) => new RegExp(p));
    await context.route('**/*', (route) => {
      const req = route.request();
      const m = req.method();
      if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS' || allow.some((re) => re.test(req.url()))) return route.continue();
      blocked.push(`${m} ${req.url()}`);
      return route.abort('blockedbyclient');
    });
  }

  if (overlay) {
    await context.addInitScript({ content: `(${OVERLAY_SRC.trim().replace(/;?\s*$/, '')})(${JSON.stringify(overlay)});` });
  }
  return context;
}

export async function gotoReady(page, cfg, url, waitFor) {
  const abs = absoluteUrl(cfg, url);
  await page.goto(abs, { waitUntil: 'domcontentloaded', timeout: cfg.interaction.readyTimeoutMs });
  if (new URL(page.url()).pathname.includes(cfg.loginPathPattern)) {
    throw new Error('Redirected to the login page: the saved session expired. Run: produce.mjs auth');
  }
  await page.waitForLoadState('networkidle', { timeout: cfg.interaction.readyTimeoutMs }).catch(() => {});
  if (waitFor) await page.locator(waitFor).first().waitFor({ state: 'visible', timeout: cfg.interaction.readyTimeoutMs });
  await waitNoSpinner(page, cfg);
  await sleep(cfg.interaction.settleAfterLoadMs);
}

// Loading indicators are what make a raw recording look like a test run: wait them out.
export async function waitNoSpinner(page, cfg) {
  const spinner = page.locator('.preloader:visible, .spinner-border:visible, .spinner-grow:visible, .b-overlay:visible, .loader:visible, .loading:visible');
  const deadline = Date.now() + cfg.interaction.readyTimeoutMs;
  while (Date.now() < deadline) {
    if ((await spinner.count().catch(() => 0)) === 0) return;
    await sleep(150);
  }
}
