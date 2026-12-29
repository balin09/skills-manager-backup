// Human-like interaction helpers. All movement goes through page.mouse so hover states fire and
// the injected cursor (which follows real mousemove events) stays in sync.

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class Human {
  constructor(page, cfg) {
    this.page = page;
    this.cfg = cfg.interaction;
    this.pos = { x: cfg.video.width * 0.55, y: cfg.video.height * 0.6 };
  }

  async syncCursor() {
    await this.page.evaluate(({ x, y }) => window.__demo && window.__demo.setCursor(x, y), this.pos).catch(() => {});
    await this.page.mouse.move(this.pos.x, this.pos.y).catch(() => {});
  }

  async pointIn(locator) {
    await locator.waitFor({ state: 'visible', timeout: this.cfg.readyTimeoutMs });
    const b = await locator.boundingBox();
    if (!b) throw new Error('target has no bounding box');
    // Aim near the centre, not exactly on it: a dead-centre landing every time looks robotic.
    return {
      x: b.x + b.width / 2 + rand(-0.15, 0.15) * Math.min(b.width, 120),
      y: b.y + b.height / 2 + rand(-0.15, 0.15) * Math.min(b.height, 40),
      box: b,
    };
  }

  async moveTo(x, y) {
    const from = { ...this.pos };
    const dist = Math.hypot(x - from.x, y - from.y);
    if (dist < 2) return;
    const duration = Math.min(1300, 280 + dist * 0.55) / (this.cfg.mouseSpeed || 1);
    const steps = Math.max(14, Math.min(60, Math.round(dist / 14)));
    // One curved control point to the side of the straight line gives a natural arc.
    const nx = -(y - from.y) / dist;
    const ny = (x - from.x) / dist;
    const bend = rand(-0.18, 0.18) * dist;
    const cx = (from.x + x) / 2 + nx * bend;
    const cy = (from.y + y) / 2 + ny * bend;
    for (let i = 1; i <= steps; i++) {
      const t = easeInOut(i / steps);
      const px = (1 - t) * (1 - t) * from.x + 2 * (1 - t) * t * cx + t * t * x;
      const py = (1 - t) * (1 - t) * from.y + 2 * (1 - t) * t * cy + t * t * y;
      await this.page.mouse.move(px, py);
      await sleep(duration / steps);
    }
    this.pos = { x, y };
  }

  async moveToTarget(locator) {
    await this.scrollIntoViewIfNeeded(locator);
    const p = await this.pointIn(locator);
    await this.moveTo(p.x, p.y);
    return p;
  }

  async scrollIntoViewIfNeeded(locator) {
    await locator.waitFor({ state: 'attached', timeout: this.cfg.readyTimeoutMs });
    const inView = await locator.evaluate((el) => {
      const r = el.getBoundingClientRect();
      if (!(r.top >= 60 && r.bottom <= window.innerHeight - 40)) return false;
      // Inside a scrolling list (dropdown options) the element can be in the window yet clipped.
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return !!hit && (hit === el || el.contains(hit) || hit.contains(el));
    });
    if (!inView) await this.scrollTo(locator);
  }

  async scrollTo(locator) {
    await locator.evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    await sleep(950);
  }

  async scrollBy(pixels) {
    const step = pixels > 0 ? 90 : -90;
    for (let done = 0; Math.abs(done) < Math.abs(pixels); done += step) {
      await this.page.mouse.wheel(0, step);
      await sleep(rand(28, 45));
    }
    await sleep(400);
  }

  async hover(locator, holdMs = 700) {
    await this.moveToTarget(locator);
    await sleep(holdMs);
  }

  async click(locator) {
    const p = await this.moveToTarget(locator);
    await sleep(rand(...this.cfg.hoverBeforeClickMs));
    await this.page.evaluate(({ x, y }) => window.__demo && window.__demo.ripple(x, y), p).catch(() => {});
    await this.page.mouse.down();
    await sleep(rand(60, 120));
    await this.page.mouse.up();
    await sleep(350);
  }

  async type(locator, text, { clear = false } = {}) {
    await this.click(locator);
    if (clear) {
      await this.page.keyboard.press('Control+A');
      await this.page.keyboard.press('Backspace');
    }
    const [lo, hi] = this.cfg.typingDelayMs;
    for (const ch of text) {
      await this.page.keyboard.type(ch);
      let d = rand(lo, hi);
      if (/[\s,.;:]/.test(ch) && Math.random() < 0.25) d += rand(150, 350);
      await sleep(d);
    }
    await sleep(300);
  }

  async press(key) {
    await sleep(rand(150, 300));
    await this.page.keyboard.press(key);
    await sleep(300);
  }

  async select(locator, value) {
    // Native <select> popups are not captured by the recorder: point at the control, then pick.
    await this.moveToTarget(locator);
    await sleep(rand(250, 400));
    await locator.selectOption(value);
    await sleep(450);
  }
}

export { sleep };
