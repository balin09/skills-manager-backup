import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { SKILL_DIR, ensureDir, resolveBinary } from './lib/config.mjs';
import { hash, stepTiming } from './lib/scenario.mjs';

const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function ffmpeg(cfg, args) {
  const r = spawnSync(resolveBinary(cfg, 'ffmpeg'), ['-hide_banner', '-loglevel', 'error', '-y', ...args], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.stderr || r.error}`);
}

async function renderCard(scenario, step, file) {
  const tpl = fs.readFileSync(path.join(SKILL_DIR, 'templates', 'card.html'), 'utf8');
  const c = step.card;
  const html = tpl
    .replace('{{KICKER}}', esc(c.kicker || scenario.meta.title))
    .replace('{{HEADING}}', esc(c.heading))
    .replace('{{SUBHEADING}}', esc(c.subheading))
    .replace('{{BULLETS}}', (c.bullets || []).map((b) => `<li>${esc(b)}</li>`).join(''));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    await page.setContent(html, { waitUntil: 'load' });
    await page.screenshot({ path: file });
  } finally {
    await browser.close();
  }
}

function segmentArgs(cfg, { videoInput, audioFile, voiceOffset, length }) {
  const { width, height, fps, crf, fade } = cfg.video;
  const vf = [
    `scale=${width}:${height}:force_original_aspect_ratio=decrease:flags=lanczos`,
    `pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=0x0b1527`,
    `fps=${fps}`, 'format=yuv420p',
    `fade=t=in:st=0:d=${fade}`, `fade=t=out:st=${(length - fade).toFixed(3)}:d=${fade}`,
  ].join(',');
  const delay = Math.round(voiceOffset * 1000);
  const af = `aformat=sample_rates=48000:channel_layouts=stereo,adelay=${delay}|${delay},apad,atrim=0:${length.toFixed(3)}`;
  return [
    ...videoInput, '-i', audioFile,
    '-filter_complex', `[0:v]${vf}[v];[1:a]${af}[a]`,
    '-map', '[v]', '-map', '[a]', '-t', length.toFixed(3),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', String(crf), '-r', String(fps),
    '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2',
  ];
}

export async function runRender(cfg, paths, scenario, state, slug, { force = false } = {}) {
  ensureDir(paths.intermediate);
  ensureDir(paths.output);
  const segments = [];
  for (const step of scenario.steps) {
    const st = state.steps[step.id] || {};
    if (!st.tts) throw new Error(`Step ${step.id}: no narration (run tts).`);
    const audioFile = path.join(paths.root, st.tts.file);
    const { pauseBefore, pauseAfter, minDuration } = stepTiming(step, cfg);
    const seg = path.join(paths.intermediate, `seg-${step.id}.mp4`);
    let key; let args;

    if (step.kind === 'card') {
      const length = Math.max(pauseBefore + st.tts.duration + pauseAfter, minDuration);
      key = hash({ card: step.card, title: scenario.meta.title, tts: st.tts.key, length, video: cfg.video });
      if (force || !st.render || st.render.key !== key || !fs.existsSync(seg)) {
        const png = path.join(paths.intermediate, `card-${step.id}.png`);
        await renderCard(scenario, step, png);
        args = segmentArgs(cfg, { videoInput: ['-loop', '1', '-framerate', String(cfg.video.fps), '-t', length.toFixed(3), '-i', png], audioFile, voiceOffset: pauseBefore, length });
      }
    } else {
      if (!st.record) throw new Error(`Step ${step.id}: not recorded (run record).`);
      const clip = path.join(paths.recordings, `${step.id}.webm`);
      const length = st.record.clipDuration;
      key = hash({ rec: st.record.key, at: st.record.recordedAt, start: st.record.clipStart, tts: st.tts.key, video: cfg.video });
      if (force || !st.render || st.render.key !== key || !fs.existsSync(seg)) {
        args = segmentArgs(cfg, { videoInput: ['-ss', st.record.clipStart.toFixed(3), '-t', length.toFixed(3), '-i', clip], audioFile, voiceOffset: st.record.voiceOffset, length });
      }
    }

    if (args) {
      ffmpeg(cfg, [...args, seg]);
      st.render = { key };
      console.log(`cut  ${step.id}: segment built`);
    } else {
      console.log(`cut  ${step.id}: unchanged`);
    }
    state.steps[step.id] = st;
    segments.push(seg);
  }

  const list = path.join(paths.intermediate, 'concat.txt');
  fs.writeFileSync(list, segments.map((s) => `file '${s.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'));
  const joined = path.join(paths.intermediate, 'joined.mp4');
  ffmpeg(cfg, ['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', joined]);

  const final = path.join(paths.output, `${slug}.mp4`);
  const music = cfg.audio.music && cfg.audio.music.path;
  const norm = cfg.audio.loudnorm ? ',loudnorm=I=-16:TP=-1.5:LRA=11' : '';
  if (music) {
    // Music is ducked under the voice (sidechain) so it never competes with the narration.
    ffmpeg(cfg, [
      '-i', joined, '-stream_loop', '-1', '-i', music,
      '-filter_complex',
      `[0:a]asplit=2[voice][key];[1:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=${cfg.audio.music.volume}[m];` +
      `[m][key]sidechaincompress=threshold=0.02:ratio=8:attack=20:release=400[duck];` +
      `[voice][duck]amix=inputs=2:duration=first:dropout_transition=0${norm}[a]`,
      '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', final,
    ]);
  } else {
    ffmpeg(cfg, ['-i', joined, '-map', '0:v', '-map', '0:a', '-c:v', 'copy',
      ...(norm ? ['-af', norm.slice(1)] : []), '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', final]);
  }
  console.log(`video: ${final}`);
  return final;
}
