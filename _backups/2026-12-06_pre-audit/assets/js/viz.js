// ============================================================
// Student Life Planner — Interactive Visualisation Layer
// Lightweight, dependency-free: CSS 3D + SVG + one <canvas>.
//   • Momentum Orbit  (3D concentric progress rings, 4 metrics)
//   • Task completion celebration (check draw + confetti + XP)
//   • Count-up numbers, sparklines, chart tooltips, KPI spotlight
// Every effect is skipped when reduced motion is requested
// (OS setting OR the in-app "Reduce motion" switch).
// ============================================================

class VizManager {
  constructor() {
    this._canvas = null;
    this._particles = [];
    this._raf = 0;
    this._orbTimer = null;
    this._uid = 0;
  }

  get reduced() {
    return document.documentElement.getAttribute('data-reduced-motion') === '1'
      || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  esc(s) { return window.ui ? window.ui.esc(s) : String(s ?? ''); }
  t(key, params) { return window.i18n ? window.i18n.t(key, params) : key; }

  cssVar(name, fallback) {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }

  // ------------------------------------------------------------
  // MOMENTUM ORBIT
  // ------------------------------------------------------------
  /**
   * metrics: [{ key, label, pct (0-100), value, sub, view, color }]
   * Rings are stacked in Z so pointer movement produces real parallax.
   */
  orbHTML(metrics) {
    const radii = [112, 95, 78, 61];
    const zs = [0, 16, 32, 48];
    const stroke = 10;
    const rings = metrics.map((m, i) => {
      const r = radii[i];
      const len = 2 * Math.PI * r;
      const p = Math.max(0, Math.min(100, Number(m.pct) || 0));
      const off = len * (1 - p / 100);
      return `
        <div class="orb-ring" data-k="${m.key}" style="--z:${zs[i]}px;--rc:${m.color};--i:${i}">
          <svg viewBox="0 0 240 240" aria-hidden="true" focusable="false">
            <circle class="orb-track" cx="120" cy="120" r="${r}" stroke-width="${stroke}"/>
            <circle class="orb-arc" cx="120" cy="120" r="${r}" stroke-width="${stroke}"
                    style="--len:${len.toFixed(2)};--off:${off.toFixed(2)};--i:${i}"/>
            <circle class="orb-knob" cx="120" cy="${120 - r}" r="${stroke / 2 - 1.5}"
                    style="--ang:${(p * 3.6).toFixed(1)}deg;--i:${i}"/>
          </svg>
        </div>`;
    }).join('');

    const chips = metrics.map(m => `
      <button type="button" class="orb-chip" data-k="${m.key}" style="--c:${m.color}" aria-pressed="false"
              aria-label="${this.esc(m.label)}: ${this.esc(m.value)} — ${this.esc(m.sub)}">
        <i aria-hidden="true"></i><span>${this.esc(m.label)}</span><b>${this.esc(m.value)}</b>
      </button>`).join('');

    return `
      <div class="orb-stage" id="orb-stage" data-metrics='${this.esc(JSON.stringify(metrics.map(m => ({
        key: m.key, label: m.label, value: m.value, sub: m.sub, view: m.view, color: m.color
      }))))}'>
        <div class="orb-scene" id="orb-scene" role="img"
             aria-label="${this.esc(this.t('orbAria'))}">
          <div class="orb" id="orb">
            <div class="orb-plate"></div>
            ${rings}
            <div class="orb-core" aria-live="polite">
              <span class="orb-core-label" id="orb-core-label"></span>
              <strong class="orb-core-val" id="orb-core-val"></strong>
              <span class="orb-core-sub" id="orb-core-sub"></span>
            </div>
          </div>
        </div>
        <div class="orb-legend" role="group" aria-label="${this.esc(this.t('orbLegend'))}">${chips}</div>
        <button type="button" class="btn btn-ghost btn-sm orb-open" id="orb-open"></button>
      </div>`;
  }

  bindOrb() {
    clearInterval(this._orbTimer);
    const stage = document.getElementById('orb-stage');
    if (!stage) return;
    const scene = document.getElementById('orb-scene');
    const orb = document.getElementById('orb');
    const metrics = JSON.parse(stage.dataset.metrics || '[]');
    if (!metrics.length) return;

    const label = document.getElementById('orb-core-label');
    const val = document.getElementById('orb-core-val');
    const sub = document.getElementById('orb-core-sub');
    const openBtn = document.getElementById('orb-open');
    const chips = [...stage.querySelectorAll('.orb-chip')];
    let pinned = null;
    let idx = 0;

    const show = (key) => {
      const m = metrics.find(x => x.key === key) || metrics[0];
      stage.dataset.active = m.key;
      label.textContent = m.label;
      val.textContent = m.value;
      sub.textContent = m.sub;
      stage.style.setProperty('--rc', m.color);
      val.style.setProperty('--rc', m.color);
      openBtn.textContent = this.t('orbOpen', { view: this.t(m.view) }) + ' →';
      openBtn.onclick = () => window.app.navigate(m.view === 'tasks' ? 'tasks' : m.view);
      chips.forEach(c => c.setAttribute('aria-pressed', String(c.dataset.k === pinned)));
      idx = metrics.findIndex(x => x.key === m.key);
    };

    chips.forEach(c => {
      c.addEventListener('mouseenter', () => { if (!pinned) show(c.dataset.k); });
      c.addEventListener('focus', () => { if (!pinned) show(c.dataset.k); });
      c.addEventListener('click', () => {
        pinned = pinned === c.dataset.k ? null : c.dataset.k;   // click again = unpin (user control)
        show(c.dataset.k);
      });
    });
    stage.querySelectorAll('.orb-ring').forEach(r => {
      r.addEventListener('mouseenter', () => { if (!pinned) show(r.dataset.k); });
    });
    show(metrics[0].key);

    // Entrance animation (arcs sweep in)
    if (this.reduced) {
      stage.classList.add('is-in');
      const st = document.createElement('style');
      st.textContent = '#orb-stage .orb, #orb-stage .orb-arc, #orb-stage .orb-knob{transition:none!important;animation:none!important}';
      stage.appendChild(st);
    } else {
      requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.add('is-in')));
    }

