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

    message = window.i18n ? window.i18n.tr(message) : message;
    if (options.actionLabel && window.i18n) options.actionLabel = window.i18n.tr(options.actionLabel);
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
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.innerHTML = `
      <div class="toast-icon">${icons[type] || icons.info}</div>
      <div class="toast-body">
        <div class="toast-msg">${this.esc(message)}</div>
      </div>
      ${options.actionLabel ? `<button type="button" class="toast-action">${this.esc(options.actionLabel)}</button>` : ''}
      <button type="button" class="toast-close" aria-label="${this.esc(window.i18n ? window.i18n.tr('Dismiss notification') : 'Dismiss notification')}">&times;</button>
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
    if (window.i18n) { title = window.i18n.tr(title); message = window.i18n.tr(message); confirmLabel = window.i18n.tr(confirmLabel); cancelLabel = window.i18n.tr(cancelLabel); }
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
      <div class="progress-ring-wrap" style="width:${size}px;height:${size}px;" role="img" aria-label="${p}%${label ? ' ' + this.esc(label) : ''}">
        <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" class="progress-ring-svg">
          <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--stone-light)" stroke-width="${stroke}" />
          <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}"
            stroke-linecap="round" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"
            style="--c:${c.toFixed(2)};--o:${offset.toFixed(2)}"
            transform="rotate(-90 ${size / 2} ${size / 2})" class="progress-ring-arc" />
        </svg>
        <div class="progress-ring-label">
          <span class="progress-ring-val" data-count="${p}" data-suffix="%">${p}%</span>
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
      return `<div class="empty-inline">${this.esc(window.i18n.tr('No productivity data yet. Complete a task or focus session to begin.'))}</div>`;
    }
    const t = (k, p) => window.i18n.t(k, p);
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
        <g class="chart-col" tabindex="0" role="img" style="--i:${i}"
           data-date="${this.esc(d.date)} · ${this.esc(d.label)}" data-label="${this.esc(d.label)}" data-tasks="${d.tasks_completed}" data-focus="${d.focus_minutes}"
           aria-label="${this.esc(d.label)}: ${this.esc(t('tipTasks', { n: d.tasks_completed }))}, ${this.esc(t('tipFocus', { n: d.focus_minutes }))}">
          <rect class="bar-bg" x="${x}" y="${padTop}" width="26" height="${chartH}" rx="8" />
          ${focusH > 0 ? `<rect class="bar" x="${x}" y="${yTotal}" width="26" height="${focusH}" rx="7" fill="var(--cobalt)" opacity="0.85" />` : ''}
          ${taskH > 0 ? `<rect class="bar" x="${x}" y="${yTotal + focusH}" width="26" height="${taskH}" rx="7" fill="var(--accent)" />` : ''}
          ${total === 0 ? `<rect x="${x}" y="${padTop + chartH - 4}" width="26" height="4" rx="2" fill="var(--stone)" />` : ''}
          <text x="${x + 13}" y="${h - 10}" text-anchor="middle" font-size="11" font-weight="${isToday ? '700' : '500'}" fill="${isToday ? 'var(--accent-strong)' : 'var(--pencil)'}">${this.esc(d.label)}</text>
        </g>
      `;
    }).join('');

    return `
      <div class="svg-chart-wrap">
        <svg viewBox="0 0 ${w} ${h}" class="svg-chart" role="group" aria-label="${this.esc(t('weeklyChartAria'))}">
          <line x1="${padX}" y1="${padTop + chartH / 2}" x2="${w - padX}" y2="${padTop + chartH / 2}" stroke="var(--stone)" stroke-dasharray="4 5" opacity=".7" />
          ${bars}
        </svg>
        <div class="chart-legend">
          <span><i style="background:var(--accent)"></i>${this.esc(window.i18n.tr('Tasks Completed'))}</span>
          <span><i style="background:var(--cobalt)"></i>${this.esc(window.i18n.tr('Focus Minutes'))}</span>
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
   * Momentum Orbit — purposeful 3D progress visualisation (CSS 3D + SVG).
   * Four rings = four live metrics. Replaces the earlier CSS cube.
   */
  renderHero3DWidget({ completionPct = 0, focusMins = 0, streak = 0, level = 1, xpInLevel = 0, completed = 0, total = 0, focusGoal = 120 }) {
    const t = (k, p) => window.i18n.t(k, p);
    return window.viz.orbHTML([
      { key: 'tasks',  label: t('orbTasks'),  pct: completionPct,                       value: `${completionPct}%`,   sub: t('orbTasksSub', { a: completed, b: total }), view: 'tasks',      color: 'var(--orb-1)' },
      { key: 'focus',  label: t('orbFocus'),  pct: (focusMins / focusGoal) * 100,       value: `${focusMins}m`,       sub: t('orbFocusSub', { n: focusGoal }),            view: 'study',      color: 'var(--orb-2)' },
      { key: 'streak', label: t('orbStreak'), pct: (Math.min(streak, 7) / 7) * 100,     value: `${streak}d`,          sub: t('orbStreakSub'),                              view: 'habits',     color: 'var(--orb-3)' },
      { key: 'level',  label: t('orbLevel'),  pct: xpInLevel,                           value: `Lv.${level}`,         sub: t('orbLevelSub', { n: xpInLevel }),            view: 'statistics', color: 'var(--orb-4)' }
    ]);
  }

  bindHero3DParallax() {
    window.viz.bindOrb();
    window.viz.countUp(document.getElementById('main-content-view'));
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

  /**
   * Modal accessibility: move focus in, trap Tab, make background inert, restore focus on close.
   */
  initA11y() {
    const appShell = document.querySelector('.app-container');
    const focusables = (root) => [...root.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
      .filter(el => el.offsetParent !== null);

    const syncInert = () => {
      const anyOpen = !!document.querySelector('.modal-overlay.active');
      if (appShell) appShell.inert = anyOpen;
    };

    document.querySelectorAll('.modal-overlay').forEach(o => {
      o.setAttribute('aria-hidden', 'true');
      new MutationObserver(() => {
        const open = o.classList.contains('active');
        o.setAttribute('aria-hidden', open ? 'false' : 'true');
        if (open && !o._wasOpen) {
          o._wasOpen = true;
          o._returnFocus = document.activeElement;
          syncInert();
          setTimeout(() => {
            if (o.contains(document.activeElement)) return;
            const target = o.querySelector('[autofocus], .form-control, .form-select') || o.querySelector('.btn-primary') || focusables(o)[0];
            target?.focus();
          }, 40);
        } else if (!open && o._wasOpen) {
          o._wasOpen = false;
          syncInert();
          const back = o._returnFocus;
          if (back && document.body.contains(back) && typeof back.focus === 'function') setTimeout(() => { if (!document.querySelector('.modal-overlay.active')) back.focus(); }, 30);
        }
      }).observe(o, { attributes: true, attributeFilter: ['class'] });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const open = document.querySelector('.modal-overlay.active');
      if (!open) return;
      const items = focusables(open);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (!open.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    });

    // Click on the dark backdrop closes dismissible dialogs (not auth / confirm)
    document.querySelectorAll('.modal-overlay').forEach(o => {
      o.addEventListener('mousedown', (e) => {
        if (e.target !== o || o.id === 'auth-modal') return;
        if (o.id === 'confirm-modal') window.ui.resolveConfirm(false);
        else o.classList.remove('active');
      });
    });
  }
}

window.ui = new UIManager();
