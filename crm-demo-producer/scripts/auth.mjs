import { chromium } from 'playwright';
import { ensureDir, assertAllowedUrl, authPath } from './lib/config.mjs';
import path from 'node:path';

// The user types their own credentials in a visible window: the skill never handles passwords.
export async function runAuth(cfg, account = null) {
  const statePath = authPath(cfg, account);
  assertAllowedUrl(cfg, cfg.baseUrl);
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(cfg.baseUrl);
  console.log((account ? `[${account}] ` : '') + 'Log in with the DEMO account in the window that just opened (5 min max)...');
  const deadline = Date.now() + 5 * 60 * 1000;
  let loggedIn = false;
  while (Date.now() < deadline) {
    await page.waitForTimeout(1000);
    if (page.isClosed()) break;
    const u = new URL(page.url());
    if (u.protocol.startsWith('http') && !u.pathname.includes(cfg.loginPathPattern) && (await context.cookies()).length) {
      await page.waitForLoadState('networkidle').catch(() => {});
      loggedIn = !new URL(page.url()).pathname.includes(cfg.loginPathPattern);
      if (loggedIn) break;
    }
  }
  if (!loggedIn) {
    await browser.close().catch(() => {});
    throw new Error('Login not detected before timeout.');
  }
  ensureDir(path.dirname(statePath));
  await context.storageState({ path: statePath });
  await browser.close();
  console.log(`Session saved to ${statePath}`);
}
