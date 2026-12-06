// ============================================================
// Student Life Planner - HCI UI Components, Charts & 3D Prism
// ============================================================

class UIManager {
  constructor() {
    this.toastCounter = 0;
    this.confirmResolve = null;
  }

  esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Non-blocking Toast notification with optional Undo / action button
   */
  toast(message, type = 'info', options = {}) {
    const stack = document.getElementById('toast-stack');
    if (!stack) return;

    const id = ++this.toastCounter;
    const duration = options.duration || (options.actionLabel ? 6000 : 3800);
    const icons = {
      success: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="20 6 9 17 4 12"></polyline></svg>',
      error: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>',
      warning: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>',
      info: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>'
    };

    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.id = `toast-${id}`;
    el.setAttribute('role', 'status');
    el.innerHTML = `
      <div class="toast-icon">${icons[type] || icons.info}</div>
      <div class="toast-body">
        <div class="toast-msg">${this.esc(message)}</div>
      </div>
      ${options.actionLabel ? `<button type="button" class="toast-action">${this.esc(options.actionLabel)}</button>` : ''}
      <button type="button" class="toast-close" aria-label="Dismiss notification">&times;</button>
      <div class="toast-timer" style="animation-duration: ${duration}ms"></div>
    `;

    const removeToast = () => {
      el.classList.add('leaving');
      setTimeout(() => el.remove(), 220);
    };

    el.querySelector('.toast-close').addEventListener('click', removeToast);
    if (options.actionLabel && typeof options.onAction === 'function') {
      el.querySelector('.toast-action').addEventListener('click', () => {
        options.onAction();
        removeToast();
      });
    }

    // Limit to 4 visible toasts to avoid clutter
    while (stack.children.length >= 4) {
      stack.firstElementChild.remove();
    }
    stack.appendChild(el);
    requestAnimationFrame(() => el.classList.add('visible'));

    setTimeout(() => {
      if (document.body.contains(el)) removeToast();
    }, duration);
  }

  /**
   * Accessible Promise-based confirmation dialog (replaces window.confirm)
   */
  confirm({ title = 'Confirm Action', message = 'Are you sure?', confirmLabel = 'Confirm', cancelLabel = 'Cancel', danger = false } = {}) {
    return new Promise((resolve) => {
      const modal = document.getElementById('confirm-modal');
      if (!modal) {
        resolve(window.confirm(message));
        return;
      }
      this.confirmResolve = resolve;
      document.getElementById('confirm-modal-title').textContent = title;
      document.getElementById('confirm-modal-message').textContent = message;

      const okBtn = document.getElementById('confirm-modal-ok');
      const cancelBtn = document.getElementById('confirm-modal-cancel');
      okBtn.textContent = confirmLabel;
      cancelBtn.textContent = cancelLabel;
      okBtn.className = danger ? 'btn btn-danger' : 'btn btn-primary';

      modal.classList.add('active');
      okBtn.focus();
    });
  }

  resolveConfirm(val) {
    const modal = document.getElementById('confirm-modal');
    if (modal) modal.classList.remove('active');
    if (this.confirmResolve) {
      const fn = this.confirmResolve;
      this.confirmResolve = null;
      fn(val);
    }
  }

  /**
   * Animated SVG Progress Ring
   */
  renderProgressRingSVG(percent, size = 84, stroke = 7, color = 'var(--accent)', label = '') {
    const p = Math.max(0, Math.min(100, Number(percent) || 0));
    const r = (size - stroke) / 2;
    const c = 2 * Math.PI * r;
    const offset = c - (p / 100) * c;
    return `
      <div class="progress-ring-wrap" style="width:${size}px;height:${size}px;">
        <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" class="progress-ring-svg">
          <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--stone-light)" stroke-width="${stroke}" />
          <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}"
            stroke-linecap="round" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"
            transform="rotate(-90 ${size / 2} ${size / 2})" class="progress-ring-arc" />
        </svg>
        <div class="progress-ring-label">
          <span class="progress-ring-val">${p}%</span>
          ${label ? `<span class="progress-ring-sub">${this.esc(label)}</span>` : ''}
        </div>
      </div>
    `;
  }

