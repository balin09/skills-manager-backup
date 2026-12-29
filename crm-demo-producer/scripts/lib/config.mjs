import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

export const SKILL_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

function deepMerge(base, over) {
  if (!over || typeof over !== 'object' || Array.isArray(over)) return over === undefined ? base : over;
  const out = { ...base };
  for (const k of Object.keys(over)) {
    out[k] = base && typeof base[k] === 'object' && !Array.isArray(base[k]) ? deepMerge(base[k], over[k]) : over[k];
  }
  return out;
}

// A local-config.json next to the default one holds per-machine overrides and is never shared.
export function loadConfig() {
  const def = JSON.parse(fs.readFileSync(path.join(SKILL_DIR, 'config', 'default-config.json'), 'utf8'));
  const localPath = path.join(SKILL_DIR, 'config', 'local-config.json');
  const local = fs.existsSync(localPath) ? JSON.parse(fs.readFileSync(localPath, 'utf8')) : {};
  const cfg = deepMerge(def, local);
  cfg.authStatePath = path.resolve(SKILL_DIR, cfg.authStatePath);
  return cfg;
}

// One saved session per account, so a scenario can switch between profiles (animateur, gestionnaire...).
export function authPath(cfg, account) {
  if (!account) return cfg.authStatePath;
  if (!/^[a-z0-9][a-z0-9-]*$/.test(account)) throw new Error(`Invalid account name "${account}" (kebab-case)`);
  return path.join(path.dirname(cfg.authStatePath), `${account}.json`);
}

export function projectPaths(cfg, slug) {
  if (!slug || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
    throw new Error(`Invalid project slug "${slug}" (use kebab-case, e.g. fiche-360-direction)`);
  }
  const root = path.join(cfg.productionsRoot, slug);
  return {
    root,
    scenario: path.join(root, 'scenario.json'),
    state: path.join(root, 'state.json'),
    analysis: path.join(root, 'analysis'),
    narration: path.join(root, 'narration'),
    recordings: path.join(root, 'recordings'),
    intermediate: path.join(root, 'intermediate'),
    output: path.join(root, 'output'),
  };
}

export function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
  return p;
}

function findOnPath(exe) {
  try {
    const out = execFileSync(process.platform === 'win32' ? 'where' : 'which', [exe], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return out.split(/\r?\n/).find(Boolean) || null;
  } catch {
    return null;
  }
}

// winget installs FFmpeg without refreshing the PATH of already-running shells.
function findWingetFfmpeg(exe) {
  const base = path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'WinGet', 'Packages');
  if (!fs.existsSync(base)) return null;
  for (const pkg of fs.readdirSync(base).filter((d) => /ffmpeg/i.test(d))) {
    const pkgDir = path.join(base, pkg);
    for (const sub of fs.readdirSync(pkgDir)) {
      const cand = path.join(pkgDir, sub, 'bin', `${exe}.exe`);
      if (fs.existsSync(cand)) return cand;
    }
  }
  return null;
}

export function resolveBinary(cfg, name) {
  const configured = cfg[`${name}Path`];
  if (configured && configured !== 'auto') return configured;
  const found = findOnPath(name) || findWingetFfmpeg(name);
  if (!found) throw new Error(`${name} not found. Install it (winget install Gyan.FFmpeg) or set ${name}Path in config/local-config.json`);
  return found;
}

export function assertAllowedUrl(cfg, url) {
  const host = new URL(url).hostname;
  if (!cfg.allowedHosts.includes(host)) {
    throw new Error(`Host "${host}" is not in allowedHosts. Demos run on a local/demo environment only; add the host to config/local-config.json if it is an approved demo environment.`);
  }
}
