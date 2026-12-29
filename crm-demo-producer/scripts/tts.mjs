import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ensureDir, resolveBinary } from './lib/config.mjs';
import { hash } from './lib/scenario.mjs';

function voiceFor(cfg, scenario) {
  const lang = (scenario.meta && scenario.meta.language) || 'fr';
  return { provider: cfg.voice.provider, lang, ...cfg.voice[lang], ...(scenario.voice || {}) };
}

// Providers share one contract: synthesize(text, voice, outFile) -> writes an mp3.
const PROVIDERS = {
  async edge(text, voice, outFile) {
    const { MsEdgeTTS, OUTPUT_FORMAT } = await import('msedge-tts');
    const tts = new MsEdgeTTS();
    try {
      await tts.setMetadata(voice.voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
      const tmpDir = fs.mkdtempSync(path.join(path.dirname(outFile), '.tts-'));
      const { audioFilePath } = await tts.toFile(tmpDir, text, { rate: voice.rate, pitch: voice.pitch });
      fs.renameSync(audioFilePath, outFile);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } finally {
      tts.close();
    }
  },
};

export function audioDuration(cfg, file) {
  const out = execFileSync(resolveBinary(cfg, 'ffprobe'), ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' });
  return Math.round(parseFloat(out) * 1000) / 1000;
}

export function narrationKey(step, voice) {
  return hash({ text: step.narration.text, voice });
}

export async function runTts(cfg, paths, scenario, state, steps, { force = false } = {}) {
  ensureDir(paths.narration);
  const voice = voiceFor(cfg, scenario);
  const synth = PROVIDERS[voice.provider];
  if (!synth) throw new Error(`Unknown TTS provider "${voice.provider}". Available: ${Object.keys(PROVIDERS).join(', ')}`);

  for (const step of steps) {
    const key = narrationKey(step, voice);
    const file = path.join(paths.narration, `${step.id}.mp3`);
    const st = (state.steps[step.id] = state.steps[step.id] || {});
    if (!force && st.tts && st.tts.key === key && fs.existsSync(file)) {
      console.log(`tts  ${step.id}: unchanged (${st.tts.duration}s)`);
      continue;
    }
    let lastErr;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await synth(step.narration.text, voice, file);
        lastErr = null;
        break;
      } catch (e) {
        lastErr = e;
        await new Promise((r) => setTimeout(r, 1500 * attempt));
      }
    }
    if (lastErr) throw new Error(`TTS failed for step ${step.id}: ${lastErr.message}`);
    const duration = audioDuration(cfg, file);
    st.tts = { key, duration, file: path.relative(paths.root, file) };
    console.log(`tts  ${step.id}: ${duration}s`);
  }
}
