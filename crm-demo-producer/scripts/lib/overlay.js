// Runs inside the CRM page (injected with addInitScript). Plain ES2017, no imports.
// The overlay layer is attached to <html>, outside <body>, so zooming <body> never scales the
// cursor or the highlights themselves.
(function installDemoOverlay(opts) {
  if (window.__demo) return;
  var o = opts || {};
  var root, cursor, spot, ring, tag;
  var cur = { x: o.cursorX || -100, y: o.cursorY || -100 };

  var PATTERNS = {
    email: /[\w.+-]+@[\w-]+\.[\w.-]+/,
    phone: /(?:\+33\s?|\b0)[1-9](?:[\s.-]?\d{2}){4}\b/,
    iban: /\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,7}(?:\s?[A-Z0-9]{1,3})?\b/,
  };
  var maskRegexes = (o.maskPatterns || []).map(function (k) { return PATTERNS[k]; }).filter(Boolean);
  var maskTexts = (o.maskTexts || []).filter(Boolean).map(function (t) { return String(t).toLowerCase(); });

  function css() {
    var s = document.createElement('style');
    s.textContent = [
      '#__demo-root{position:fixed;inset:0;pointer-events:none;z-index:2147483646;}',
      '#__demo-cursor{position:fixed;left:0;top:0;pointer-events:none;width:30px;height:30px;transform:translate(-3px,-2px);transition:filter .2s;filter:drop-shadow(0 2px 3px rgba(0,0,0,.35));z-index:2147483647;}',
      '#__demo-cursor.__halo::before{content:"";position:absolute;left:-14px;top:-14px;width:36px;height:36px;border-radius:50%;background:rgba(255,196,0,.35);}',
      '.__demo-ripple{position:fixed;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;border:3px solid rgba(255,170,0,.95);animation:__demo-rip .55s ease-out forwards;}',
      '@keyframes __demo-rip{from{transform:scale(.4);opacity:1}to{transform:scale(3.2);opacity:0}}',
      '#__demo-spot{position:fixed;border-radius:10px;box-shadow:0 0 0 200vmax rgba(10,20,40,.55);opacity:0;transition:opacity .45s ease, left .45s ease, top .45s ease, width .45s ease, height .45s ease;}',
      '#__demo-ring{position:fixed;border-radius:10px;border:3px solid #ffb400;box-shadow:0 0 0 4px rgba(255,180,0,.25),0 0 22px rgba(255,180,0,.55);opacity:0;transition:opacity .45s ease;animation:__demo-pulse 1.6s ease-in-out infinite;}',
      '@keyframes __demo-pulse{0%,100%{box-shadow:0 0 0 4px rgba(255,180,0,.25),0 0 18px rgba(255,180,0,.45)}50%{box-shadow:0 0 0 7px rgba(255,180,0,.18),0 0 30px rgba(255,180,0,.7)}}',
      '#__demo-tag{position:fixed;max-width:560px;padding:10px 16px;border-radius:8px;background:#13233f;color:#fff;font:600 20px/1.3 "Segoe UI",Arial,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.3);opacity:0;transition:opacity .4s ease;}',
      'body.__demo-zoomable{transition:transform .8s cubic-bezier(.4,0,.2,1);}',
      '.__demo-masked{filter:blur(7px) !important;}',
      // Dev tooling that must never appear in a demo (Laravel Debugbar, webpack overlay).
      '.phpdebugbar,.phpdebugbar-openhandler,.phpdebugbar-openhandler-overlay,#webpack-dev-server-client-overlay{display:none !important;}',
    ].join('\n');
    document.documentElement.appendChild(s);
  }

  var CURSOR_SVG = '<svg viewBox="0 0 24 24" width="30" height="30"><path d="M3 2l7.5 19 2.6-7.9L21 10.5z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>';

  function mount() {
    if (root || !document.documentElement) return;
    css();
    root = document.createElement('div'); root.id = '__demo-root';
    spot = document.createElement('div'); spot.id = '__demo-spot';
    ring = document.createElement('div'); ring.id = '__demo-ring';
    tag = document.createElement('div'); tag.id = '__demo-tag';
    cursor = document.createElement('div'); cursor.id = '__demo-cursor'; cursor.innerHTML = CURSOR_SVG;
    root.appendChild(spot); root.appendChild(ring); root.appendChild(tag);
    document.documentElement.appendChild(root);
    document.documentElement.appendChild(cursor);
    place();
  }

  function place() {
    if (cursor) cursor.style.transform = 'translate(' + (cur.x - 3) + 'px,' + (cur.y - 2) + 'px)';
  }

  document.addEventListener('mousemove', function (e) { cur.x = e.clientX; cur.y = e.clientY; place(); }, true);

  function box(el, pad) {
    var r = el.getBoundingClientRect();
    pad = pad === undefined ? 8 : pad;
    return { left: r.left - pad, top: r.top - pad, width: r.width + pad * 2, height: r.height + pad * 2 };
  }
  function setBox(node, b) {
    node.style.left = b.left + 'px'; node.style.top = b.top + 'px';
    node.style.width = b.width + 'px'; node.style.height = b.height + 'px';
  }

  function maskNode(el) {
    if (el && el.classList && !el.classList.contains('__demo-masked') && !el.closest('#__demo-root')) el.classList.add('__demo-masked');
  }
  function applyMasks() {
    if (!document.body) return;
    (o.maskSelectors || []).forEach(function (sel) {
      try { document.querySelectorAll(sel).forEach(maskNode); } catch (e) { /* invalid selector: reported by the recorder */ }
    });
    if (!maskRegexes.length && !maskTexts.length) return;
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    var n;
    while ((n = w.nextNode())) {
      var t = n.nodeValue;
      if (!t || t.length < 3) continue;
      var lower = t.toLowerCase();
      // Blur the parent element instead of splitting the text node: Vue 2 keeps references
      // to its text nodes and would break if they were replaced.
      if (maskRegexes.some(function (re) { return re.test(t); }) || maskTexts.some(function (m) { return lower.indexOf(m) !== -1; })) {
        maskNode(n.parentElement);
      }
      if (n.parentElement && /^(INPUT|TEXTAREA)$/.test(n.parentElement.tagName)) maskNode(n.parentElement);
    }
    document.querySelectorAll('input,textarea').forEach(function (i) {
      var v = i.value || '';
      if (v && (maskRegexes.some(function (re) { return re.test(v); }) || maskTexts.some(function (m) { return v.toLowerCase().indexOf(m) !== -1; }))) maskNode(i);
    });
  }
  var maskTimer = null;
  function scheduleMasks() { if (maskTimer) return; maskTimer = setTimeout(function () { maskTimer = null; applyMasks(); }, 30); }

  function start() {
    mount();
    applyMasks();
    new MutationObserver(scheduleMasks).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    document.addEventListener('input', scheduleMasks, true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  window.__demo = {
    setCursor: function (x, y) { cur.x = x; cur.y = y; mount(); place(); },
    halo: function (on) { mount(); cursor.classList.toggle('__halo', !!on); },
    ripple: function (x, y) {
      mount();
      var r = document.createElement('div'); r.className = '__demo-ripple';
      r.style.left = x + 'px'; r.style.top = y + 'px';
      root.appendChild(r); setTimeout(function () { r.remove(); }, 700);
    },
    highlight: function (el, h) {
      mount();
      h = h || {};
      var b = box(el, h.padding);
      var style = h.style || 'spotlight';
      if (style === 'spotlight' || style === 'zoom') { setBox(spot, b); spot.style.opacity = '1'; } else { spot.style.opacity = '0'; }
      setBox(ring, b); ring.style.opacity = '1';
      if (h.label) {
        tag.textContent = h.label;
        var below = b.top + b.height + 70 < window.innerHeight;
        tag.style.left = Math.max(16, Math.min(b.left, window.innerWidth - 580)) + 'px';
        tag.style.top = (below ? b.top + b.height + 14 : Math.max(16, b.top - 62)) + 'px';
        tag.style.opacity = '1';
      } else {
        tag.style.opacity = '0';
      }
    },
    clearHighlight: function () {
      if (!root) return;
      spot.style.opacity = '0'; ring.style.opacity = '0'; tag.style.opacity = '0';
    },
    zoomTo: function (el, scale) {
      var body = document.body;
      body.classList.add('__demo-zoomable');
      body.style.transform = 'none';
      var r = el.getBoundingClientRect();
      // A zoom that pushes the element past the screen edges hides what it was meant to show.
      scale = Math.min(scale, (window.innerWidth * 0.9) / r.width, (window.innerHeight * 0.85) / r.height);
      if (scale < 1.08) return false;
      var br = body.getBoundingClientRect();
      var cx = r.left + r.width / 2 - br.left;
      var cy = r.top + r.height / 2 - br.top;
      body.style.transformOrigin = cx + 'px ' + cy + 'px';
      // Shift so the element ends up centred on screen, not merely scaled in place.
      var dx = (window.innerWidth / 2 - (r.left + r.width / 2)) / scale;
      var dy = (window.innerHeight / 2 - (r.top + r.height / 2)) / scale;
      body.style.transform = 'scale(' + scale + ') translate(' + dx + 'px,' + dy + 'px)';
      return true;
    },
    unzoom: function () {
      var body = document.body;
      if (body) body.style.transform = 'none';
    },
    applyMasks: applyMasks,
  };
})
