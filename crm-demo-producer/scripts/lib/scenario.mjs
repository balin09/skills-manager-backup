import fs from 'node:fs';
import crypto from 'node:crypto';

export const AUDIENCES = ['direction', 'responsables', 'equipes'];
export const ACTION_TYPES = ['moveTo', 'hover', 'click', 'type', 'press', 'select', 'scroll', 'scrollTo', 'wait', 'highlight', 'goto'];
export const HIGHLIGHT_STYLES = ['spotlight', 'outline', 'zoom'];

export function loadScenario(file) {
  if (!fs.existsSync(file)) throw new Error(`Scenario not found: ${file}`);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

export function saveJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

export function loadState(file) {
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { steps: {} };
}

export function hash(value) {
  return crypto.createHash('sha1').update(JSON.stringify(value)).digest('hex').slice(0, 12);
}

export function stepTiming(step, cfg) {
  const t = step.timing || {};
  return {
    pauseBefore: t.pause_before !== undefined ? t.pause_before : cfg.timing.defaultPauseBefore,
    pauseAfter: t.pause_after !== undefined ? t.pause_after : cfg.timing.defaultPauseAfter,
    minDuration: t.min_duration || 0,
  };
}

export function selectSteps(scenario, stepsArg) {
  if (!stepsArg) return scenario.steps;
  const wanted = String(stepsArg).split(',').map((s) => s.trim());
  const picked = scenario.steps.filter((s) => wanted.includes(String(s.id)));
  const missing = wanted.filter((w) => !picked.some((s) => String(s.id) === w));
  if (missing.length) throw new Error(`Unknown step id(s): ${missing.join(', ')}`);
  return picked;
}

export function validateScenario(sc) {
  const errors = [];
  const warnings = [];
  const m = sc.meta || {};
  if (!m.title) errors.push('meta.title is required');
  if (!AUDIENCES.includes(m.audience)) errors.push(`meta.audience must be one of ${AUDIENCES.join(', ')}`);
  if (!m.context) warnings.push('meta.context is empty: the scope of the demo is not stated');
  if (!['fr', 'en'].includes(m.language || 'fr')) errors.push('meta.language must be fr or en');
  if (!Array.isArray(sc.steps) || !sc.steps.length) errors.push('steps must be a non-empty array');

  const ids = new Set();
  (sc.steps || []).forEach((s, i) => {
    const where = `steps[${i}] (${s.id})`;
    if (s.id === undefined || s.id === '') errors.push(`${where}: id is required`);
    else if (!/^[a-z0-9][a-z0-9-]*$/.test(String(s.id))) errors.push(`${where}: id must be kebab-case (used in file names)`);
    if (ids.has(String(s.id))) errors.push(`${where}: duplicate id`);
    ids.add(String(s.id));
    if (!['card', 'screen'].includes(s.kind)) errors.push(`${where}: kind must be card or screen`);
    if (!s.narration || !s.narration.text) errors.push(`${where}: narration.text is required`);
    if (s.kind === 'card' && !(s.card && s.card.heading)) errors.push(`${where}: card.heading is required`);
    if (s.kind === 'screen') {
      if (!s.navigation || !s.navigation.url) errors.push(`${where}: navigation.url is required (each step must be replayable on its own)`);
      for (const [j, a] of [...(s.setup || []), ...(s.actions || [])].entries()) {
        if (!ACTION_TYPES.includes(a.type)) errors.push(`${where}: action ${j} has unknown type "${a.type}"`);
        const needsTarget = !['wait', 'press', 'scroll', 'goto'].includes(a.type);
        if (needsTarget && !a.target) errors.push(`${where}: action ${j} (${a.type}) needs a target`);
        if (a.type === 'type' && typeof a.text !== 'string') errors.push(`${where}: action ${j} (type) needs text`);
        if (a.type === 'highlight' && a.style && !HIGHLIGHT_STYLES.includes(a.style)) errors.push(`${where}: highlight style must be ${HIGHLIGHT_STYLES.join('/')}`);
        if (a.type === 'highlight' && !a.duration) warnings.push(`${where}: highlight on ${a.target} has no duration (default 3s)`);
      }
      if (!(s.actions || []).some((a) => a.type === 'highlight')) warnings.push(`${where}: no highlight - is there really nothing the viewer must look at?`);
    }
    const words = ((s.narration && s.narration.text) || '').split(/\s+/).filter(Boolean).length;
    if (words > 90) warnings.push(`${where}: narration is ${words} words (~${Math.round(words / 2.6)}s) - consider splitting the step`);
  });
  return { errors, warnings };
}
