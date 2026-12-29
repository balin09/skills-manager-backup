import fs from 'node:fs';
import path from 'node:path';
import { ensureDir } from './lib/config.mjs';
import { hash, stepTiming } from './lib/scenario.mjs';
import { installMocks, mocksFingerprint } from './lib/mocks.mjs';
import { launch, newContext, gotoReady, waitNoSpinner } from './lib/browser.mjs';
import { Human, sleep } from './lib/human.mjs';

function overlayOptions(cfg, scenario) {
  const p = scenario.privacy || {};
  return {
    maskPatterns: p.maskPatterns || cfg.safety.maskPatterns,
    maskSelectors: p.maskSelectors || [],
    maskTexts: p.maskTexts || [],
  };
}

// A step films with its own account, else the scenario's, else the default saved session.
export function stepAccount(scenario, step) {
  return step.account || (scenario.meta && scenario.meta.account) || null;
}

export function recordKey(cfg, scenario, step, ttsDuration) {
  return hash({
    account: stepAccount(scenario, step), mockState: step.mockState, mocks: mocksFingerprint(cfg.__paths), navigation: step.navigation, setup: step.setup, actions: step.actions, timing: step.timing,
    tts: ttsDuration, privacy: scenario.privacy, video: cfg.video, interaction: cfg.interaction,
  });
}

const loc = (page, a) => page.locator(a.target).nth(a.nth || 0);

// Off-camera preparation (open a tab, expand a section): fast, no human pacing.
async function runSetup(page, cfg, actions) {
  for (const a of actions || []) {
    if (a.mutating) throw new Error(`setup action on ${a.target} is mutating: setup must stay read-only`);
    switch (a.type) {
      case 'click': await loc(page, a).click(); break;
      case 'type': await loc(page, a).fill(a.text); break;
      case 'select': await loc(page, a).selectOption(a.value); break;
      case 'press': await page.keyboard.press(a.key); break;
      case 'scrollTo': await loc(page, a).scrollIntoViewIfNeeded(); break;
      case 'wait': await sleep((a.duration || 1) * 1000); break;
      case 'goto': await gotoReady(page, cfg, a.url, a.waitFor); break;
      default: throw new Error(`setup does not support "${a.type}"`);
    }
    if (a.waitFor) await page.locator(a.waitFor).first().waitFor({ state: 'visible', timeout: cfg.interaction.readyTimeoutMs });
    await waitNoSpinner(page, cfg);
  }
  await sleep(300);
}

async function highlight(page, human, a) {
  const l = loc(page, a);
  await human.scrollIntoViewIfNeeded(l);
  let style = a.style || 'spotlight';
  if (style === 'zoom') {
    const zoomed = await l.evaluate((el, z) => window.__demo.zoomTo(el, z), a.zoom || 1.6);
    if (zoomed) await sleep(900);
    else style = 'spotlight';
  }
  if (a.pointer) await human.moveToTarget(l);
  await l.evaluate((el, h) => window.__demo.highlight(el, h), { style, label: a.label || '', padding: a.padding });
  await sleep((a.duration || 3) * 1000);
  await page.evaluate(() => window.__demo.clearHighlight());
  if (style === 'zoom') {
    await page.evaluate(() => window.__demo.unzoom());
    await sleep(900);
  } else {
    await sleep(450);
  }
}

async function runAction(page, cfg, human, a) {
  switch (a.type) {
    case 'moveTo': await human.moveToTarget(loc(page, a)); break;
    case 'hover': await human.hover(loc(page, a), (a.hold || 0.7) * 1000); break;
    case 'click': await human.click(loc(page, a)); break;
    case 'type': await human.type(loc(page, a), a.text, { clear: !!a.clear }); break;
    case 'press': await human.press(a.key); break;
    case 'select': await human.select(loc(page, a), a.value); break;
    case 'scroll':
      if (a.target) await human.moveToTarget(loc(page, a));
      await human.scrollBy(a.pixels || 400);
      break;
    case 'scrollTo': await human.scrollTo(loc(page, a)); break;
    case 'wait': await sleep((a.duration || 1) * 1000); break;
    case 'goto':
      await gotoReady(page, cfg, a.url, a.waitFor);
      await human.syncCursor();
      break;
    case 'highlight': await highlight(page, human, a); break;
    default: throw new Error(`unknown action ${a.type}`);
  }
  if (a.waitFor) await page.locator(a.waitFor).first().waitFor({ state: 'visible', timeout: cfg.interaction.readyTimeoutMs });
  if (['click', 'press', 'select', 'goto'].includes(a.type)) await waitNoSpinner(page, cfg);
}

function assertMutatingAllowed(step, allowMutating) {
  const muts = (step.actions || []).filter((a) => a.mutating);
  if (muts.length && !allowMutating) {
    throw new Error(`Step ${step.id} has ${muts.length} mutating action(s) (${muts.map((a) => a.target).join(', ')}). ` +
      'They change CRM data: get explicit approval, then re-run with --allow-mutating.');
  }
}

