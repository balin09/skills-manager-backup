import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { hash } from './scenario.mjs';

// Simulation layer: a project may ship mocks.mjs exporting
//   install(context, { state, account, scenario, step, log }) -> Promise<void>
// that registers Playwright routes answering in place of the CRM. Routes registered here run
// before the write-blocking route (Playwright runs the last registered first), so a mock can
// fulfil a POST that would otherwise be blocked; route.fallback() hands it back to the blocker.

function mocksFile(paths) {
  return paths ? path.join(paths.root, 'mocks.mjs') : null;
}

export function mocksFingerprint(paths) {
  const f = mocksFile(paths);
  return f && fs.existsSync(f) ? hash(fs.readFileSync(f, 'utf8')) : null;
}

export async function installMocks(context, paths, scenario, step, account) {
  const f = mocksFile(paths);
  if (!f || !fs.existsSync(f)) {
    if (step.mockState) throw new Error(`Step ${step.id} sets mockState but ${f} does not exist`);
    return;
  }
  const mod = await import(pathToFileURL(f).href + `?v=${fs.statSync(f).mtimeMs}`);
  const log = [];
  await mod.install(context, { state: step.mockState || null, account, scenario, step, log });
  return log;
}