    // Pointer tilt + drag-to-spin
    if (!this.reduced) {
      let dragging = false, startX = 0, baseRy = 0, ryDrag = 0;
      const base = { rx: 22, ry: -16 };
      const apply = (rx, ry) => { orb.style.setProperty('--rx', rx + 'deg'); orb.style.setProperty('--ry', ry + 'deg'); };
      apply(base.rx, base.ry);

      scene.addEventListener('pointermove', (e) => {
        const r = scene.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width - 0.5;
        const ny = (e.clientY - r.top) / r.height - 0.5;
        if (dragging) {
          ryDrag = Math.max(-70, Math.min(70, baseRy + (e.clientX - startX) * 0.45));
          apply(base.rx - ny * 24, base.ry + ryDrag);
        } else {
          apply(base.rx - ny * 30, base.ry + nx * 34);
        }
      });
      scene.addEventListener('pointerdown', (e) => {
        dragging = true; startX = e.clientX; baseRy = ryDrag;
        orb.classList.add('is-dragging');
        try { scene.setPointerCapture(e.pointerId); } catch (_) {}
      });
      const end = () => {
        if (!dragging) return;
        dragging = false; ryDrag = 0; baseRy = 0;
        orb.classList.remove('is-dragging');
        apply(base.rx, base.ry);
      };
      scene.addEventListener('pointerup', end);
      scene.addEventListener('pointercancel', end);
      scene.addEventListener('pointerleave', () => { if (!dragging) apply(base.rx, base.ry); });

      // Gentle auto-tour through the metrics until the user interacts
      const pause = () => { this._orbPaused = true; };
      const resume = () => { this._orbPaused = false; };
      stage.addEventListener('pointerenter', pause);
      stage.addEventListener('pointerleave', resume);
      stage.addEventListener('focusin', pause);
      stage.addEventListener('focusout', resume);
      this._orbPaused = false;
      this._orbTimer = setInterval(() => {
        if (!document.body.contains(stage)) { clearInterval(this._orbTimer); return; }
        if (this._orbPaused || pinned || document.hidden) return;
        show(metrics[(idx + 1) % metrics.length].key);
      }, 3800);
    }
  }

  // ------------------------------------------------------------
  // NUMBERS, SPARKLINES, CHART TOOLTIP, SPOTLIGHT
  // ------------------------------------------------------------
  countUp(root = document) {
    root.querySelectorAll('[data-count]').forEach(el => {
      const target = Number(el.dataset.count) || 0;
      const suffix = el.dataset.suffix || '';
      if (this.reduced || target === 0) { el.textContent = target + suffix; return; }
      const dur = 900, t0 = performance.now();
      const tick = (now) => {
        const p = Math.min(1, (now - t0) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(target * eased) + suffix;
        if (p < 1 && document.body.contains(el)) requestAnimationFrame(tick);
      };
      el.textContent = '0' + suffix;
      requestAnimationFrame(tick);
    });
  }

  sparkline(values = []) {
    const v = values.map(Number);
    if (v.length < 2) return '';
    const id = 'sg' + (++this._uid);
    const w = 76, h = 34, pad = 3;
    const max = Math.max(1, ...v), min = Math.min(0, ...v);
    const pts = v.map((n, i) => [
      pad + (i * (w - pad * 2)) / (v.length - 1),
      h - pad - ((n - min) / (max - min || 1)) * (h - pad * 2)
    ]);
    let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      const cx = ((x0 + x1) / 2).toFixed(1);
      d += ` C${cx},${y0.toFixed(1)} ${cx},${y1.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
    }
    const area = `${d} L${pts[pts.length - 1][0].toFixed(1)},${h} L${pts[0][0].toFixed(1)},${h} Z`;
    return `
      <svg class="kpi-spark" viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false">
        <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="var(--accent)" stop-opacity=".35"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/>
        </linearGradient></defs>
        <path class="spark-area" d="${area}" style="fill:url(#${id})"/>
        <path class="spark-line" d="${d}"/>
      </svg>`;
  }

  /** Delegated, bound once: chart tooltips + KPI spotlight + keyboard activation of role=button */
  initGlobal() {
    if (this._globalBound) return;
    this._globalBound = true;

    const showTip = (col) => {
      const wrap = col.closest('.svg-chart-wrap');
      if (!wrap) return;
      let tip = wrap.querySelector('.chart-tip');
      if (!tip) { tip = document.createElement('div'); tip.className = 'chart-tip'; tip.setAttribute('aria-hidden', 'true'); wrap.appendChild(tip); }
      const d = col.dataset;
      tip.innerHTML = `<b>${this.esc(d.date || d.label)}</b>${this.esc(this.t('tipTasks', { n: d.tasks }))}<br>${this.esc(this.t('tipFocus', { n: d.focus }))}`;
      const cr = col.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
      tip.style.left = (cr.left + cr.width / 2 - wr.left) + 'px';
      tip.style.top = (cr.top - wr.top) + 'px';
      tip.classList.add('show');
    };
    const hideTip = (col) => col.closest('.svg-chart-wrap')?.querySelector('.chart-tip')?.classList.remove('show');

    document.addEventListener('mouseover', (e) => { const c = e.target.closest?.('.chart-col'); if (c) showTip(c); });
    document.addEventListener('mouseout', (e) => { const c = e.target.closest?.('.chart-col'); if (c) hideTip(c); });
    document.addEventListener('focusin', (e) => { const c = e.target.closest?.('.chart-col'); if (c) showTip(c); });
    document.addEventListener('focusout', (e) => { const c = e.target.closest?.('.chart-col'); if (c) hideTip(c); });

    document.addEventListener('pointermove', (e) => {
      const k = e.target.closest?.('.kpi-card');
      if (!k) return;
      const r = k.getBoundingClientRect();
      k.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      k.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });

    // Non-native buttons (div[role=button]) must respond to Enter / Space (WCAG 2.1.1)
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const el = e.target;
      if (el && el.getAttribute && el.getAttribute('role') === 'button' && !/^(BUTTON|A|INPUT)$/.test(el.tagName)) {
        e.preventDefault();
        el.click();
      }
    });
  }

  // ------------------------------------------------------------
  // CELEBRATION (task completion, level-up)
  // ------------------------------------------------------------
  _ensureCanvas() {
    if (this._canvas && document.body.contains(this._canvas)) return this._canvas;
    const c = document.createElement('canvas');
    c.className = 'fx-canvas';
    c.setAttribute('aria-hidden', 'true');
    document.body.appendChild(c);
    this._canvas = c;
    return c;
  }

  confetti(x, y, { count = 26, power = 1, spread = Math.PI * 1.2 } = {}) {
    if (this.reduced) return;
    const c = this._ensureCanvas();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = window.innerWidth * dpr; c.height = window.innerHeight * dpr;
    const palette = [
      this.cssVar('--accent', '#e34432'), this.cssVar('--accent-2', '#f59e0b'),
      this.cssVar('--forest', '#2f7a3a'), this.cssVar('--cobalt', '#0f66ae'), '#ffffff'
    ];
    for (let i = 0; i < count; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * spread;
      const s = (3 + Math.random() * 6) * power;
      this._particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        size: 4 + Math.random() * 5, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
        color: palette[(Math.random() * palette.length) | 0], life: 1, shape: Math.random() < 0.4 ? 'c' : 'r'
      });
    }
    if (!this._raf) this._loop(dpr);
  }

  _loop(dpr) {
    const c = this._canvas;
    const ctx = c.getContext('2d');
    const step = () => {
      ctx.clearRect(0, 0, c.width, c.height);
      this._particles = this._particles.filter(p => p.life > 0 && p.y < window.innerHeight + 40);
      for (const p of this._particles) {
        p.vy += 0.24; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= 0.012;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.6));
        ctx.translate(p.x * dpr, p.y * dpr); ctx.rotate(p.rot); ctx.fillStyle = p.color;
        if (p.shape === 'c') { ctx.beginPath(); ctx.arc(0, 0, p.size * 0.5 * dpr, 0, 6.3); ctx.fill(); }
        else ctx.fillRect(-p.size * 0.5 * dpr, -p.size * 0.28 * dpr, p.size * dpr, p.size * 0.56 * dpr);
        ctx.restore();
      }
      if (this._particles.length) this._raf = requestAnimationFrame(step);
      else { this._raf = 0; ctx.clearRect(0, 0, c.width, c.height); c.remove(); this._canvas = null; }
    };
    this._raf = requestAnimationFrame(step);
  }

  /** Visual feedback when a task becomes completed. Safe to call with any button element. */
  celebrateTask(btn, { levelUp = false } = {}) {
    if (!btn) return;
    const row = btn.closest('.task-item');
    if (!btn.classList.contains('checked')) {
      btn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';
    }
    btn.classList.add('just-checked');
    row?.classList.add('celebrating');
    const r = btn.getBoundingClientRect();
    this.confetti(r.left + r.width / 2, r.top + r.height / 2, { count: levelUp ? 40 : 24, power: levelUp ? 1.25 : 1 });
    if (levelUp) {
      setTimeout(() => this.confetti(window.innerWidth * 0.3, window.innerHeight * 0.55, { count: 34, power: 1.4 }), 140);
      setTimeout(() => this.confetti(window.innerWidth * 0.7, window.innerHeight * 0.55, { count: 34, power: 1.4 }), 260);
    }
  }
}

window.viz = new VizManager();