export async function runRecord(cfg, paths, scenario, state, steps, { force = false, headed = false, allowMutating = false } = {}) {
  ensureDir(paths.recordings);
  const tmp = ensureDir(path.join(paths.intermediate, 'raw-video'));
  const browser = await launch({ headed });
  const report = [];
  try {
    for (const step of steps) {
      if (step.kind !== 'screen') continue;
      const st = (state.steps[step.id] = state.steps[step.id] || {});
      if (!st.tts) throw new Error(`Step ${step.id} has no narration yet: run tts first (the video is timed on the audio).`);
      assertMutatingAllowed(step, allowMutating);
      const key = recordKey(cfg, scenario, step, st.tts.duration);
      const out = path.join(paths.recordings, `${step.id}.webm`);
      if (!force && st.record && st.record.key === key && fs.existsSync(out)) {
        console.log(`rec  ${step.id}: unchanged`);
        continue;
      }

      const blocked = [];
      const context = await newContext(browser, cfg, { overlay: overlayOptions(cfg, scenario), recordDir: tmp, allowWrites: allowMutating, blocked, account: stepAccount(scenario, step) });
      await installMocks(context, cfg.__paths, scenario, step, stepAccount(scenario, step));
      const page = await context.newPage();
      const tCreate = Date.now();
      const { pauseBefore, pauseAfter, minDuration } = stepTiming(step, cfg);
      let tStart; let tEnd; let overrun = 0;
      try {
        await gotoReady(page, cfg, step.navigation.url, step.navigation.waitFor);
        await runSetup(page, cfg, step.setup);
        const human = new Human(page, cfg);
        await human.syncCursor();
        await sleep(250);
        tStart = Date.now();
        await sleep(pauseBefore * 1000);
        const tVoice = Date.now();
        for (const a of step.actions || []) {
          if (a.at !== undefined) {
            const wait = tVoice + a.at * 1000 - Date.now();
            if (wait > 0) await sleep(wait);
          }
          await runAction(page, cfg, human, a);
        }
        const plannedEnd = Math.max(tVoice + (st.tts.duration + pauseAfter) * 1000, tStart + minDuration * 1000);
        overrun = Math.max(0, (Date.now() - (tVoice + st.tts.duration * 1000)) / 1000);
        const rest = plannedEnd - Date.now();
        if (rest > 0) await sleep(rest);
        else await sleep(400);
        tEnd = Date.now();
      } catch (e) {
        await page.screenshot({ path: path.join(paths.intermediate, `error-${step.id}.png`) }).catch(() => {});
        await context.close().catch(() => {});
        throw new Error(`Recording step ${step.id} failed: ${e.message} (screenshot: intermediate/error-${step.id}.png)`);
      }
      const video = page.video();
      await context.close();
      fs.renameSync(await video.path(), out);
      st.record = {
        key,
        clipStart: (tStart - tCreate) / 1000,
        clipDuration: (tEnd - tStart) / 1000,
        voiceOffset: pauseBefore,
        recordedAt: tEnd,
        overrun: Math.round(overrun * 10) / 10,
        blockedWrites: blocked,
      };
      report.push({ step: step.id, duration: st.record.clipDuration.toFixed(1), overrun: st.record.overrun, blockedWrites: blocked.length });
      console.log(`rec  ${step.id}: ${st.record.clipDuration.toFixed(1)}s${overrun > 0.5 ? ` (actions ran ${overrun.toFixed(1)}s past the narration)` : ''}${blocked.length ? ` - ${blocked.length} write(s) blocked` : ''}`);
    }
  } finally {
    await browser.close();
  }
  return report;
}

// Dry run: replays each step fast, checks every target exists, screenshots the end state.
export async function runCheck(cfg, paths, scenario, steps, { headed = false } = {}) {
  const dir = ensureDir(path.join(paths.analysis, 'check'));
  const browser = await launch({ headed });
  const results = [];
  try {
    for (const step of steps) {
      if (step.kind !== 'screen') continue;
      const blocked = [];
      const context = await newContext(browser, cfg, { overlay: overlayOptions(cfg, scenario), blocked, account: stepAccount(scenario, step) });
      await installMocks(context, cfg.__paths, scenario, step, stepAccount(scenario, step));
      const page = await context.newPage();
      const problems = [];
      let phase = 'navigation';
      try {
        await gotoReady(page, cfg, step.navigation.url, step.navigation.waitFor);
        phase = 'setup';
        for (const [i, a] of (step.setup || []).entries()) { phase = `setup[${i}] ${a.type} ${a.target || ''}`; await runSetup(page, cfg, [a]); }
        phase = 'actions';
        for (const a of step.actions || []) {
          if (a.target) {
            // Menus and dropdown options render asynchronously: give the target a moment to appear.
            await page.locator(a.target).first().waitFor({ state: 'attached', timeout: 6000 }).catch(() => {});
            const n = await page.locator(a.target).count();
            if (n === 0) { problems.push(`${a.type}: "${a.target}" not found`); continue; }
            if (n > 1 && a.nth === undefined) problems.push(`${a.type}: "${a.target}" matches ${n} elements (first used)`);
            if (!(await loc(page, a).isVisible()) && a.type !== 'scrollTo') {
              await loc(page, a).scrollIntoViewIfNeeded().catch(() => {});
            }
          }
          if (a.mutating) { problems.push(`${a.type} on "${a.target}" is mutating: not executed in check`); continue; }
          if (['click', 'type', 'select', 'press', 'goto', 'scrollTo'].includes(a.type)) {
            await runSetup(page, cfg, [{ ...a, waitFor: a.waitFor }]).catch((e) => problems.push(`${a.type} "${a.target}": ${e.message.split('\n')[0]}`));
          }
        }
      } catch (e) {
        problems.push(`${phase}: ${e.message.split('\n')[0]}`);
      }
      const shot = path.join(dir, `${step.id}.png`);
      await page.screenshot({ path: shot }).catch(() => {});
      await context.close();
      results.push({ step: step.id, ok: problems.length === 0, problems, blockedWrites: blocked, screenshot: shot });
    }
  } finally {
    await browser.close();
  }
  console.log(JSON.stringify(results, null, 2));
  return results;
}