  /**
   * Interactive 7-day SVG Productivity Bar & Trend Chart
   */
  renderWeeklyChartSVG(series = []) {
    if (!series.length) {
      return '<div class="empty-inline">No productivity data yet. Complete a task or focus session to begin.</div>';
    }
    const maxScore = Math.max(40, ...series.map(d => (d.tasks_completed * 20) + d.focus_minutes));
    const w = 520;
    const h = 180;
    const padX = 28;
    const padTop = 18;
    const padBottom = 30;
    const chartH = h - padTop - padBottom;
    const colW = (w - padX * 2) / series.length;

    const bars = series.map((d, i) => {
      const taskVal = d.tasks_completed * 20;
      const focusVal = d.focus_minutes;
      const total = taskVal + focusVal;
      const barH = Math.max(4, Math.round((total / maxScore) * chartH));
      const taskH = total > 0 ? Math.round((taskVal / total) * barH) : 0;
      const focusH = Math.max(0, barH - taskH);
      const x = padX + i * colW + (colW - 26) / 2;
      const yTotal = padTop + chartH - barH;
      const isToday = i === series.length - 1;

      return `
        <g class="chart-col" tabindex="0" role="img" aria-label="${this.esc(d.label)}: ${d.tasks_completed} tasks, ${d.focus_minutes} focus mins">
          <title>${this.esc(d.date)} (${this.esc(d.label)}): ${d.tasks_completed} tasks completed, ${d.focus_minutes}m focus</title>
          <rect x="${x}" y="${padTop}" width="26" height="${chartH}" rx="7" fill="var(--surface-subtle)" />
          ${focusH > 0 ? `<rect x="${x}" y="${yTotal}" width="26" height="${focusH}" rx="6" fill="var(--cobalt)" opacity="0.82" />` : ''}
          ${taskH > 0 ? `<rect x="${x}" y="${yTotal + focusH}" width="26" height="${taskH}" rx="6" fill="var(--accent)" />` : ''}
          ${total === 0 ? `<rect x="${x}" y="${padTop + chartH - 4}" width="26" height="4" rx="2" fill="var(--stone)" />` : ''}
          <text x="${x + 13}" y="${h - 10}" text-anchor="middle" font-size="11" font-weight="${isToday ? '700' : '500'}" fill="${isToday ? 'var(--accent)' : 'var(--pencil)'}">${this.esc(d.label)}</text>
        </g>
      `;
    }).join('');

    return `
      <div class="svg-chart-wrap">
        <svg viewBox="0 0 ${w} ${h}" class="svg-chart" aria-label="Weekly productivity chart">
          <line x1="${padX}" y1="${padTop + chartH / 2}" x2="${w - padX}" y2="${padTop + chartH / 2}" stroke="var(--stone-light)" stroke-dasharray="4 4" />
          ${bars}
        </svg>
        <div class="chart-legend">
          <span><i style="background:var(--accent)"></i> Tasks Completed</span>
          <span><i style="background:var(--cobalt)"></i> Focus Minutes</span>
        </div>
      </div>
    `;
  }

