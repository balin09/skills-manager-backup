#!/usr/bin/env node
// Single entry point of the demo producer. Every engine reads the same scenario.json;
// state.json remembers what was produced from which inputs so only changed steps are redone.
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig, projectPaths, ensureDir, SKILL_DIR } from './lib/config.mjs';
import { loadScenario, loadState, saveJson, validateScenario, selectSteps, stepTiming } from './lib/scenario.mjs';

const USAGE = `Usage: node scripts/produce.mjs <command> [project] [options]

  auth [account]                    open a browser, log in, save the session (one per account: animateur, gestionnaire...)
  init <project>                    create the production folders
  explore <project> <url>           screenshot + outline of a CRM page into analysis/
          [--name n] [--wait-for css] [--headed] [--account a]
  validate <project>                check scenario.json
  tts <project>    [--steps a,b] [--force]
  check <project>  [--steps a,b] [--headed]        dry-run every step, verify selectors
  record <project> [--steps a,b] [--force] [--headed] [--allow-mutating]
  render <project> [--force]
  all <project>    [--force] [--allow-mutating]    tts + record + render
  status <project>`;

function parseArgs(argv) {
  const pos = []; const opt = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('--')) { opt[k] = next; i++; } else opt[k] = true;
    } else pos.push(a);
  }
  return { pos, opt };
}

function requireValid(scenario) {
  const { errors, warnings } = validateScenario(scenario);
  warnings.forEach((w) => console.log(`warn: ${w}`));
  if (errors.length) {
    errors.forEach((e) => console.log(`error: ${e}`));
    throw new Error('scenario.json is invalid');
  }
}

async function main() {
  const { pos, opt } = parseArgs(process.argv.slice(2));
  const [cmd, slug, extra] = pos;
  if (!cmd || cmd === 'help') { console.log(USAGE); return; }
  const cfg = loadConfig();

  if (cmd === 'auth') {
    const { runAuth } = await import('./auth.mjs');
    return runAuth(cfg, slug || null);
  }

  const paths = projectPaths(cfg, slug);
  if (cmd === 'init') {
    for (const k of ['root', 'analysis', 'narration', 'recordings', 'intermediate', 'output']) ensureDir(paths[k]);
    if (!fs.existsSync(paths.scenario)) {
      fs.copyFileSync(path.join(SKILL_DIR, 'templates', 'scenario-template.json'), paths.scenario);
    }
    console.log(`Project ready: ${paths.root}`);
    return;
  }
  if (cmd === 'explore') {
    if (!extra) throw new Error('explore needs a url');
    const { runExplore } = await import('./explore.mjs');
    return runExplore(cfg, { outDir: path.join(paths.analysis, 'pages'), url: extra, name: opt.name, waitFor: opt.waitFor, headed: !!opt.headed, account: opt.account || null });
  }

  cfg.__paths = paths;
  const scenario = loadScenario(paths.scenario);
  if (cmd === 'validate') {
    const { errors, warnings } = validateScenario(scenario);
    console.log(JSON.stringify({ ok: errors.length === 0, errors, warnings }, null, 2));
    if (errors.length) process.exitCode = 1;
    return;
  }

  requireValid(scenario);
  const state = loadState(paths.state);
  const save = () => saveJson(paths.state, state);
  const steps = selectSteps(scenario, opt.steps);
  const force = !!opt.force;

  try {
    if (cmd === 'tts' || cmd === 'all') {
      const { runTts } = await import('./tts.mjs');
      await runTts(cfg, paths, scenario, state, cmd === 'all' ? scenario.steps : steps, { force });
      save();
    }
    if (cmd === 'check') {
      const { runCheck } = await import('./record.mjs');
      await runCheck(cfg, paths, scenario, steps, { headed: !!opt.headed });
    }
    if (cmd === 'record' || cmd === 'all') {
      const { runRecord } = await import('./record.mjs');
      await runRecord(cfg, paths, scenario, state, cmd === 'all' ? scenario.steps : steps, { force, headed: !!opt.headed, allowMutating: !!opt.allowMutating });
      save();
    }
    if (cmd === 'render' || cmd === 'all') {
      const { runRender } = await import('./render.mjs');
      await runRender(cfg, paths, scenario, state, slug, { force });
      save();
    }
    if (cmd === 'status') {
      let total = 0;
      const rows = scenario.steps.map((s) => {
        const st = state.steps[s.id] || {};
        const t = stepTiming(s, cfg);
        const dur = st.record ? st.record.clipDuration : st.tts ? t.pauseBefore + st.tts.duration + t.pauseAfter : null;
        total += dur || 0;
        return { id: s.id, kind: s.kind, narration: st.tts ? `${st.tts.duration}s` : '-', recorded: s.kind === 'card' ? 'n/a' : st.record ? 'yes' : '-', overrun: st.record ? st.record.overrun : '', seconds: dur ? dur.toFixed(1) : '?' };
      });
      console.table(rows);
      console.log(`estimated total: ${Math.floor(total / 60)}m${String(Math.round(total % 60)).padStart(2, '0')}s`);
    }
    if (!['tts', 'check', 'record', 'render', 'all', 'status'].includes(cmd)) console.log(USAGE);
  } catch (e) {
    save();
    throw e;
  }
}

main().catch((e) => {
  console.error(`ERROR: ${e.message}`);
  process.exit(1);
});