  /**
   * Priority Distribution Horizontal Stack + Bars
   */
  renderPriorityDistributionHTML(dist = {}) {
    const items = [
      { key: 'critical', label: 'Urgent', color: 'var(--ember)', count: Number(dist.critical || 0) },
      { key: 'high',     label: 'High',   color: '#ea580c',      count: Number(dist.high || 0) },
      { key: 'medium',   label: 'Medium', color: 'var(--amber)', count: Number(dist.medium || 0) },
      { key: 'low',      label: 'Low',    color: 'var(--cobalt)',count: Number(dist.low || 0) }
    ];
    const total = Math.max(1, items.reduce((s, x) => s + x.count, 0));

    return `
      <div class="prio-dist">
        <div class="prio-stack-bar" role="img" aria-label="Priority distribution bar">
          ${items.map(it => it.count > 0 ? `<div style="width:${(it.count / total) * 100}%;background:${it.color};" title="${it.label}: ${it.count}"></div>` : '').join('')}
        </div>
        <div class="prio-rows">
          ${items.map(it => `
            <div class="prio-row">
              <div class="prio-row-label"><span class="dot" style="background:${it.color}"></span>${it.label}</div>
              <div class="prio-row-bar"><span style="width:${Math.round((it.count / total) * 100)}%;background:${it.color}"></span></div>
              <div class="prio-row-val">${it.count}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  /**
   * Purposeful 3D Productivity Prism Widget (CSS 3D + subtle interactive parallax)
   */
  renderHero3DWidget({ completionPct = 0, focusMins = 0, streak = 0, level = 1 }) {
    return `
      <div class="hero-3d-stage" id="hero-3d-stage" title="Click to rotate productivity prism" role="button" tabindex="0" aria-label="Interactive 3D Productivity Prism: ${completionPct}% completion, ${focusMins} minutes focus, ${streak} day streak">
        <div class="hero-3d-orbit"></div>
        <div class="hero-3d-cube" id="hero-3d-cube">
          <div class="cube-face face-front">
            <span class="cube-eyebrow">Completion</span>
            <strong class="cube-num">${completionPct}%</strong>
            <span class="cube-sub">Daily Pulse</span>
          </div>
          <div class="cube-face face-right">
            <span class="cube-eyebrow">Deep Focus</span>
            <strong class="cube-num">${focusMins}m</strong>
            <span class="cube-sub">Logged Today</span>
          </div>
          <div class="cube-face face-back">
            <span class="cube-eyebrow">Streak</span>
            <strong class="cube-num">${streak}d</strong>
            <span class="cube-sub">Consistency</span>
          </div>
          <div class="cube-face face-left">
            <span class="cube-eyebrow">Rank</span>
            <strong class="cube-num">Lv.${level}</strong>
            <span class="cube-sub">Scholar XP</span>
          </div>
          <div class="cube-face face-top"></div>
          <div class="cube-face face-bottom"></div>
        </div>
        <div class="hero-3d-caption">Click prism to inspect metrics</div>
      </div>
    `;
  }

  bindHero3DParallax() {
    const stage = document.getElementById('hero-3d-stage');
    const cube = document.getElementById('hero-3d-cube');
    if (!stage || !cube) return;

    let faceIdx = 0;
    const baseRotations = [
      { x: -12, y: -18 },
      { x: -12, y: -108 },
      { x: -12, y: -198 },
      { x: -12, y: -288 }
    ];

    const applyRot = (dx = 0, dy = 0) => {
      const reduced = document.documentElement.getAttribute('data-reduced-motion') === '1'
        || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const base = baseRotations[faceIdx];
      if (reduced) {
        cube.style.transform = `rotateX(0deg) rotateY(${faceIdx * -90}deg)`;
        return;
      }
      cube.style.transform = `rotateX(${base.x + dy}deg) rotateY(${base.y + dx}deg)`;
    };

    stage.addEventListener('mousemove', (e) => {
      const rect = stage.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 20;
      const ny = -((e.clientY - rect.top) / rect.height - 0.5) * 16;
      applyRot(nx, ny);
    });

    stage.addEventListener('mouseleave', () => applyRot(0, 0));
    stage.addEventListener('click', () => {
      faceIdx = (faceIdx + 1) % 4;
      applyRot(0, 0);
    });
    stage.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        faceIdx = (faceIdx + 1) % 4;
        applyRot(0, 0);
      }
    });
    applyRot(0, 0);
  }

  /**
   * Subtle completion particle burst (skipped if reduced motion)
   */
  spawnCompletionBurst(anchorEl) {
    if (!anchorEl) return;
    const reduced = document.documentElement.getAttribute('data-reduced-motion') === '1'
      || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const rect = anchorEl.getBoundingClientRect();
    const burst = document.createElement('div');
    burst.className = 'xp-float-badge';
    burst.textContent = '+15 XP';
    burst.style.left = `${rect.left + rect.width / 2}px`;
    burst.style.top = `${rect.top}px`;
    document.body.appendChild(burst);
    setTimeout(() => burst.remove(), 900);
  }

  showShortcutsModal() {
    const modal = document.getElementById('shortcuts-modal');
    if (modal) modal.classList.add('active');
  }

  closeShortcutsModal() {
    const modal = document.getElementById('shortcuts-modal');
    if (modal) modal.classList.remove('active');
  }

  showOnboardingModal() {
    const modal = document.getElementById('onboarding-modal');
    if (modal) modal.classList.add('active');
  }

  closeOnboardingModal(markDone = true) {
    const modal = document.getElementById('onboarding-modal');
    if (modal) modal.classList.remove('active');
    if (markDone) {
      localStorage.setItem('slp_onboarding_done', '1');
      if (window.app && window.app.user && !window.app.user.onboarding_done) {
        fetch('api/auth.php?action=profile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ onboarding_done: 1 })
        }).catch(() => {});
      }
    }
  }
}

window.ui = new UIManager();
