// ============================================================
// Student Life Planner - HCI Core Application Controller
// ============================================================

class StudentLifeApp {
  constructor() {
    this.user = null;
    this.currentView = 'dashboard';
    this.tasks = [];
    this.trashTasks = [];
    this.events = [];
    this.medications = [];
    this.medHistory = [];
    this.workouts = [];
    this.habits = [];
    this.missions = [];
    this.projects = [];
    this.conflicts = [];
    this.notifications = [];
    this.unreadNotifs = 0;
    this.analytics = null;
    this.studyStats = null;
    this.leaderboardData = null;
    this.lifeBalance = null;
    this.joinedRoomId = null;
    this.authMode = 'login';
    this.editingEventId = null;
    this.editingMedId = null;

    // Task workspace state
    this.taskState = {
      filter: 'all', // all, pending, today, upcoming, overdue, completed, trash
      priority: '',
      category: '',
      sort: 'smart',
      search: '',
      selectedIds: new Set(),
      draggedId: null
    };

    // Calendar state
    const now = new Date();
    this.calendarState = {
      mode: 'month', // month | week | day
      year: now.getFullYear(),
      month: now.getMonth(),
      selectedDate: this.toLocalDateStr(now)
    };

    // Prayer Adhkar tab
    this.adhkarTab = 'morning';

    // Undo / Redo command stack for Task operations
    this.undoStack = [];
    this.redoStack = [];

    // Pomodoro Timer State (wall-clock anchored to prevent drift)
    this.pomodoro = {
      interval: null,
      phase: 'work', // work | short_break | long_break
      timeLeft: 25 * 60,
      totalTime: 25 * 60,
      endTimestamp: null,
      isRunning: false,
      cyclesCompleted: 0,
      mode: 'pomodoro_25',
      subject: 'Algorithms & Data Structures',
      linkedTaskId: null
    };

    // Modal Edit state
    this.editingTaskId = null;
    this.modalSubtasks = [];
  }

  toLocalDateStr(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  esc(v) {
    return window.ui ? window.ui.esc(v) : String(v ?? '');
  }

  // ==========================================
  // INITIALIZATION & PREFERENCES
  // ==========================================

  async init() {
    this.applySavedPreferences();
    this.bindGlobalEvents();
    this.initSystemThemeListener();
    window.viz.initGlobal();
    window.ui.initA11y();
    await this.checkAuth();
  }

  applySavedPreferences() {
    const savedTheme = localStorage.getItem('slp_theme') || 'light';
    const savedAccent = localStorage.getItem('slp_accent') || 'ember';
    const savedDensity = localStorage.getItem('slp_density') || 'comfortable';
    const savedMotion = localStorage.getItem('slp_reduced_motion') || '0';
    const sidebarCollapsed = localStorage.getItem('slp_sidebar_collapsed') === '1';

    this.setTheme(savedTheme, false);
    this.setAccent(savedAccent, false);
    this.setDensity(savedDensity, false);
    this.setReducedMotion(savedMotion === '1', false);

    if (sidebarCollapsed) {
      document.querySelector('.sidebar')?.classList.add('collapsed');
    }

    const savedLang = localStorage.getItem('slp_lang') || 'en';
    window.i18n.setLanguage(savedLang);
  }

  initSystemThemeListener() {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', () => {
      if ((localStorage.getItem('slp_theme') || 'light') === 'system') {
        this.setTheme('system', false);
      }
    });
  }

  // ==========================================
  // AUTHENTICATION
  // ==========================================

  async checkAuth() {
    try {
      const res = await fetch('api/auth.php?action=me');
      const data = await res.json();
      if (data.success && data.user) {
        this.user = data.user;
        await this.showApp();
      } else {
        this.showAuthModal();
      }
    } catch (e) {
      this.showAuthModal();
    }
  }

  showAuthModal() {
    document.getElementById('auth-modal')?.classList.add('active');
  }

  hideAuthModal() {
    document.getElementById('auth-modal')?.classList.remove('active');
  }

  setAuthError(msg) {
    const el = document.getElementById('auth-error-msg');
    if (el) {
      el.textContent = msg || '';
      el.style.display = msg ? 'block' : 'none';
    }
  }

  switchAuthTab(mode = 'login') {
    this.authMode = mode;
    this.setAuthError('');
    const isReg = mode === 'register';
    document.getElementById('auth-tab-login')?.classList.toggle('active', !isReg);
    document.getElementById('auth-tab-register')?.classList.toggle('active', isReg);
    const regFields = document.getElementById('auth-register-fields');
    if (regFields) regFields.style.display = isReg ? 'block' : 'none';
    const btnLogin = document.getElementById('auth-submit-login');
    const btnReg = document.getElementById('auth-submit-register');
    if (btnLogin) btnLogin.style.display = isReg ? 'none' : 'inline-flex';
    if (btnReg) btnReg.style.display = isReg ? 'inline-flex' : 'none';
  }

  async quickDemoLogin() {
    this.setAuthError('');
    try {
      const res = await fetch('api/auth.php?action=quick_demo', { method: 'POST' });
      const data = await res.json();
      if (data.success && data.user) {
        this.user = data.user;
        this.hideAuthModal();
        await this.showApp();
        window.ui.toast(`Welcome back, ${this.user.name}!`, 'success');
      } else {
        this.setAuthError(data.error || 'Demo login failed.');
      }
    } catch (e) {
      this.setAuthError('Unable to reach server.');
    }
  }

  async login(email, password) {
    this.setAuthError('');
    if (!email.trim() || !password) {
      this.setAuthError('Please enter both email and password.');
      return;
    }
    try {
      const res = await fetch('api/auth.php?action=login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password })
      });
      const data = await res.json();
      if (data.success) {
        this.user = data.user;
        this.hideAuthModal();
        await this.showApp();
        window.ui.toast(`Signed in as ${this.user.name}`, 'success');
      } else {
        this.setAuthError(data.error || 'Invalid credentials.');
      }
    } catch (e) {
      this.setAuthError('Network error while signing in.');
    }
  }

  async register(name, email, password, wilayaId, wilayaName) {
    this.setAuthError('');
    if (!email.trim() || !password || password.length < 6) {
      this.setAuthError('Provide a valid email and a password of at least 6 characters.');
      return;
    }
    try {
      const res = await fetch('api/auth.php?action=register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim() || 'Student', email: email.trim(), password, wilaya_id: wilayaId, wilaya_name: wilayaName })
      });
      const data = await res.json();
      if (data.success) {
        this.user = data.user;
        this.hideAuthModal();
        await this.showApp();
        window.ui.toast('Account created! Welcome to Student Life Planner.', 'success');
      } else {
        this.setAuthError(data.error || 'Registration failed.');
      }
    } catch (e) {
      this.setAuthError('Network error during registration.');
    }
  }

  async logout() {
    const ok = await window.ui.confirm({
      title: 'Sign Out',
      message: 'Are you sure you want to sign out of your workspace?',
      confirmLabel: 'Sign Out'
    });
    if (!ok) return;
    await fetch('api/auth.php?action=logout', { method: 'POST' });
    this.user = null;
    window.location.reload();
  }

  // ==========================================
  // CORE DATA LOADING & USER SYNC
  // ==========================================

  async showApp() {
    // Sync preferences from user record
    if (this.user.theme) this.setTheme(this.user.theme, false);
    if (this.user.accent_color) this.setAccent(this.user.accent_color, false);
    if (this.user.ui_density) this.setDensity(this.user.ui_density, false);
    if (this.user.reduced_motion !== undefined) this.setReducedMotion(Boolean(Number(this.user.reduced_motion)), false);
    if (this.user.language && this.user.language !== window.i18n.currentLang) {
      window.i18n.setLanguage(this.user.language);
    }

    // Sync alarm preferences from user record
    if (window.soundPlayer) {
      window.soundPlayer.setAlarmPreferences({
        enabled: this.user.alarm_enabled !== undefined ? Boolean(Number(this.user.alarm_enabled)) : undefined,
        sound: this.user.alarm_sound || undefined,
        volume: this.user.alarm_volume !== undefined ? Number(this.user.alarm_volume) : undefined
      });
    }

    // Apply Pomodoro custom settings if idle
    if (!this.pomodoro.isRunning && this.pomodoro.phase === 'work') {
      const mins = Number(this.user.pomodoro_work || 25);
      this.pomodoro.timeLeft = mins * 60;
      this.pomodoro.totalTime = mins * 60;
    }

    this.syncUserBadge();

    if (window.prayerManager) {
      window.prayerManager.init(this.user.wilaya_id || 16).then(() => {
        if (['dashboard', 'prayer', 'my_day', 'timeline'].includes(this.currentView)) {
          this.renderCurrentView();
        }
      });
    }

    if (window.reminderManager) {
      window.reminderManager.init();
    }

    await this.refreshData();
    if (window.reminderManager) {
      await window.reminderManager.syncFromServer(this.user.id);
    }
    this.navigate(this.currentView);

    // First-time onboarding check
    if (!Number(this.user.onboarding_done) && localStorage.getItem('slp_onboarding_done') !== '1') {
      setTimeout(() => window.ui.showOnboardingModal(), 450);
    }
  }

  syncUserBadge() {
    if (!this.user) return;
    const nameEl = document.getElementById('user-display-name');
    if (nameEl) nameEl.textContent = this.user.name;
    const xpEl = document.getElementById('user-xp-badge');
    if (xpEl) xpEl.textContent = `Lvl ${this.user.level} • ${this.user.xp} XP`;
    const avatarEl = document.getElementById('user-avatar-initials');
    if (avatarEl) avatarEl.textContent = (this.user.name || 'S').charAt(0).toUpperCase();
  }

  async refreshData() {
    this.showSaveStatus('saving');
    try {
      const [tRes, eRes, mRes, wRes, hRes, nRes, pRes, aRes, sRes, lRes, lbRes, meRes] = await Promise.all([
        fetch('api/tasks.php?action=list&filter=all'),
        fetch('api/events.php?action=list'),
        fetch('api/medications.php?action=list'),
        fetch('api/gym.php?action=list'),
        fetch('api/habits.php?action=list'),
        fetch('api/notifications.php?action=list'),
        fetch('api/tasks.php?action=projects_list'),
        fetch('api/analytics.php?action=summary'),
        fetch('api/study.php?action=stats'),
        fetch('api/study.php?action=leaderboard'),
        fetch('api/life_balance.php?action=get'),
        fetch('api/auth.php?action=me')
      ]);

      const [tData, eData, mData, wData, hData, nData, pData, aData, sData, lData, lbData, meData] = await Promise.all([
        tRes.json(), eRes.json(), mRes.json(), wRes.json(), hRes.json(), nRes.json(),
        pRes.json(), aRes.json(), sRes.json(), lRes.json(), lbRes.json(), meRes.json()
      ]);

      if (tData.success) this.tasks = tData.tasks;
      if (eData.success) this.events = eData.events;
      if (mData.success) {
        this.medications = mData.medications;
        this.medHistory = mData.history || [];
      }
      if (wData.success) this.workouts = wData.workouts;
      if (hData.success) {
        this.habits = hData.habits;
        this.missions = hData.missions || [];
      }
      if (nData.success) {
        this.notifications = nData.notifications;
        this.unreadNotifs = nData.unread_count;
        this.updateNotificationBadge();
      }
      if (pData.success) this.projects = pData.projects;
      if (aData.success) this.analytics = aData;
      if (sData.success) this.studyStats = sData;
      if (lData.success) this.leaderboardData = lData;
      if (lbData.success) this.lifeBalance = lbData;
      if (meData.success && meData.user) {
        this.user = meData.user;
        this.syncUserBadge();
      }

      const cRes = await fetch('api/events.php?action=conflicts');
      const cData = await cRes.json();
      if (cData.success) this.conflicts = cData.conflicts;

      if (this.taskState.filter === 'trash') {
        const trRes = await fetch('api/tasks.php?action=list&filter=trash');
        const trData = await trRes.json();
        if (trData.success) this.trashTasks = trData.tasks;
      }

      this.updateSidebarCounters();
      this.showSaveStatus('saved');
      if (window.reminderManager) window.reminderManager.checkNow();
    } catch (e) {
      this.showSaveStatus('offline');
    }
  }

  updateSidebarCounters() {
    const today = this.toLocalDateStr(new Date());
    const activeTasks = this.tasks.filter(t => Number(t.is_completed) === 0);
    const todayCount = activeTasks.filter(t => t.due_date === today).length;
    const overdueCount = activeTasks.filter(t => t.due_date && t.due_date < today).length;

    const setBadge = (id, val) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = val;
      el.style.display = val > 0 ? 'inline-flex' : 'none';
    };
    setBadge('nav-count-tasks', activeTasks.length);
    setBadge('nav-count-today', todayCount + overdueCount);
  }

  showSaveStatus(state) {
    const el = document.getElementById('save-indicator');
    if (!el) return;
    el.className = `save-status ${state}`;
    if (state === 'saved') {
      el.innerHTML = `<span class="status-dot"></span><span>Synced</span>`;
    } else if (state === 'saving') {
      el.innerHTML = `<span class="status-dot pulse"></span><span>Syncing...</span>`;
    } else {
      el.innerHTML = `<span class="status-dot"></span><span>Offline</span>`;
    }
  }

  updateNotificationBadge() {
    const badge = document.getElementById('notif-badge');
    const smartCount = this.getSmartAlerts().length;
    const total = this.unreadNotifs + (smartCount > 0 ? 0 : 0);
    if (badge) {
      if (this.unreadNotifs > 0) {
        badge.style.display = 'inline-flex';
        badge.textContent = this.unreadNotifs;
      } else if (smartCount > 0) {
        badge.style.display = 'inline-flex';
        badge.textContent = smartCount;
      } else {
        badge.style.display = 'none';
      }
    }
  }

  getSmartAlerts() {
    const today = this.toLocalDateStr(new Date());
    const alerts = [];
    const overdue = this.tasks.filter(t => !Number(t.is_completed) && t.due_date && t.due_date < today);
    if (overdue.length > 0) {
      alerts.push({
        type: 'warning',
        title: `${overdue.length} Overdue Task${overdue.length > 1 ? 's' : ''}`,
        message: `"${overdue[0].title}"${overdue.length > 1 ? ` and ${overdue.length - 1} more need attention.` : ' is past its due date.'}`,
        actionView: 'tasks'
      });
    }
    const dueToday = this.tasks.filter(t => !Number(t.is_completed) && t.due_date === today);
    if (dueToday.length > 0) {
      alerts.push({
        type: 'info',
        title: `${dueToday.length} Due Today`,
        message: `Top priority: ${dueToday[0].title}`,
        actionView: 'today'
      });
    }
    const dueMeds = this.medications.filter(m => m.today_log && (m.today_log.status === 'due_now' || m.today_log.status === 'missed'));
    dueMeds.forEach(m => {
      alerts.push({
        type: 'critical',
        title: `Medication: ${m.name}`,
        message: `${m.dosage} at ${m.scheduled_time.substring(0, 5)} (${m.today_log.status.replace('_', ' ')})`,
        actionView: 'medications'
      });
    });
    return alerts;
  }

  // ==========================================
  // NAVIGATION & VIEW ROUTER
  // ==========================================

  navigate(viewName, extra = {}) {
    // Sync task preset filters for dedicated sidebar entries
    if (viewName === 'today') {
      this.taskState.filter = 'today';
    } else if (viewName === 'upcoming') {
      this.taskState.filter = 'upcoming';
    } else if (viewName === 'completed') {
      this.taskState.filter = 'completed';
    } else if (viewName === 'tasks' && ['today', 'upcoming', 'completed'].includes(this.taskState.filter) && !extra.preserveFilter) {
      this.taskState.filter = 'all';
    }

    if (extra.category !== undefined) {
      this.taskState.category = extra.category;
    }

    this.currentView = viewName;

    document.querySelectorAll('.nav-item').forEach(el => {
      const active = el.getAttribute('data-view') === viewName;
      el.classList.toggle('active', active);
      if (active) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    });

    document.querySelectorAll('.mobile-nav-btn').forEach(el => {
      el.classList.toggle('active', el.getAttribute('data-view') === viewName);
    });

    // Close mobile sidebar after navigating on mobile
    if (window.innerWidth <= 768) {
      document.querySelector('.sidebar')?.classList.remove('mobile-open');
      document.body.classList.remove('nav-open');
    }

    this.renderCurrentView();

    // HCI: announce the new view (title + focus) and start at the top
    const active = document.querySelector('.nav-item.active .nav-label');
    if (active) document.title = active.textContent.trim() + ' — ' + window.i18n.tr('Student Life Planner');
    const area = document.getElementById('content-area') || document.querySelector('.content-area');
    area?.scrollTo?.({ top: 0 });
    const h = document.querySelector('#main-content-view h1');
    if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  }

  renderCurrentView() {
    const container = document.getElementById('main-content-view');
    if (!container || !this.user) return;   // nothing to render before sign-in (fixes start-up crash)

    switch (this.currentView) {
      case 'dashboard':
        container.innerHTML = this.renderDashboardHTML();
        window.ui.bindHero3DParallax();
        break;
      case 'tasks':
      case 'today':
      case 'upcoming':
      case 'completed':
        container.innerHTML = this.renderTasksHTML(this.currentView);
        this.bindTaskDragEvents();
        break;
      case 'calendar':
        container.innerHTML = this.renderCalendarHTML();
        break;
      case 'projects':
        container.innerHTML = this.renderProjectsHTML();
        break;
      case 'statistics':
        container.innerHTML = this.renderStatisticsHTML();
        break;
      case 'my_day':
      case 'timeline':
        container.innerHTML = this.renderMyDayHTML();
        break;
      case 'medications':
        container.innerHTML = this.renderMedicationsHTML();
        break;
      case 'prayer':
        container.innerHTML = this.renderPrayerHTML();
        break;
      case 'gym':
        container.innerHTML = this.renderGymHTML();
        break;
      case 'study':
        container.innerHTML = this.renderStudyHTML();
        break;
      case 'rooms':
        container.innerHTML = this.renderRoomsHTML();
        break;
      case 'competition':
        container.innerHTML = this.renderCompetitionHTML();
        break;
      case 'habits':
        container.innerHTML = this.renderHabitsHTML();
        break;
      case 'life_balance':
        container.innerHTML = this.renderLifeBalanceHTML();
        break;
      case 'reports':
        container.innerHTML = this.renderReportsHTML();
        break;
      case 'settings':
        container.innerHTML = this.renderSettingsHTML();
        break;
      default:
        container.innerHTML = this.renderDashboardHTML();
        window.ui.bindHero3DParallax();
    }

    container.classList.remove('view-enter');
    void container.offsetWidth;
    container.classList.add('view-enter');
    window.i18n.translateDOM();
  }

  // ==========================================
  // DASHBOARD VIEW
  // ==========================================

  renderDashboardHTML() {
    const today = this.toLocalDateStr(new Date());
    const dateFormatted = new Date().toLocaleDateString(window.i18n.currentLang === 'ar' ? 'ar-DZ' : (window.i18n.currentLang === 'fr' ? 'fr-FR' : 'en-US'), {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });

    const a = this.analytics || {
      tasks: { total: this.tasks.length, completed: 0, completed_today: 0, pending: 0, overdue: 0, completion_pct: 0, priority_distribution: {} },
      focus: { today_minutes: 0, week_minutes: 0, today_sessions: 0 },
      weekly_series: [],
      gamification: { xp: this.user?.xp || 0, level: this.user?.level || 1, xp_in_level: 0, study_streak: this.user?.study_streak || 0, badges: [] }
    };

    const priorityTasks = this.tasks
      .filter(t => !Number(t.is_completed) && (t.priority === 'critical' || t.priority === 'high'))
      .slice(0, 5);

    const upcomingDeadlines = [
      ...this.tasks.filter(t => !Number(t.is_completed) && t.due_date).map(t => ({
        kind: 'task', id: t.id, title: t.title, date: t.due_date, time: t.due_time, badge: t.priority, category: t.category
      })),
      ...this.events.filter(e => e.event_date >= today).map(e => ({
        kind: 'event', id: e.id, title: e.title, date: e.event_date, time: e.start_time, badge: e.event_type, category: e.location || 'Campus'
      }))
    ].sort((x, y) => (x.date + (x.time || '')).localeCompare(y.date + (y.time || ''))).slice(0, 5);

    const dueMed = this.medications.find(m => m.today_log && (m.today_log.status === 'due_now' || m.today_log.status === 'missed'));
    const nextPrayer = window.prayerManager ? window.prayerManager.nextPrayer : null;
    const greetingHour = new Date().getHours();
    const greetingPrefix = window.i18n.t(greetingHour < 12 ? 'greetMorning' : (greetingHour < 18 ? 'greetAfternoon' : 'greetEvening'));
    const tt = (k, p) => window.i18n.t(k, p);
    const xpToNext = a.gamification.xp_to_next ?? (100 - (a.gamification.xp % 100));
    const series = a.weekly_series || [];

    return `
      <!-- Welcome Hero with Purposeful 3D Prism -->
      <section class="hero-card">
        <div class="hero-left">
          <div class="hero-date-pill">
            <span class="dot-live"></span>
            <span>${this.esc(dateFormatted)}</span>
          </div>
          <h1 class="hero-title" id="page-heading">${greetingPrefix}, <span class="hero-name">${this.esc(this.user.name)}</span></h1>
          <p class="hero-subtitle">
            ${a.tasks.pending === 0 ? tt('heroPending0') : tt(a.tasks.pending === 1 ? 'heroPending1' : 'heroPendingN', { n: '<strong>' + a.tasks.pending + '</strong>' })}${a.tasks.overdue > 0 ? tt('heroOverdue', { n: '<span class="text-danger">' + a.tasks.overdue + '</span>' }) : ''}${a.tasks.pending === 0 ? '' : '.'}
            ${tt('heroXp', { n: '<strong>' + xpToNext + '</strong>', l: a.gamification.level + 1 })}
          </p>
          <div class="hero-actions">
            <button type="button" class="btn btn-primary" onclick="window.app.openTaskModal()">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              <span>Quick Add Task</span>
            </button>
            <button type="button" class="btn btn-secondary" onclick="window.app.navigate('study')">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
              <span>Start Focus Mode</span>
            </button>
            <button type="button" class="btn btn-ghost" onclick="window.app.navigate('calendar')">Calendar</button>
          </div>
        </div>
        <div class="hero-right">
          ${window.ui.renderHero3DWidget({
            completionPct: a.tasks.completion_pct,
            focusMins: a.focus.today_minutes,
            streak: a.gamification.study_streak,
            level: a.gamification.level,
            xpInLevel: a.gamification.xp_in_level || 0,
            completed: a.tasks.completed,
            total: a.tasks.total
          })}
        </div>
      </section>

      ${dueMed ? `
        <div class="med-alert-banner" role="alert">
          <div style="display:flex;align-items:center;gap:12px;">
            <div class="med-alert-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2v20M2 12h20"></path></svg>
            </div>
            <div class="med-alert-text">
              <div class="med-alert-title">Medication Alert: ${this.esc(dueMed.name)} (${this.esc(dueMed.dosage)})</div>
              <div class="med-alert-sub">Status: <strong>${dueMed.today_log.status.replace('_', ' ').toUpperCase()}</strong> &bull; Scheduled ${dueMed.scheduled_time.substring(0, 5)}</div>
            </div>
          </div>
          <div style="display:flex;gap:8px;">
            <button type="button" class="btn btn-primary btn-sm" onclick="window.app.recordMedDose(${dueMed.today_log.id}, 'taken')">Mark Taken</button>
            <button type="button" class="btn btn-secondary btn-sm" onclick="window.app.navigate('medications')">Details</button>
          </div>
        </div>
      ` : ''}

      ${this.conflicts.length > 0 ? `
        <div class="conflict-banner" role="alert">
          <div>
            <strong>&#9888; ${window.i18n.t('conflictDetected')}:</strong>
            <span>${this.esc(this.conflicts[0].suggestion)}</span>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" onclick="window.app.navigate('timeline')">Review Timeline</button>
        </div>
      ` : ''}

      <!-- KPI Metrics Grid -->
      <div class="grid-4 kpi-grid">
        <div class="kpi-card" onclick="window.app.navigate('completed')" role="button" tabindex="0">
          <div class="kpi-label">Completed Today</div>
          ${window.viz.sparkline(series.map(d => d.tasks_completed))}
          <div class="kpi-value" data-count="${a.tasks.completed_today}">${a.tasks.completed_today}</div>
          <div class="kpi-foot text-forest">${tt("kpiTotalDone", { a: a.tasks.completed, b: a.tasks.total })}</div>
        </div>
        <div class="kpi-card" onclick="window.app.navigate('tasks')" role="button" tabindex="0">
          <div class="kpi-label">Pending Tasks</div>
          <div class="kpi-value" data-count="${a.tasks.pending}">${a.tasks.pending}</div>
          <div class="kpi-foot">${tt("kpiDueToday", { n: a.tasks.today_pending || 0 })}</div>
        </div>
        <div class="kpi-card ${a.tasks.overdue > 0 ? 'kpi-danger' : ''}" onclick="window.app.taskState.filter='overdue'; window.app.navigate('tasks', {preserveFilter:true})" role="button" tabindex="0">
          <div class="kpi-label">Overdue Tasks</div>
          <div class="kpi-value" data-count="${a.tasks.overdue}">${a.tasks.overdue}</div>
          <div class="kpi-foot">${a.tasks.overdue > 0 ? 'Needs immediate action' : 'All caught up!'}</div>
        </div>
        <div class="kpi-card" onclick="window.app.navigate('statistics')" role="button" tabindex="0">
          <div class="kpi-label">Weekly Productivity</div>
          ${window.viz.sparkline(series.map(d => d.focus_minutes))}
          <div class="kpi-value" data-count="${a.focus.week_minutes}" data-suffix="m">${a.focus.week_minutes}m</div>
          <div class="kpi-foot">${tt("kpiStreakLvl", { s: a.gamification.study_streak, l: a.gamification.level })}</div>
        </div>
      </div>

      <div class="grid-dash">
        <div>
          <!-- Interactive Weekly Productivity Chart + Completion Ring -->
          <div class="card">
            <div class="card-header">
              <div class="card-title">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>
                <span>Weekly Productivity & Completion</span>
              </div>
              <button type="button" class="btn btn-ghost btn-sm" onclick="window.app.navigate('statistics')">Full Analytics &rarr;</button>
            </div>
            <div class="dash-chart-row">
              <div class="dash-ring-box">
                ${window.ui.renderProgressRingSVG(a.tasks.completion_pct, 108, 9, 'var(--accent)', 'Done')}
                <div class="xp-mini-bar">
                  <div class="xp-mini-head"><span>Lvl ${a.gamification.level}</span><span>${a.gamification.xp_in_level}/100 XP</span></div>
                  <div class="progress-track"><div class="progress-fill" style="width:${a.gamification.xp_in_level}%"></div></div>
                </div>
              </div>
              <div class="dash-chart-box">
                ${window.ui.renderWeeklyChartSVG(a.weekly_series)}
              </div>
            </div>
          </div>

          <!-- Priority Tasks Section -->
          <div class="card">
            <div class="card-header">
              <div class="card-title">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
                <span>Priority Focus Tasks</span>
              </div>
              <button type="button" class="btn btn-ghost btn-sm" onclick="window.app.navigate('tasks')">${tt("viewAll", { n: this.tasks.length })}</button>
            </div>
            <div>
              ${priorityTasks.length === 0 ? `
                <div class="empty-state-sm">
                  <p>No urgent or high-priority tasks pending.</p>
                  <button type="button" class="btn btn-secondary btn-sm" onclick="window.app.openTaskModal()">Create Priority Task</button>
                </div>
              ` : priorityTasks.map(t => this.renderTaskRowHTML(t, { compact: true })).join('')}
            </div>
          </div>
        </div>

        <div>
          <!-- Quick Pomodoro Widget -->
          <div class="card widget-pomodoro">
            <div class="card-header" style="margin-bottom:10px;">
              <div class="card-title">Pomodoro Focus</div>
              <span class="badge badge-cobalt">${this.pomodoro.phase.replace('_', ' ')}</span>
            </div>
            <div class="widget-timer-val" id="dash-pomodoro-clock">${this.formatMinutes(this.pomodoro.timeLeft)}</div>
            <div style="font-size:12px;color:var(--pencil);margin-bottom:12px;">${this.esc(this.pomodoro.subject)}</div>
            <div style="display:flex;gap:8px;justify-content:center;">
              <button type="button" class="btn btn-primary btn-sm" onclick="window.app.togglePomodoro()">
                ${this.pomodoro.isRunning ? 'Pause' : 'Start Focus'}
              </button>
              <button type="button" class="btn btn-secondary btn-sm" onclick="window.app.navigate('study')">Focus Mode</button>
            </div>
          </div>

          <!-- Upcoming Deadlines -->
          <div class="card">
            <div class="card-header">
              <div class="card-title">Upcoming Deadlines</div>
              <button type="button" class="btn btn-ghost btn-sm" onclick="window.app.navigate('calendar')">Calendar</button>
            </div>
            ${upcomingDeadlines.length === 0 ? '<div class="empty-inline">No upcoming deadlines scheduled.</div>' : upcomingDeadlines.map(item => `
              <div class="deadline-row">
                <div class="deadline-dot ${item.kind === 'event' ? 'dot-cobalt' : 'dot-accent'}"></div>
                <div style="flex:1;min-width:0;">
                  <div class="deadline-title">${this.esc(item.title)}</div>
                  <div class="deadline-meta">${this.esc(item.date)} ${item.time ? '• ' + this.esc(item.time.substring(0, 5)) : ''} &bull; ${this.esc(item.category)}</div>
                </div>
                <span class="badge badge-${item.badge === 'critical' || item.badge === 'exam' ? 'critical' : (item.badge === 'high' ? 'high' : 'cobalt')}">${this.esc(item.badge === 'critical' ? 'urgent' : item.badge)}</span>
              </div>
            `).join('')}
          </div>

          <!-- Next Prayer & Habits Quick Pulse -->
          <div class="card">
            <div class="card-header">
              <div class="card-title">Spiritual & Daily Pulse</div>
              <button type="button" class="btn btn-ghost btn-sm" onclick="window.app.navigate('prayer')">Prayer</button>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
              <div>
                <div style="font-size:11px;color:var(--pencil);text-transform:uppercase;font-weight:600;">${this.esc(tt("nextPrayer", { city: this.user.wilaya_name || "" }))}</div>
                <div style="font-size:18px;font-weight:700;color:var(--amber);">${nextPrayer ? `${this.esc(nextPrayer.name)} • ${this.esc(nextPrayer.time)}` : '--:--'}</div>
              </div>
              <div id="prayer-countdown" class="mono-pill">--:--:--</div>
            </div>
            <div style="font-size:12px;color:var(--pencil);padding-top:8px;border-top:1px solid var(--stone-light);display:flex;justify-content:space-between;">
              <span>Daily Habits</span>
              <strong>${tt("habitsDone", { a: this.habits.filter(h => Number(h.completed_today) > 0).length, b: this.habits.length })}</strong>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ==========================================
  // TASK MANAGEMENT VIEW (FULL HCI FEATURE SET)
  // ==========================================

  getFilteredSortedTasks() {
    const today = this.toLocalDateStr(new Date());
    let list = this.taskState.filter === 'trash' ? [...this.trashTasks] : [...this.tasks];

    // Filter
    switch (this.taskState.filter) {
      case 'trash':
        break;
      case 'today':
        list = list.filter(t => t.due_date === today || (!Number(t.is_completed) && t.due_date && t.due_date < today));
        break;
      case 'upcoming':
        list = list.filter(t => !Number(t.is_completed) && (!t.due_date || t.due_date > today));
        break;
      case 'overdue':
        list = list.filter(t => !Number(t.is_completed) && t.due_date && t.due_date < today);
        break;
      case 'completed':
        list = list.filter(t => Number(t.is_completed) === 1);
        break;
      case 'pending':
        list = list.filter(t => Number(t.is_completed) === 0);
        break;
      case 'all':
      default:
        break;
    }

    if (this.taskState.priority) {
      list = list.filter(t => t.priority === this.taskState.priority);
    }
    if (this.taskState.category) {
      list = list.filter(t => t.category === this.taskState.category);
    }
    if (this.taskState.search) {
      const q = this.taskState.search.toLowerCase();
      list = list.filter(t =>
        (t.title || '').toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q) ||
        (t.tags || '').toLowerCase().includes(q) ||
        (t.category || '').toLowerCase().includes(q)
      );
    }

    const prioWeight = { critical: 1, high: 2, medium: 3, low: 4 };
    const dueKey = (t) => `${t.due_date || '9999-12-31'} ${t.due_time || '23:59:59'}`;
    list.sort((a, b) => {
      if (this.taskState.sort === 'manual') {
        return (Number(a.sort_order) - Number(b.sort_order)) || (Number(b.id) - Number(a.id));
      }
      if (Number(a.is_completed) !== Number(b.is_completed)) {
        return Number(a.is_completed) - Number(b.is_completed);
      }
      if (this.taskState.sort === 'due_date') {
        return dueKey(a).localeCompare(dueKey(b));
      }
      if (this.taskState.sort === 'priority') {
        return (prioWeight[a.priority] || 5) - (prioWeight[b.priority] || 5);
      }
      if (this.taskState.sort === 'title') {
        return (a.title || '').localeCompare(b.title || '');
      }
      if (this.taskState.sort === 'created') {
        return Number(b.id) - Number(a.id);
      }
      // smart
      const pDiff = (prioWeight[a.priority] || 5) - (prioWeight[b.priority] || 5);
      if (pDiff !== 0) return pDiff;
      return dueKey(a).localeCompare(dueKey(b));
    });

    return list;
  }

  renderTasksHTML(viewMode = 'tasks') {
    const filtered = this.getFilteredSortedTasks();
    const categories = Array.from(new Set([...this.projects.map(p => p.name), ...this.tasks.map(t => t.category)])).filter(Boolean);
    const titles = {
      tasks: ['Workspace', 'My Tasks', 'Organize, prioritize, reorder, and execute your academic and personal commitments.'],
      today: ['Daily Focus', 'Today & Overdue', 'Tasks scheduled for today plus overdue items that need attention.'],
      upcoming: ['Planning Horizon', 'Upcoming Tasks', 'Everything queued for tomorrow and beyond.'],
      completed: ['Accomplishments', 'Completed Tasks', 'Review finished work and track your momentum.']
    };
    const [eyebrow, title, desc] = titles[viewMode] || titles.tasks;
    const selectedCount = this.taskState.selectedIds.size;

    return `
      <div class="page-header">
        <div>
          <div class="page-eyebrow">${eyebrow}</div>
          <h1 class="page-title">${title}</h1>
          <p class="page-desc">${desc}</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${this.undoStack.length > 0 ? `
            <button type="button" class="btn btn-secondary" onclick="window.app.undoLastAction()" title="Undo (Ctrl+Z)">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7v6h6"></path><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"></path></svg>
              <span>Undo</span>
            </button>
          ` : ''}
          <button type="button" class="btn btn-primary" onclick="window.app.openTaskModal()">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
            <span>New Task</span>
          </button>
        </div>
      </div>

      <!-- Filter, Search & Sort Toolbar -->
      <div class="card toolbar-card">
        <div class="filter-pills" role="tablist" aria-label="Task status filters">
          ${[
            ['all', 'All'],
            ['pending', 'Pending'],
            ['today', 'Today'],
            ['upcoming', 'Upcoming'],
            ['overdue', 'Overdue'],
            ['completed', 'Completed'],
            ['trash', 'Trash']
          ].map(([key, label]) => `
            <button type="button" role="tab" aria-selected="${this.taskState.filter === key}"
              class="pill-btn ${this.taskState.filter === key ? 'active' : ''}"
              onclick="window.app.setTaskFilter('${key}')">${label}</button>
          `).join('')}
        </div>

        <div class="toolbar-controls">
          <div class="inline-search">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
            <input type="text" id="tasks-local-search" placeholder="Filter tasks or tags..." value="${this.esc(this.taskState.search)}" oninput="window.app.setTaskSearch(this.value)">
          </div>

          <select class="form-select compact-select" aria-label="Filter by priority" onchange="window.app.setTaskPriority(this.value)">
            <option value="">All Priorities</option>
            <option value="critical" ${this.taskState.priority === 'critical' ? 'selected' : ''}>Urgent</option>
            <option value="high" ${this.taskState.priority === 'high' ? 'selected' : ''}>High</option>
            <option value="medium" ${this.taskState.priority === 'medium' ? 'selected' : ''}>Medium</option>
            <option value="low" ${this.taskState.priority === 'low' ? 'selected' : ''}>Low</option>
          </select>

          <select class="form-select compact-select" aria-label="Filter by project" onchange="window.app.setTaskCategory(this.value)">
            <option value="">All Projects</option>
            ${categories.map(c => `<option value="${this.esc(c)}" ${this.taskState.category === c ? 'selected' : ''}>${this.esc(c)}</option>`).join('')}
          </select>

          <select class="form-select compact-select" aria-label="Sort tasks" onchange="window.app.setTaskSort(this.value)">
            <option value="smart" ${this.taskState.sort === 'smart' ? 'selected' : ''}>Sort: Smart</option>
            <option value="manual" ${this.taskState.sort === 'manual' ? 'selected' : ''}>Sort: Manual (Drag)</option>
            <option value="due_date" ${this.taskState.sort === 'due_date' ? 'selected' : ''}>Sort: Due Date</option>
            <option value="priority" ${this.taskState.sort === 'priority' ? 'selected' : ''}>Sort: Priority</option>
            <option value="title" ${this.taskState.sort === 'title' ? 'selected' : ''}>Sort: Title A–Z</option>
            <option value="created" ${this.taskState.sort === 'created' ? 'selected' : ''}>Sort: Newest</option>
          </select>
        </div>
      </div>

      <!-- Bulk Action Bar -->
      ${selectedCount > 0 ? `
        <div class="bulk-bar" role="region" aria-label="Bulk task actions">
          <span><strong>${selectedCount}</strong> task${selectedCount > 1 ? 's' : ''} selected</span>
          <div class="bulk-actions">
            <button type="button" class="btn btn-secondary btn-sm" onclick="window.app.runBulkAction('complete')">Mark Complete</button>
            <button type="button" class="btn btn-secondary btn-sm" onclick="window.app.runBulkAction('priority', 'critical')">Set Urgent</button>
            <button type="button" class="btn btn-danger btn-sm" onclick="window.app.runBulkAction('delete')">Delete Selected</button>
            <button type="button" class="btn btn-ghost btn-sm" onclick="window.app.clearTaskSelection()">Clear</button>
          </div>
        </div>
      ` : ''}

      <div class="card">
        <div class="card-header">
          <div class="card-title">
            <span>Tasks (${filtered.length})</span>
            <span class="hint-chip" title="Drag rows by the grip handle to reorder manually">Drag &bull; Drop to reorder</span>
          </div>
          ${filtered.length > 0 ? `
            <label class="select-all-label">
              <input type="checkbox" ${filtered.length > 0 && filtered.every(t => this.taskState.selectedIds.has(Number(t.id))) ? 'checked' : ''} onchange="window.app.toggleSelectAllTasks(this.checked)">
              <span>Select all</span>
            </label>
          ` : ''}
        </div>
        <div id="tasks-list-container">
          ${filtered.length === 0 ? `
            <div class="empty-state">
              <div class="empty-icon">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M9 11l3 3L22 4"></path><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path></svg>
              </div>
              <h3>No tasks match this view</h3>
              <p>Try clearing filters or add a new task to stay on top of your goals.</p>
              <div style="display:flex;gap:8px;justify-content:center;">
                <button type="button" class="btn btn-primary btn-sm" onclick="window.app.openTaskModal()">Create Task</button>
                ${(this.taskState.search || this.taskState.priority || this.taskState.category || this.taskState.filter !== 'all') ? `
                  <button type="button" class="btn btn-secondary btn-sm" onclick="window.app.resetTaskFilters()">Reset Filters</button>
                ` : ''}
              </div>
            </div>
          ` : filtered.map(t => this.renderTaskRowHTML(t, { selectable: true, draggable: true })).join('')}
        </div>
      </div>
    `;
  }

  renderTaskRowHTML(t, opts = {}) {
    const isDone = Number(t.is_completed) === 1;
    const today = this.toLocalDateStr(new Date());
    const isOverdue = !isDone && t.due_date && t.due_date < today;
    const selected = this.taskState.selectedIds.has(Number(t.id));
    const prioLabel = t.priority === 'critical' ? 'Urgent' : (t.priority ? t.priority.charAt(0).toUpperCase() + t.priority.slice(1) : 'Medium');
    const tags = (t.tags || '').split(',').map(x => x.trim()).filter(Boolean);

    return `
      <div class="task-item ${isDone ? 'is-completed' : ''} ${isOverdue ? 'is-overdue' : ''}"
           data-task-id="${t.id}"
           ${opts.draggable ? 'draggable="true"' : ''}>
        ${opts.draggable ? `
          <span class="drag-handle" title="Drag to reorder" aria-hidden="true">⋮⋮</span>
        ` : ''}
        ${opts.selectable ? `
          <input type="checkbox" class="task-bulk-check" aria-label="Select task ${this.esc(t.title)}"
            ${selected ? 'checked' : ''} onchange="window.app.toggleSelectTask(${t.id}, this.checked)">
        ` : ''}
        <button type="button" class="task-checkbox ${isDone ? 'checked' : ''}"
                aria-label="${isDone ? 'Mark as pending' : 'Mark as completed'}: ${this.esc(t.title)}"
                onclick="window.app.toggleTask(${t.id}, this)">
          ${isDone ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg>' : ''}
        </button>

        <div class="task-body">
          <div class="task-top-line">
            <span class="task-title ${isDone ? 'completed' : ''}" onclick="window.app.openTaskModal(${t.id})">${this.esc(t.title)}</span>
            ${isOverdue ? '<span class="badge badge-critical">Overdue</span>' : ''}
          </div>
          ${t.description && !opts.compact ? `<div class="task-desc">${this.esc(t.description)}</div>` : ''}
          <div class="task-meta">
            <span class="badge badge-${this.esc(t.priority)}">${prioLabel}</span>
            <span class="meta-chip">${this.esc(t.category)}</span>
            ${t.due_date ? `<span class="meta-chip ${isOverdue ? 'text-danger' : ''}">Due ${this.esc(t.due_date)}${t.due_time ? ' ' + this.esc(t.due_time.substring(0, 5)) : ''}</span>` : ''}
            ${t.duration_minutes ? `<span class="meta-chip">${t.duration_minutes}m</span>` : ''}
            ${t.reminder_minutes !== null && t.reminder_minutes !== undefined && t.reminder_minutes !== '' ? `<span class="meta-chip">&#128276; ${Number(t.reminder_minutes) === 0 ? 'At due time' : `${t.reminder_minutes}m prior`}</span>` : ''}
            ${Number(t.is_recurring) === 1 && t.recurrence_rule ? `<span class="meta-chip">&#8635; ${this.esc(t.recurrence_rule)}</span>` : ''}
            ${t.subtasks_total > 0 ? `<span class="meta-chip">${t.subtasks_completed}/${t.subtasks_total} subtasks</span>` : ''}
            ${tags.map(tag => `<span class="tag-chip">#${this.esc(tag)}</span>`).join('')}
          </div>

          ${t.subtasks && t.subtasks.length > 0 && !opts.compact ? `
            <div class="subtasks-list">
              ${t.subtasks.map(s => `
                <label class="subtask-row">
                  <input type="checkbox" ${Number(s.is_completed) === 1 ? 'checked' : ''} onchange="window.app.toggleSubtask(${s.id})">
                  <span class="${Number(s.is_completed) === 1 ? 'done' : ''}">${this.esc(s.title)}</span>
                </label>
              `).join('')}
            </div>
          ` : ''}
        </div>

        <div class="task-actions">
          ${this.taskState.filter === 'trash' ? `
            <button type="button" class="btn btn-secondary btn-sm" onclick="window.app.restoreTask(${t.id})">Restore</button>
            <button type="button" class="btn btn-danger btn-sm" onclick="window.app.permanentDeleteTask(${t.id})">Delete</button>
          ` : `
          <button type="button" class="btn btn-ghost btn-icon btn-sm" onclick="window.app.startFocusForTask(${t.id})" title="Focus on this task" aria-label="Start Pomodoro for task">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polygon points="10 8 16 12 10 16 10 8"></polygon></svg>
          </button>
          <button type="button" class="btn btn-ghost btn-icon btn-sm" onclick="window.app.openTaskModal(${t.id})" title="Edit task" aria-label="Edit task">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
          </button>
          <button type="button" class="btn btn-ghost btn-icon btn-sm" onclick="window.app.duplicateTask(${t.id})" title="Duplicate task" aria-label="Duplicate task">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
          </button>
          <button type="button" class="btn btn-ghost btn-icon btn-sm text-danger" onclick="window.app.deleteTask(${t.id})" title="Delete task" aria-label="Delete task">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
          </button>
          `}
        </div>
      </div>
    `;
  }

  bindTaskDragEvents() {
    const container = document.getElementById('tasks-list-container');
    if (!container) return;

    container.querySelectorAll('.task-item[draggable="true"]').forEach(item => {
      item.addEventListener('dragstart', (e) => {
        this.taskState.draggedId = item.getAttribute('data-task-id');
        item.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
      });
      item.addEventListener('dragend', () => {
        item.classList.remove('dragging');
        container.querySelectorAll('.task-item').forEach(el => el.classList.remove('drag-over'));
      });
      item.addEventListener('dragover', (e) => {
        e.preventDefault();
        item.classList.add('drag-over');
      });
      item.addEventListener('dragleave', () => {
        item.classList.remove('drag-over');
      });
      item.addEventListener('drop', async (e) => {
        e.preventDefault();
        item.classList.remove('drag-over');
        const targetId = item.getAttribute('data-task-id');
        const draggedId = this.taskState.draggedId;
        if (!draggedId || draggedId === targetId) return;

        const rows = Array.from(container.querySelectorAll('.task-item'));
        const ids = rows.map(r => Number(r.getAttribute('data-task-id')));
        const fromIdx = ids.indexOf(Number(draggedId));
        const toIdx = ids.indexOf(Number(targetId));
        if (fromIdx < 0 || toIdx < 0) return;

        ids.splice(toIdx, 0, ids.splice(fromIdx, 1)[0]);
        this.taskState.sort = 'manual';

        try {
          await fetch('api/tasks.php?action=reorder', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ordered_ids: ids })
          });
          await this.refreshData();
          this.renderCurrentView();
          window.ui.toast('Task order saved', 'info');
        } catch (err) {}
      });
    });
  }

  // Task filter/sort setters
  async setTaskFilter(f) {
    this.taskState.filter = f;
    if (f === 'trash') {
      try {
        const res = await fetch('api/tasks.php?action=list&filter=trash');
        const data = await res.json();
        if (data.success) this.trashTasks = data.tasks;
      } catch (e) {}
    }
    this.renderCurrentView();
  }
  setTaskPriority(p) { this.taskState.priority = p; this.renderCurrentView(); }
  setTaskCategory(c) { this.taskState.category = c; this.renderCurrentView(); }
  setTaskSort(s) { this.taskState.sort = s; this.renderCurrentView(); }
  setTaskSearch(q) {
    this.taskState.search = q;
    const gInp = document.getElementById('global-search-input');
    if (gInp && gInp.value !== q) gInp.value = q;
    const activeId = document.activeElement?.id;
    const pos = document.activeElement?.selectionStart;
    this.renderCurrentView();
    if (activeId === 'tasks-local-search') {
      const inp = document.getElementById('tasks-local-search');
      if (inp) { inp.focus(); if (pos !== undefined) inp.setSelectionRange(pos, pos); }
    }
  }
  resetTaskFilters() {
    this.taskState.filter = 'all';
    this.taskState.priority = '';
    this.taskState.category = '';
    this.taskState.search = '';
    const gInp = document.getElementById('global-search-input');
    if (gInp) gInp.value = '';
    this.renderCurrentView();
  }

  async restoreTask(id) {
    await fetch('api/tasks.php?action=restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    });
    window.ui.toast('Task restored', 'success');
    await this.refreshData();
    this.renderCurrentView();
  }

  async permanentDeleteTask(id) {
    const ok = await window.ui.confirm({
      title: 'Permanently Delete Task',
      message: 'This action cannot be undone. Permanently delete this task?',
      confirmLabel: 'Delete Permanently',
      danger: true
    });
    if (!ok) return;
    await fetch('api/tasks.php?action=delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, permanent: 1 })
    });
    window.ui.toast('Task permanently deleted', 'info');
    await this.refreshData();
    this.renderCurrentView();
  }

  toggleSelectTask(id, checked) {
    if (checked) this.taskState.selectedIds.add(Number(id));
    else this.taskState.selectedIds.delete(Number(id));
    this.renderCurrentView();
  }
  toggleSelectAllTasks(checked) {
    const visible = this.getFilteredSortedTasks();
    if (checked) visible.forEach(t => this.taskState.selectedIds.add(Number(t.id)));
    else this.taskState.selectedIds.clear();
    this.renderCurrentView();
  }
  clearTaskSelection() {
    this.taskState.selectedIds.clear();
    this.renderCurrentView();
  }

  async runBulkAction(bulkAction, value = '') {
    const ids = Array.from(this.taskState.selectedIds);
    if (!ids.length) return;

    if (bulkAction === 'delete') {
      const ok = await window.ui.confirm({
        title: `Delete ${ids.length} Tasks`,
        message: 'Selected tasks will be moved to trash. You can undo right after.',
        confirmLabel: 'Delete Selected',
        danger: true
      });
      if (!ok) return;
    }

    const res = await fetch('api/tasks.php?action=bulk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids, bulk_action: bulkAction, value })
    });
    const data = await res.json();
    if (data.success) {
      if (bulkAction === 'delete') {
        this.pushUndo({ type: 'bulk_restore', ids });
        window.ui.toast(`Deleted ${ids.length} tasks`, 'info', {
          actionLabel: 'Undo',
          onAction: () => this.undoLastAction()
        });
      } else {
        window.ui.toast(`Updated ${ids.length} tasks`, 'success');
      }
      this.taskState.selectedIds.clear();
      await this.refreshData();
      this.renderCurrentView();
    }
  }

  // ==========================================
  // TASK CREATE / EDIT MODAL + SUBTASK BUILDER
  // ==========================================

  openTaskModal(taskId = null, prefillDate = null) {
    this.editingTaskId = taskId;
    const modal = document.getElementById('task-editor-modal');
    if (!modal) return;

    const task = taskId ? this.tasks.find(t => Number(t.id) === Number(taskId)) : null;
    document.getElementById('task-modal-title').textContent = task ? 'Edit Task' : 'Create New Task';
    document.getElementById('task-modal-save-btn').textContent = task ? 'Save Changes' : 'Create Task';

    document.getElementById('te-title').value = task ? task.title : '';
    document.getElementById('te-desc').value = task ? (task.description || '') : '';
    document.getElementById('te-date').value = task ? (task.due_date || '') : (prefillDate || this.toLocalDateStr(new Date()));
    document.getElementById('te-time').value = task && task.due_time ? task.due_time.substring(0, 5) : '';
    document.getElementById('te-duration').value = task ? (task.duration_minutes || 30) : 30;
    document.getElementById('te-priority').value = task ? (task.priority || 'medium') : 'medium';
    document.getElementById('te-tags').value = task ? (task.tags || '') : '';
    document.getElementById('te-reminder').value = task
      ? ((task.reminder_minutes !== null && task.reminder_minutes !== undefined) ? String(task.reminder_minutes) : '')
      : '0';
    const recEl = document.getElementById('te-recurrence');
    if (recEl) recEl.value = task && Number(task.is_recurring) === 1 ? (task.recurrence_rule || '') : '';

    const catSel = document.getElementById('te-category');
    const cats = Array.from(new Set(['Academic', 'Project', 'Personal', 'Health', ...this.projects.map(p => p.name), task?.category].filter(Boolean)));
    catSel.innerHTML = cats.map(c => `<option value="${this.esc(c)}">${this.esc(c)}</option>`).join('');
    catSel.value = task ? (task.category || 'Academic') : 'Academic';

    this.modalSubtasks = task && Array.isArray(task.subtasks)
      ? task.subtasks.map(s => ({ title: s.title, is_completed: Number(s.is_completed) === 1 }))
      : [];
    this.renderModalSubtasks();
    this.setTaskEditorError('');

    modal.classList.add('active');
    setTimeout(() => document.getElementById('te-title')?.focus(), 60);
  }

  closeTaskModal() {
    document.getElementById('task-editor-modal')?.classList.remove('active');
    this.editingTaskId = null;
  }

  setTaskEditorError(msg) {
    const el = document.getElementById('te-error');
    if (el) {
      el.textContent = msg || '';
      el.style.display = msg ? 'block' : 'none';
    }
  }

  renderModalSubtasks() {
    const list = document.getElementById('te-subtasks-list');
    if (!list) return;
    if (this.modalSubtasks.length === 0) {
      list.innerHTML = '<div style="font-size:12px;color:var(--pencil);">No subtasks added yet.</div>';
      return;
    }
    list.innerHTML = this.modalSubtasks.map((s, idx) => `
      <div class="modal-subtask-item">
        <input type="checkbox" ${s.is_completed ? 'checked' : ''} onchange="window.app.toggleModalSubtask(${idx}, this.checked)">
        <span style="flex:1;${s.is_completed ? 'text-decoration:line-through;color:var(--graphite);' : ''}">${this.esc(s.title)}</span>
        <button type="button" class="btn btn-ghost btn-icon btn-sm" onclick="window.app.removeModalSubtask(${idx})" aria-label="Remove subtask">&times;</button>
      </div>
    `).join('');
  }

  addModalSubtask() {
    const inp = document.getElementById('te-subtask-input');
    const val = (inp?.value || '').trim();
    if (!val) return;
    this.modalSubtasks.push({ title: val, is_completed: false });
    inp.value = '';
    this.renderModalSubtasks();
  }

  toggleModalSubtask(idx, checked) {
    if (this.modalSubtasks[idx]) {
      this.modalSubtasks[idx].is_completed = checked;
      this.renderModalSubtasks();
    }
  }

  removeModalSubtask(idx) {
    this.modalSubtasks.splice(idx, 1);
    this.renderModalSubtasks();
  }

  async saveTaskModal() {
    const title = (document.getElementById('te-title').value || '').trim();
    const description = (document.getElementById('te-desc').value || '').trim();
    const due_date = document.getElementById('te-date').value;
    const due_time = document.getElementById('te-time').value;
    const duration_minutes = parseInt(document.getElementById('te-duration').value, 10) || 30;
    const priority = document.getElementById('te-priority').value;
    const category = document.getElementById('te-category').value;
    const tags = (document.getElementById('te-tags').value || '').trim();
    const reminder_minutes = document.getElementById('te-reminder').value;
    const recurrence_rule = document.getElementById('te-recurrence')?.value || '';

    if (!title) {
      this.setTaskEditorError('Task title cannot be empty.');
      document.getElementById('te-title').focus();
      return;
    }
    if (duration_minutes < 5 || duration_minutes > 600) {
      this.setTaskEditorError('Duration must be between 5 and 600 minutes.');
      return;
    }

    const payload = {
      id: this.editingTaskId,
      title,
      description,
      due_date: due_date || null,
      due_time: due_time || null,
      duration_minutes,
      priority,
      category,
      tags,
      reminder_minutes: reminder_minutes === '' ? null : parseInt(reminder_minutes, 10),
      is_recurring: recurrence_rule ? 1 : 0,
      recurrence_rule: recurrence_rule || null,
      subtasks: this.modalSubtasks
    };

    const action = this.editingTaskId ? 'update' : 'create';
    const editedId = this.editingTaskId;
    try {
      const res = await fetch(`api/tasks.php?action=${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!data.success) {
        this.setTaskEditorError(data.error || 'Could not save task.');
        return;
      }
      const wasEdit = Boolean(editedId);
      if (wasEdit && window.reminderManager && this.user) {
        window.reminderManager.clearEntityLocal(this.user.id, 'task', editedId);
      }
      this.closeTaskModal();
      await this.refreshData();
      this.renderCurrentView();
      window.ui.toast(wasEdit ? 'Task updated successfully' : 'Task created successfully', 'success');
    } catch (e) {
      this.setTaskEditorError('Network error while saving task.');
    }
  }

  // ==========================================
  // INTERACTIVE CALENDAR (MONTH / WEEK / DAY)
  // ==========================================

  getItemsForDate(dateStr) {
    const tasks = this.tasks.filter(t => t.due_date === dateStr).map(t => ({
      kind: 'task',
      id: t.id,
      title: t.title,
      time: t.due_time ? t.due_time.substring(0, 5) : '',
      priority: t.priority,
      done: Number(t.is_completed) === 1
    }));
    const events = this.events.filter(e => e.event_date === dateStr).map(e => ({
      kind: 'event',
      id: e.id,
      title: e.title,
      time: e.start_time ? e.start_time.substring(0, 5) : '',
      eventType: e.event_type,
      location: e.location
    }));
    const workouts = this.workouts.filter(w => w.scheduled_date === dateStr).map(w => ({
      kind: 'gym',
      id: w.id,
      title: w.title,
      time: w.scheduled_time ? w.scheduled_time.substring(0, 5) : '17:00'
    }));
    return { tasks, events, workouts, all: [...events, ...tasks, ...workouts] };
  }

  renderCalendarHTML() {
    const { mode, year, month, selectedDate } = this.calendarState;
    const locale = window.i18n.currentLang === 'ar' ? 'ar-DZ' : (window.i18n.currentLang === 'fr' ? 'fr-FR' : 'en-US');
    const monthName = new Date(year, month, 1).toLocaleDateString(locale, { month: 'long', year: 'numeric' });
    const selectedItems = this.getItemsForDate(selectedDate);

    return `
      <div class="page-header">
        <div>
          <div class="page-eyebrow">Schedule & Deadlines</div>
          <h1 class="page-title">Interactive Calendar</h1>
          <p class="page-desc">View tasks, lectures, exams, and workouts across Month, Week, and Day horizons.</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-secondary" onclick="window.app.openTaskModal(null, '${selectedDate}')">+ Task on ${selectedDate}</button>
          <button type="button" class="btn btn-primary" onclick="window.app.openEventModal(null, '${selectedDate}')">+ Event / Exam</button>
        </div>
      </div>

      <div class="card toolbar-card">
        <div style="display:flex;align-items:center;gap:8px;">
          <button type="button" class="btn btn-secondary btn-sm" onclick="window.app.shiftCalendar(-1)" aria-label="Previous">&larr;</button>
          <button type="button" class="btn btn-secondary btn-sm" onclick="window.app.jumpCalendarToday()">Today</button>
          <button type="button" class="btn btn-secondary btn-sm" onclick="window.app.shiftCalendar(1)" aria-label="Next">&rarr;</button>
          <strong style="margin-left:8px;font-size:15px;">${mode === 'day' ? selectedDate : this.esc(monthName)}</strong>
        </div>

        <div class="filter-pills">
          ${['month', 'week', 'day'].map(m => `
            <button type="button" class="pill-btn ${mode === m ? 'active' : ''}" onclick="window.app.setCalendarMode('${m}')">
              ${m.charAt(0).toUpperCase() + m.slice(1)}
            </button>
          `).join('')}
        </div>
      </div>

      <div class="calendar-layout">
        <div class="card calendar-main-card">
          ${mode === 'month' ? this.renderMonthGridHTML(year, month, selectedDate) : ''}
          ${mode === 'week' ? this.renderWeekGridHTML(selectedDate) : ''}
          ${mode === 'day' ? this.renderDayAgendaHTML(selectedDate) : ''}
        </div>

        <div class="card calendar-side-card">
          <div class="card-header">
            <div class="card-title">Agenda: ${selectedDate}</div>
            <button type="button" class="btn btn-ghost btn-sm" onclick="window.app.openTaskModal(null, '${selectedDate}')">+ Add</button>
          </div>
          ${selectedItems.all.length === 0 ? `
            <div class="empty-state-sm">
              <p>Nothing scheduled for ${selectedDate}.</p>
              <button type="button" class="btn btn-secondary btn-sm" onclick="window.app.openTaskModal(null, '${selectedDate}')">Schedule Task</button>
            </div>
          ` : `
            <div class="agenda-list">
              ${selectedItems.events.map(e => `
                <div class="agenda-chip chip-event" onclick="window.app.openEventModal(${e.id})" style="cursor:pointer;" title="Click to edit event">
                  <span class="badge badge-cobalt">${this.esc(e.eventType)}</span>
                  <strong>${this.esc(e.title)}</strong>
                  <small>${this.esc(e.time)} &bull; ${this.esc(e.location || 'Campus')}</small>
                </div>
              `).join('')}
              ${selectedItems.tasks.map(t => `
                <div class="agenda-chip chip-task prio-${this.esc(t.priority)}" onclick="window.app.openTaskModal(${t.id})" style="cursor:pointer;">
                  <span class="badge badge-${this.esc(t.priority)}">${t.priority === 'critical' ? 'urgent' : this.esc(t.priority)}</span>
                  <strong class="${t.done ? 'line-through' : ''}">${this.esc(t.title)}</strong>
                  ${t.time ? `<small>${this.esc(t.time)}</small>` : ''}
                </div>
              `).join('')}
              ${selectedItems.workouts.map(w => `
                <div class="agenda-chip chip-gym">
                  <span class="badge badge-forest">Gym</span>
                  <strong>${this.esc(w.title)}</strong>
                  <small>${this.esc(w.time)}</small>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      </div>
    `;
  }

  renderMonthGridHTML(year, month, selectedDate) {
    const today = this.toLocalDateStr(new Date());
    const firstDay = new Date(year, month, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    let cells = '';
    for (let i = 0; i < startWeekday; i++) {
      cells += '<div class="cal-cell cal-empty"></div>';
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const items = this.getItemsForDate(dateStr);
      const isToday = dateStr === today;
      const isSelected = dateStr === selectedDate;

      cells += `
        <div class="cal-cell ${isToday ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''}"
             onclick="window.app.selectCalendarDate('${dateStr}')">
          <div class="cal-cell-head">
            <span class="cal-day-num">${d}</span>
            <button type="button" class="cal-quick-btn" title="Quick add on ${dateStr}"
              onclick="event.stopPropagation(); window.app.openTaskModal(null, '${dateStr}')">+</button>
          </div>
          <div class="cal-events">
            ${items.all.slice(0, 3).map(it => `
              <div class="cal-pill ${it.kind === 'event' ? 'pill-event' : (it.kind === 'gym' ? 'pill-gym' : 'pill-' + it.priority)} ${it.done ? 'is-done' : ''}" title="${this.esc(it.title)}">
                ${this.esc(it.title)}
              </div>
            `).join('')}
            ${items.all.length > 3 ? `<div class="cal-more">+${items.all.length - 3} more</div>` : ''}
          </div>
        </div>
      `;
    }

    return `
      <div class="cal-weekdays">${weekdays.map(w => `<div>${w}</div>`).join('')}</div>
      <div class="cal-month-grid">${cells}</div>
    `;
  }

  renderWeekGridHTML(anchorDateStr) {
    const anchor = new Date(anchorDateStr + 'T00:00:00');
    const sunday = new Date(anchor);
    sunday.setDate(anchor.getDate() - anchor.getDay());
    const today = this.toLocalDateStr(new Date());

    const cols = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(sunday);
      d.setDate(sunday.getDate() + i);
      const ds = this.toLocalDateStr(d);
      const items = this.getItemsForDate(ds);
      const label = d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' });
      cols.push(`
        <div class="cal-week-col ${ds === today ? 'is-today' : ''} ${ds === anchorDateStr ? 'is-selected' : ''}" onclick="window.app.selectCalendarDate('${ds}')">
          <div class="cal-week-head">
            <span>${label}</span>
            <button type="button" class="cal-quick-btn" onclick="event.stopPropagation(); window.app.openTaskModal(null, '${ds}')">+</button>
          </div>
          <div class="cal-week-items">
            ${items.all.length === 0 ? '<div class="cal-week-empty">Free</div>' : items.all.map(it => `
              <div class="cal-pill ${it.kind === 'event' ? 'pill-event' : (it.kind === 'gym' ? 'pill-gym' : 'pill-' + it.priority)} ${it.done ? 'is-done' : ''}">
                ${it.time ? `<span>${this.esc(it.time)}</span> ` : ''}${this.esc(it.title)}
              </div>
            `).join('')}
          </div>
        </div>
      `);
    }
    return `<div class="cal-week-grid">${cols.join('')}</div>`;
  }

  renderDayAgendaHTML(dateStr) {
    const items = this.getItemsForDate(dateStr);
    const timed = items.all.filter(x => x.time).sort((a, b) => a.time.localeCompare(b.time));
    const untimed = items.all.filter(x => !x.time);
    return `
      <div class="day-agenda-view">
        <h3 style="margin-bottom:12px;">Schedule for ${dateStr}</h3>
        ${timed.length === 0 && untimed.length === 0 ? '<div class="empty-inline">No tasks or events scheduled on this day.</div>' : ''}
        <div class="timeline">
          ${timed.map(it => `
            <div class="timeline-item">
              <div class="timeline-dot ${it.kind === 'event' ? 'study' : (it.kind === 'gym' ? 'gym' : 'critical')}"></div>
              <div class="timeline-content">
                <div class="timeline-time">${this.esc(it.time)} &bull; ${it.kind.toUpperCase()}</div>
                <div class="timeline-title">${this.esc(it.title)}</div>
              </div>
            </div>
          `).join('')}
        </div>
        ${untimed.length > 0 ? `
          <h4 style="margin:14px 0 8px;">All-Day / Flexible Tasks</h4>
          ${untimed.map(it => `<div class="agenda-chip chip-task prio-${this.esc(it.priority)}"><strong>${this.esc(it.title)}</strong></div>`).join('')}
        ` : ''}
      </div>
    `;
  }

  setCalendarMode(mode) { this.calendarState.mode = mode; this.renderCurrentView(); }
  selectCalendarDate(ds) {
    this.calendarState.selectedDate = ds;
    const d = new Date(ds + 'T00:00:00');
    this.calendarState.year = d.getFullYear();
    this.calendarState.month = d.getMonth();
    this.renderCurrentView();
  }
  jumpCalendarToday() {
    const now = new Date();
    this.calendarState.year = now.getFullYear();
    this.calendarState.month = now.getMonth();
    this.calendarState.selectedDate = this.toLocalDateStr(now);
    this.renderCurrentView();
  }
  shiftCalendar(dir) {
    const { mode, year, month, selectedDate } = this.calendarState;
    if (mode === 'month') {
      const d = new Date(year, month + dir, 1);
      this.calendarState.year = d.getFullYear();
      this.calendarState.month = d.getMonth();
    } else {
      const d = new Date(selectedDate + 'T00:00:00');
      d.setDate(d.getDate() + (mode === 'week' ? dir * 7 : dir));
      this.selectCalendarDate(this.toLocalDateStr(d));
      return;
    }
    this.renderCurrentView();
  }

  openEventModal(eventId = null, prefillDate = null) {
    this.editingEventId = eventId;
    const modal = document.getElementById('event-editor-modal');
    if (!modal) return;
    const ev = eventId ? this.events.find(e => Number(e.id) === Number(eventId)) : null;

    document.getElementById('event-modal-title').textContent = ev ? 'Edit Event' : 'New Event / Exam';
    document.getElementById('ee-title').value = ev ? ev.title : '';
    document.getElementById('ee-date').value = ev ? ev.event_date : (prefillDate || this.calendarState.selectedDate || this.toLocalDateStr(new Date()));
    document.getElementById('ee-start').value = ev && ev.start_time ? ev.start_time.substring(0, 5) : '09:00';
    document.getElementById('ee-end').value = ev && ev.end_time ? ev.end_time.substring(0, 5) : '10:30';
    document.getElementById('ee-type').value = ev ? (ev.event_type || 'class') : 'class';
    document.getElementById('ee-location').value = ev ? (ev.location || '') : '';
    document.getElementById('ee-reminder').value = ev
      ? ((ev.reminder_minutes !== null && ev.reminder_minutes !== undefined) ? String(ev.reminder_minutes) : '')
      : '15';
    document.getElementById('ee-notes').value = ev ? (ev.notes || '') : '';

    const delBtn = document.getElementById('ee-delete-btn');
    if (delBtn) delBtn.style.display = ev ? 'inline-flex' : 'none';
    const err = document.getElementById('ee-error');
    if (err) { err.textContent = ''; err.style.display = 'none'; }

    modal.classList.add('active');
    setTimeout(() => document.getElementById('ee-title')?.focus(), 60);
  }

  closeEventModal() {
    document.getElementById('event-editor-modal')?.classList.remove('active');
    this.editingEventId = null;
  }

  async saveEventModal() {
    const title = (document.getElementById('ee-title').value || '').trim();
    const event_date = document.getElementById('ee-date').value;
    const start_time = document.getElementById('ee-start').value;
    const end_time = document.getElementById('ee-end').value;
    const event_type = document.getElementById('ee-type').value;
    const location = (document.getElementById('ee-location').value || '').trim();
    const remVal = document.getElementById('ee-reminder').value;
    const notes = (document.getElementById('ee-notes').value || '').trim();

    const setErr = (msg) => {
      const el = document.getElementById('ee-error');
      if (el) { el.textContent = msg; el.style.display = msg ? 'block' : 'none'; }
    };

    if (!title) return setErr('Event title is required.');
    if (!event_date || !start_time || !end_time) return setErr('Date, start time, and end time are required.');
    if (end_time <= start_time) return setErr('End time must be after start time.');

    const isEdit = Boolean(this.editingEventId);
    const payload = {
      id: this.editingEventId,
      title,
      event_date,
      start_time,
      end_time,
      event_type,
      location,
      reminder_minutes: remVal === '' ? null : parseInt(remVal, 10),
      notes
    };

    try {
      const res = await fetch(`api/events.php?action=${isEdit ? 'update' : 'create'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!data.success) return setErr(data.error || 'Could not save event.');
      if (isEdit && window.reminderManager && this.user) {
        window.reminderManager.clearEntityLocal(this.user.id, 'event', this.editingEventId);
      }
      this.closeEventModal();
      await this.refreshData();
      this.renderCurrentView();
      window.ui.toast(isEdit ? 'Event updated' : 'Event created', 'success');
    } catch (e) {
      setErr('Network error while saving event.');
    }
  }

  async deleteEditingEvent() {
    if (!this.editingEventId) return;
    const ok = await window.ui.confirm({
      title: 'Delete Event',
      message: 'Remove this event from your calendar?',
      confirmLabel: 'Delete',
      danger: true
    });
    if (!ok) return;
    const id = this.editingEventId;
    await fetch('api/events.php?action=delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    });
    if (window.reminderManager && this.user) {
      window.reminderManager.clearEntityLocal(this.user.id, 'event', id);
    }
    this.closeEventModal();
    await this.refreshData();
    this.renderCurrentView();
    window.ui.toast('Event deleted', 'info');
  }

  // ==========================================
  // PROJECTS VIEW
  // ==========================================

  renderProjectsHTML() {
    return `
      <div class="page-header">
        <div>
          <div class="page-eyebrow">Organization</div>
          <h1 class="page-title">Projects & Categories</h1>
          <p class="page-desc">Group related tasks and monitor completion progress across subjects and goals.</p>
        </div>
        <div>
          <button type="button" class="btn btn-primary" onclick="window.app.openProjectCreatePrompt()">+ New Project</button>
        </div>
      </div>

      <div class="grid-2" id="projects-grid">
        ${this.projects.map(p => {
          const total = Number(p.total_tasks || 0);
          const done = Number(p.completed_tasks || 0);
          const pct = total > 0 ? Math.round((done / total) * 100) : 0;
          return `
            <div class="card project-card">
              <div class="card-header">
                <div class="card-title">
                  <span class="project-dot" style="background:${this.esc(p.color || 'var(--accent)')}"></span>
                  <span>${this.esc(p.name)}</span>
                </div>
                <span class="badge badge-low">${done}/${total} tasks</span>
              </div>
              <p style="font-size:13px;color:var(--pencil);margin-bottom:14px;">${this.esc(p.description || 'Active workspace project')}</p>
              <div class="progress-track" style="margin-bottom:12px;"><div class="progress-fill" style="width:${pct}%;background:${this.esc(p.color || 'var(--accent)')}"></div></div>
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span style="font-size:12px;font-weight:600;color:var(--charcoal);">${pct}% Complete</span>
                <div style="display:flex;gap:6px;">
                  <button type="button" class="btn btn-secondary btn-sm" onclick="window.app.openProjectTasks(${Number(p.id)})">Open Tasks</button>
                  <button type="button" class="btn btn-ghost btn-sm text-danger" onclick="window.app.deleteProject(${Number(p.id)})">Remove</button>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  async openProjectCreatePrompt() {
    document.getElementById('project-modal')?.classList.add('active');
    document.getElementById('proj-name')?.focus();
  }

  async saveNewProject() {
    const name = (document.getElementById('proj-name').value || '').trim();
    const color = document.getElementById('proj-color').value || '#4f46e5';
    const description = (document.getElementById('proj-desc').value || '').trim();
    if (!name) {
      window.ui.toast('Project name is required.', 'error');
      return;
    }
    const res = await fetch('api/tasks.php?action=project_create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, color, description })
    });
    const data = await res.json();
    if (data.success) {
      document.getElementById('project-modal')?.classList.remove('active');
      document.getElementById('proj-name').value = '';
      document.getElementById('proj-desc').value = '';
      await this.refreshData();
      this.renderCurrentView();
      window.ui.toast(`Project "${name}" saved`, 'success');
    }
  }

  openProjectTasks(id) {
    const p = this.projects.find(x => Number(x.id) === Number(id));
    if (p) this.navigate('tasks', { category: p.name });
  }

  async deleteProject(id) {
    const p = this.projects.find(x => Number(x.id) === Number(id));
    const name = p ? p.name : 'this project';
    const ok = await window.ui.confirm({
      title: 'Delete Project',
      message: `Remove project "${name}"? Tasks in this category will remain untouched.`,
      confirmLabel: 'Remove',
      danger: true
    });
    if (!ok) return;
    await fetch('api/tasks.php?action=project_delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    });
    await this.refreshData();
    this.renderCurrentView();
    window.ui.toast('Project removed', 'info');
  }

  // ==========================================
  // STATISTICS & GAMIFICATION VIEW
  // ==========================================

  renderStatisticsHTML() {
    const a = this.analytics;
    if (!a) return '<div class="card">Loading productivity analytics...</div>';
    const g = a.gamification;

    return `
      <div class="page-header">
        <div>
          <div class="page-eyebrow">Insights & Gamification</div>
          <h1 class="page-title">Productivity Analytics</h1>
          <p class="page-desc">Daily, weekly, and monthly velocity paired with XP milestones and achievement badges.</p>
        </div>
      </div>

      <div class="grid-4" style="margin-bottom:20px;">
        <div class="kpi-card">
          <div class="kpi-label">Daily Focus</div>
          <div class="kpi-value">${a.focus.today_minutes}m</div>
          <div class="kpi-foot">${a.focus.today_sessions} sessions today</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Weekly Focus</div>
          <div class="kpi-value">${a.focus.week_minutes}m</div>
          <div class="kpi-foot">${a.focus.week_sessions} sessions this week</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Monthly Focus</div>
          <div class="kpi-value">${a.focus.month_minutes}m</div>
          <div class="kpi-foot">${a.focus.month_sessions} sessions last 30d</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Completion Rate</div>
          <div class="kpi-value">${a.tasks.completion_pct}%</div>
          <div class="kpi-foot">${a.tasks.completed}/${a.tasks.total} tasks completed</div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <div class="card-title">7-Day Productivity Velocity</div>
          </div>
          ${window.ui.renderWeeklyChartSVG(a.weekly_series)}
        </div>

        <div class="card">
          <div class="card-header">
            <div class="card-title">Priority Distribution</div>
          </div>
          ${window.ui.renderPriorityDistributionHTML(a.tasks.priority_distribution)}
          <div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--stone-light);">
            <div style="font-size:12px;font-weight:600;margin-bottom:8px;">4-Week Monthly Trend</div>
            <div class="monthly-weeks-grid">
              ${(a.monthly_weeks || []).map(w => `
                <div class="month-week-box">
                  <div class="mw-label">${w.label}</div>
                  <div class="mw-val">${w.tasks_completed} tasks</div>
                  <div class="mw-sub">${w.focus_minutes}m focus</div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      </div>

      <!-- Gamification Level & Achievements -->
      <div class="card">
        <div class="card-header">
          <div class="card-title">Scholar Level & Achievement Badges</div>
          <span class="badge badge-purple">Level ${g.level} &bull; ${g.xp} XP &bull; ${g.study_streak}d Streak</span>
        </div>
        <div style="margin-bottom:18px;">
          <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:6px;">
            <span>Progress to Level ${g.level + 1}</span>
            <strong>${g.xp_in_level} / 100 XP</strong>
          </div>
          <div class="progress-track"><div class="progress-fill" style="width:${g.xp_in_level}%"></div></div>
        </div>
        <div class="grid-3">
          ${g.badges.map(b => `
            <div class="badge-card ${b.unlocked ? 'unlocked' : 'locked'}">
              <div class="badge-icon-circle">${b.unlocked ? '&#127942;' : '&#128274;'}</div>
              <div style="flex:1;">
                <div style="font-weight:700;font-size:13px;">${this.esc(b.title)}</div>
                <div style="font-size:12px;color:var(--pencil);">${this.esc(b.desc)}</div>
                <div style="font-size:11px;font-weight:600;margin-top:4px;color:${b.unlocked ? 'var(--forest)' : 'var(--graphite)'};">
                  ${b.unlocked ? 'Unlocked' : 'Progress: ' + this.esc(b.progress)}
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  // ==========================================
  // POMODORO FOCUS MODE (25 / 5 / 15 + STATS)
  // ==========================================

  renderStudyHTML() {
    const p = this.pomodoro;
    const pct = p.totalTime > 0 ? Math.round(((p.totalTime - p.timeLeft) / p.totalTime) * 100) : 0;
    const r = 92;
    const c = 2 * Math.PI * r;
    const dashOffset = c - (pct / 100) * c;
    const activeTasks = this.tasks.filter(t => !Number(t.is_completed));
    const stats = this.studyStats || { today_minutes: 0, today_sessions: 0, week_minutes: 0, recent_sessions: [] };

    return `
      <div class="page-header">
        <div>
          <div class="page-eyebrow">Deep Focus & Flow</div>
          <h1 class="page-title">Pomodoro Focus Mode</h1>
          <p class="page-desc">25m work sessions, 5m short breaks, 15m long breaks, ambient synthesizer, and session analytics.</p>
        </div>
      </div>

      <div class="grid-2">
        <div class="card timer-container">
          <div class="filter-pills" style="margin-bottom:16px;">
            <button type="button" class="pill-btn ${p.phase === 'work' && p.totalTime === (Number(this.user?.pomodoro_work || 25) * 60) ? 'active' : ''}" onclick="window.app.setPomodoroPhase('work')">Work (${this.user?.pomodoro_work || 25}m)</button>
            <button type="button" class="pill-btn ${p.phase === 'short_break' ? 'active' : ''}" onclick="window.app.setPomodoroPhase('short_break')">Short Break (${this.user?.pomodoro_short || 5}m)</button>
            <button type="button" class="pill-btn ${p.phase === 'long_break' ? 'active' : ''}" onclick="window.app.setPomodoroPhase('long_break')">Long Break (${this.user?.pomodoro_long || 15}m)</button>
            <button type="button" class="pill-btn ${p.phase === 'work' && p.totalTime === 50 * 60 ? 'active' : ''}" onclick="window.app.setPomodoroPreset(50)">Deep 50m</button>
          </div>

          <div class="pomodoro-ring-wrap">
            <svg width="220" height="220" viewBox="0 0 220 220">
              <circle cx="110" cy="110" r="${r}" fill="none" stroke="var(--stone-light)" stroke-width="10" />
              <circle id="pomodoro-progress-arc" cx="110" cy="110" r="${r}" fill="none"
                stroke="${p.phase === 'work' ? 'var(--accent)' : 'var(--forest)'}"
                stroke-width="10" stroke-linecap="round"
                stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${dashOffset.toFixed(2)}"
                transform="rotate(-90 110 110)" style="transition: stroke-dashoffset 0.6s linear;" />
            </svg>
            <div class="pomodoro-ring-center">
              <div class="pomodoro-phase-label">${p.phase === 'work' ? 'FOCUS' : (p.phase === 'short_break' ? 'SHORT BREAK' : 'LONG BREAK')}</div>
              <div id="pomodoro-clock" class="timer-dial">${this.formatMinutes(p.timeLeft)}</div>
              <div style="font-size:11px;color:var(--pencil);">Cycle ${p.cyclesCompleted % 4 + 1} of 4</div>
            </div>
          </div>

          <div class="form-group" style="width:100%;max-width:340px;margin-top:14px;">
            <label class="form-label" style="text-align:left;">Focus Subject / Linked Task</label>
            <select class="form-select" onchange="window.app.selectFocusSubject(this.value)">
              <option value="Algorithms & Data Structures">General: Algorithms & Data Structures</option>
              <option value="Deep Study Session">General: Deep Study Session</option>
              ${activeTasks.map(t => `<option value="task:${t.id}" ${p.linkedTaskId == t.id ? 'selected' : ''}>Task: ${this.esc(t.title)}</option>`).join('')}
            </select>
          </div>

          <div style="display:flex;gap:10px;margin-top:6px;flex-wrap:wrap;justify-content:center;">
            <button type="button" class="btn btn-primary" onclick="window.app.togglePomodoro()">
              ${p.isRunning ? 'Pause' : (p.timeLeft < p.totalTime ? 'Resume' : 'Start Focus')}
            </button>
            <button type="button" class="btn btn-secondary" onclick="window.app.resetPomodoro()">Reset</button>
            <button type="button" class="btn btn-ghost" onclick="window.app.skipPomodoroPhase()">Skip Phase &rarr;</button>
          </div>
        </div>

        <div>
          <div class="card">
            <div class="card-header">
              <div class="card-title">Ambient Focus Soundscapes</div>
              <span class="badge badge-forest">Web Audio</span>
            </div>
            <p style="font-size:13px;color:var(--pencil);margin-bottom:14px;">
              Offline procedural synthesizer to mask distractions without streaming audio files.
            </p>
            <div class="grid-2" style="margin-bottom:14px;">
              <button type="button" class="btn btn-secondary" onclick="window.soundPlayer.playTrack('rain'); window.ui.toast('Playing Gentle Rain', 'info')">&#9748; Gentle Rain</button>
              <button type="button" class="btn btn-secondary" onclick="window.soundPlayer.playTrack('ocean'); window.ui.toast('Playing Ocean Waves', 'info')">&#127754; Ocean Waves</button>
              <button type="button" class="btn btn-secondary" onclick="window.soundPlayer.playTrack('cafe'); window.ui.toast('Playing White Noise', 'info')">&#9749; White Noise</button>
              <button type="button" class="btn btn-secondary" onclick="window.soundPlayer.stop(); window.ui.toast('Audio muted', 'info')">&#128263; Mute</button>
            </div>
            <div>
              <label class="form-label">Master Volume</label>
              <input type="range" min="0" max="1" step="0.05" value="0.5" oninput="window.soundPlayer.setVolume(this.value)" style="width:100%;">
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div class="card-title">Session Statistics</div>
              <span class="badge badge-cobalt">${stats.today_minutes}m today</span>
            </div>
            <div class="grid-3" style="margin-bottom:14px;">
              <div class="mini-stat"><span>Today</span><strong>${stats.today_sessions}x</strong></div>
              <div class="mini-stat"><span>Today Mins</span><strong>${stats.today_minutes}m</strong></div>
              <div class="mini-stat"><span>7-Day Total</span><strong>${stats.week_minutes}m</strong></div>
            </div>
            <div style="font-size:12px;font-weight:600;color:var(--pencil);margin-bottom:8px;">Recent Focus Sessions</div>
            ${(stats.recent_sessions || []).length === 0 ? '<div class="empty-inline">Complete a session to log focus history.</div>' : (stats.recent_sessions || []).slice(0, 4).map(s => `
              <div style="display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--stone-light);font-size:13px;">
                <span><strong>${this.esc(s.subject)}</strong> &bull; <small style="color:var(--pencil);">${this.esc(s.session_date)}</small></span>
                <span class="badge badge-forest">${s.duration_minutes}m (+${s.xp_earned} XP)</span>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  // ==========================================
  // PRESERVED & UPGRADED STUDENT LIFE MODULES
  // ==========================================

  renderMyDayHTML() {
    const today = this.toLocalDateStr(new Date());
    const todayTasks = this.tasks.filter(t => t.due_date === today || !t.due_date);
    const todayEvents = this.events.filter(e => e.event_date === today);
    const todayGym = this.workouts.filter(w => w.scheduled_date === today);
    const timings = window.prayerManager?.timings;

    return `
      <div class="page-header">
        <div>
          <div class="page-eyebrow">Smart Daily Plan</div>
          <h1 class="page-title">My Day — Integrated Timeline</h1>
          <p class="page-desc">Chronological rhythm balancing lectures, study blocks, medications, workouts, and prayers.</p>
        </div>
        <div>
          <button type="button" class="btn btn-secondary" onclick="window.app.refreshData().then(() => window.app.renderCurrentView())">Refresh Timeline</button>
        </div>
      </div>

      ${this.conflicts.length > 0 ? `
        <div class="conflict-banner" role="alert">
          <div><strong>&#9888; Schedule Conflict:</strong> ${this.esc(this.conflicts[0].suggestion)}</div>
        </div>
      ` : ''}

      <div class="grid-2">
        <div class="card">
          <div class="card-header"><div class="card-title">Daily Chronological Flow</div></div>
          <div class="timeline">
            <div class="timeline-item">
              <div class="timeline-dot prayer"></div>
              <div class="timeline-content">
                <div class="timeline-time">${timings?.Fajr || '05:25'} &bull; Spiritual Routine</div>
                <div class="timeline-title">Salat Al-Fajr & Morning Adhkar</div>
              </div>
            </div>
            ${this.medications.map(m => `
              <div class="timeline-item">
                <div class="timeline-dot med"></div>
                <div class="timeline-content">
                  <div class="timeline-time">${m.scheduled_time.substring(0, 5)} &bull; MEDICATION</div>
                  <div class="timeline-title">${this.esc(m.name)} (${this.esc(m.dosage)})</div>
                </div>
              </div>
            `).join('')}
            ${todayEvents.map(e => `
              <div class="timeline-item">
                <div class="timeline-dot study"></div>
                <div class="timeline-content">
                  <div class="timeline-time">${e.start_time.substring(0, 5)} - ${e.end_time.substring(0, 5)} &bull; ${this.esc(e.event_type.toUpperCase())}</div>
                  <div class="timeline-title">${this.esc(e.title)}</div>
                  <div style="font-size:12px;color:var(--pencil);margin-top:2px;">${this.esc(e.location || 'Campus')}</div>
                </div>
              </div>
            `).join('')}
            ${todayGym.map(g => `
              <div class="timeline-item">
                <div class="timeline-dot gym"></div>
                <div class="timeline-content">
                  <div class="timeline-time">${g.scheduled_time ? g.scheduled_time.substring(0, 5) : '17:30'} (~${g.duration_minutes}m) &bull; GYM</div>
                  <div class="timeline-title">${this.esc(g.title)}</div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div class="card-title">Today's Action Items (${todayTasks.length})</div>
            <button type="button" class="btn btn-ghost btn-sm" onclick="window.app.openTaskModal(null, '${today}')">+ Add</button>
          </div>
          ${todayTasks.length === 0 ? '<div class="empty-inline">No tasks assigned for today.</div>' : todayTasks.map(t => this.renderTaskRowHTML(t, { compact: true })).join('')}
        </div>
      </div>
    `;
  }

  renderMedicationsHTML() {
    return `
      <div class="page-header">
        <div>
          <div class="page-eyebrow">High-Priority Health System</div>
          <h1 class="page-title">Medication Reminders</h1>
          <p class="page-desc">Reliable prescribed medication tracking with adherence history.</p>
        </div>
        <div>
          <button type="button" class="btn btn-primary" onclick="window.app.openQuickAddModal('med')">Schedule Medication</button>
        </div>
      </div>

      <div class="safety-banner" role="note">
        <strong>&#9888; Medical Safety Policy:</strong> Never take a double dose to compensate for a missed dose. Record your status honestly and consult your physician or pharmacist.
      </div>

      <div class="grid-2">
        ${this.medications.map(m => `
          <div class="card" style="border-left: 4px solid ${m.today_log?.status === 'taken' ? 'var(--forest)' : (m.today_log?.status === 'missed' ? 'var(--ember)' : 'var(--amber)')};">
            <div class="card-header">
              <div class="card-title">${this.esc(m.name)}</div>
              <span class="badge ${m.today_log?.status === 'taken' ? 'badge-forest' : (m.today_log?.status === 'missed' ? 'badge-critical' : 'badge-medium')}">
                ${m.today_log ? m.today_log.status.replace('_', ' ').toUpperCase() : 'SCHEDULED'}
              </span>
            </div>
            <div style="font-size:14px;margin-bottom:6px;"><strong>Dosage:</strong> ${this.esc(m.dosage)}</div>
            <div style="font-size:13px;color:var(--pencil);margin-bottom:8px;"><strong>Scheduled:</strong> ${m.scheduled_time.substring(0, 5)} (${this.esc(m.frequency)})</div>
            ${m.instructions ? `<div style="font-size:12px;background:var(--surface-subtle);padding:8px 10px;border-radius:var(--radius);margin-bottom:12px;"><strong>Instructions:</strong> ${this.esc(m.instructions)}</div>` : ''}
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              ${m.today_log ? `
                <button type="button" class="btn btn-primary btn-sm" onclick="window.app.recordMedDose(${m.today_log.id}, 'taken')">Mark Taken</button>
                <button type="button" class="btn btn-secondary btn-sm" onclick="window.app.recordMedDose(${m.today_log.id}, 'skipped')">Skip</button>
                <button type="button" class="btn btn-secondary btn-sm" onclick="window.app.recordMedDose(${m.today_log.id}, 'missed')">Missed</button>
              ` : ''}
              <button type="button" class="btn btn-ghost btn-sm" onclick="window.app.openMedModal(${Number(m.id)})">Edit</button>
              <button type="button" class="btn btn-ghost btn-sm text-danger" style="margin-inline-start:auto;" onclick="window.app.deleteMedication(${Number(m.id)})">Archive</button>
            </div>
          </div>
        `).join('')}
      </div>

      <div class="card" style="margin-top:18px;">
        <div class="card-header">
          <div class="card-title">Recent Dose History</div>
          <span class="badge badge-cobalt">${this.medHistory.length} records</span>
        </div>
        ${this.medHistory.length === 0 ? '<div class="empty-inline">No medication dose logs recorded yet.</div>' : `
          <div style="overflow-x:auto;">
            <table class="data-table">
              <thead>
                <tr><th>Medication</th><th>Dosage</th><th>Date</th><th>Time</th><th>Status</th></tr>
              </thead>
              <tbody>
                ${this.medHistory.slice(0, 12).map(h => `
                  <tr>
                    <td><strong>${this.esc(h.medication_name)}</strong></td>
                    <td>${this.esc(h.dosage)}</td>
                    <td>${this.esc(h.scheduled_date)}</td>
                    <td>${this.esc((h.scheduled_time || '').substring(0, 5))}</td>
                    <td><span class="badge ${h.status === 'taken' ? 'badge-forest' : (h.status === 'missed' ? 'badge-critical' : 'badge-medium')}">${this.esc((h.status || '').replace('_', ' ').toUpperCase())}</span></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `}
      </div>
    `;
  }

  renderPrayerHTML() {
    const timings = window.prayerManager ? window.prayerManager.timings : null;
    const wilayas = window.prayerManager ? window.prayerManager.wilayasList : {};
    const adhkar = window.prayerManager ? window.prayerManager.adhkarData : null;
    const nextName = window.prayerManager?.nextPrayer?.name;
    const list = adhkar ? (adhkar[this.adhkarTab] || []) : [];

    return `
      <div class="page-header">
        <div>
          <div class="page-eyebrow">Spiritual Dimension</div>
          <h1 class="page-title">Prayer Times & Daily Adhkar</h1>
          <p class="page-desc">Accurate prayer times for all 58 Algerian Wilayas and interactive morning/evening adhkar.</p>
        </div>
        <div>
          <select class="form-select" style="min-width:220px;" aria-label="Select Wilaya" onchange="window.app.changeWilaya(this.value)">
            ${Object.keys(wilayas).map(id => `
              <option value="${id}" ${id == this.user.wilaya_id ? 'selected' : ''}>
                ${this.esc(wilayas[id].code)} - ${this.esc(wilayas[id].name_fr)} (${this.esc(wilayas[id].name_ar)})
              </option>
            `).join('')}
          </select>
        </div>
      </div>

      <div class="card" style="margin-bottom:18px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
        <div>
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--pencil);">Next Prayer (${this.esc(this.user.wilaya_name || 'Alger')})</div>
          <div style="font-size:20px;font-weight:800;color:var(--amber);">
            ${window.prayerManager?.nextPrayer ? `${this.esc(window.prayerManager.nextPrayer.name)} (${this.esc(window.prayerManager.nextPrayer.name_ar || '')}) • ${this.esc(window.prayerManager.nextPrayer.time)}` : '--:--'}
          </div>
        </div>
        <div id="prayer-page-countdown" class="mono-pill" style="font-size:18px;">
          ${window.prayerManager?.nextPrayer ? window.prayerManager.formatSeconds(window.prayerManager.nextPrayer.seconds_remaining) : '--:--:--'}
        </div>
      </div>

      <div class="grid-3" style="margin-bottom:24px;">
        ${timings ? Object.keys(timings).map(p => `
          <div class="card prayer-card ${nextName === p ? 'is-next' : ''}" style="text-align:center;margin-bottom:0;">
            <div style="font-size:12px;font-weight:700;color:var(--pencil);text-transform:uppercase;">${this.esc(p)} ${nextName === p ? '<span class="badge badge-medium">Next</span>' : ''}</div>
            <div style="font-size:26px;font-weight:700;color:var(--ink);margin:6px 0;">${this.esc(timings[p])}</div>
          </div>
        `).join('') : '<div class="card">Loading prayer times...</div>'}
      </div>

      <div class="card">
        <div class="card-header">
          <div class="card-title">Daily Adhkar (أذكار الصباح والمساء)</div>
          <div class="filter-pills">
            <button type="button" class="pill-btn ${this.adhkarTab === 'morning' ? 'active' : ''}" onclick="window.app.adhkarTab='morning'; window.app.renderCurrentView()">Morning</button>
            <button type="button" class="pill-btn ${this.adhkarTab === 'evening' ? 'active' : ''}" onclick="window.app.adhkarTab='evening'; window.app.renderCurrentView()">Evening</button>
          </div>
        </div>
        <div>
          ${list.length > 0 ? list.map(d => {
            const count = window.prayerManager.counterStates[d.id] || 0;
            return `
              <div class="dhikr-card" onclick="window.prayerManager.incrementCounter(${d.id}, ${d.repeat})">
                <div class="dhikr-arabic">${this.esc(d.arabic)}</div>
                <div style="font-size:12px;color:var(--pencil);margin-bottom:8px;">${this.esc(d.trans)}</div>
                <div style="display:flex;align-items:center;justify-content:space-between;">
                  <span style="font-size:12px;font-weight:600;color:var(--amber);">&#10022; ${this.esc(d.virtue)}</span>
                  <div style="display:flex;align-items:center;gap:8px;">
                    <span id="dhikr-count-${d.id}" class="dhikr-counter" data-max="${d.repeat}">${count} / ${d.repeat}</span>
                  </div>
                </div>
              </div>
            `;
          }).join('') : '<button type="button" class="btn btn-secondary" onclick="window.app.loadAdhkarData()">Load Adhkar</button>'}
        </div>
      </div>
    `;
  }

  renderGymHTML() {
    return `
      <div class="page-header">
        <div>
          <div class="page-eyebrow">Physical Fitness & Discipline</div>
          <h1 class="page-title">Gym & Fitness Tracker</h1>
          <p class="page-desc">Workout routines, weight progression, and exercise tracking.</p>
        </div>
        <div>
          <button type="button" class="btn btn-primary" onclick="window.app.openQuickAddModal('workout')">Schedule Workout</button>
        </div>
      </div>

      <div class="grid-2">
        ${this.workouts.map(w => `
          <div class="card">
            <div class="card-header">
              <div class="card-title">${this.esc(w.title)}</div>
              <span class="badge ${w.status === 'completed' ? 'badge-forest' : 'badge-cobalt'}">${this.esc(w.status.toUpperCase())}</span>
            </div>
            <div style="font-size:12px;color:var(--pencil);margin-bottom:12px;">
              Date: ${this.esc(w.scheduled_date)} &bull; Time: ${w.scheduled_time ? w.scheduled_time.substring(0, 5) : '17:00'} (~${w.duration_minutes}m)
            </div>
            <div style="margin-bottom:10px;">
              ${w.exercises && w.exercises.length > 0 ? w.exercises.map(ex => `
                <label style="display:flex;align-items:center;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--stone-light);font-size:13px;cursor:pointer;">
                  <span style="display:flex;align-items:center;gap:8px;">
                    <input type="checkbox" ${Number(ex.is_completed) === 1 ? 'checked' : ''} onchange="window.app.toggleExercise(${ex.id})">
                    <span style="${Number(ex.is_completed) === 1 ? 'text-decoration:line-through;color:var(--graphite);' : ''}"><strong>${this.esc(ex.name)}</strong> (${this.esc(ex.target_muscle)})</span>
                  </span>
                  <span style="font-size:12px;color:var(--pencil);">${ex.sets} &times; ${ex.reps} @ ${ex.weight_kg}kg</span>
                </label>
              `).join('') : '<div style="font-size:12px;color:var(--pencil);">No exercises logged yet.</div>'}
            </div>
            ${w.status !== 'completed' ? `
              <div style="display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap;">
                <input type="text" id="gym-ex-name-${w.id}" class="form-control" style="flex:2;min-width:120px;" placeholder="Add exercise (e.g. Bench Press)">
                <input type="number" id="gym-ex-sets-${w.id}" class="form-control" style="width:62px;" value="3" min="1" title="Sets">
                <input type="number" id="gym-ex-reps-${w.id}" class="form-control" style="width:62px;" value="10" min="1" title="Reps">
                <input type="number" id="gym-ex-kg-${w.id}" class="form-control" style="width:68px;" value="20" min="0" step="0.5" title="Weight kg">
                <button type="button" class="btn btn-secondary btn-sm" onclick="window.app.addExerciseToWorkout(${w.id})">+ Exercise</button>
              </div>
            ` : ''}
            <div style="display:flex;justify-content:space-between;align-items:center;">
              ${w.status !== 'completed' ? `<button type="button" class="btn btn-primary btn-sm" onclick="window.app.completeWorkout(${w.id})">Complete Workout (+35 XP)</button>` : '<span style="font-size:12px;color:var(--forest);font-weight:700;">&#10003; Session Finished</span>'}
              <button type="button" class="btn btn-ghost btn-sm text-danger" onclick="window.app.deleteWorkout(${w.id})">Delete</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  renderRoomsHTML() {
    const rooms = this.leaderboardData?.study_rooms || [];
    return `
      <div class="page-header">
        <div>
          <div class="page-eyebrow">Virtual Study Halls</div>
          <h1 class="page-title">Silent Study Rooms</h1>
          <p class="page-desc">Join live study halls for collective deep work and accountability.</p>
        </div>
      </div>

      <div class="grid-3">
        ${rooms.map(r => {
          const isJoined = Number(this.joinedRoomId) === Number(r.id);
          return `
            <div class="card">
              <div class="card-title" style="margin-bottom:6px;">${this.esc(r.title)}</div>
              <div style="font-size:12px;color:var(--pencil);margin-bottom:12px;">${this.esc(r.topic)}</div>
              <div style="font-size:13px;font-weight:600;color:var(--forest);margin-bottom:12px;">
                &bull; ${r.active_count} / ${r.max_participants} Students Active
              </div>
              <button type="button" class="btn ${isJoined ? 'btn-secondary' : 'btn-primary'} btn-sm" onclick="window.app.toggleStudyRoom(${r.id})">
                ${isJoined ? 'Leave Study Hall' : 'Enter Study Hall'}
              </button>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  renderCompetitionHTML() {
    const rows = this.leaderboardData?.leaderboard || [];
    return `
      <div class="page-header">
        <div>
          <div class="page-eyebrow">Student Rankings & XP</div>
          <h1 class="page-title">Weekly Leaderboard</h1>
          <p class="page-desc">Rankings based on verified focus sessions, tasks completed, and study streaks.</p>
        </div>
      </div>

      <div class="card" style="overflow-x:auto;">
        <div class="card-header"><div class="card-title">Top Students</div></div>
        <table class="data-table">
          <thead>
            <tr><th>Rank</th><th>Student</th><th>Level</th><th>XP</th><th>Weekly Focus</th><th>Streak</th></tr>
          </thead>
          <tbody>
            ${rows.map((r, i) => {
              const isMe = Number(r.id) === Number(this.user.id);
              return `
                <tr class="${isMe ? 'highlight-row' : ''}">
                  <td><strong>#${i + 1}</strong></td>
                  <td><strong>${this.esc(r.name)}</strong> ${isMe ? '(You)' : ''}</td>
                  <td>Lvl ${r.level}</td>
                  <td style="font-weight:700;color:var(--accent);">${r.xp} XP</td>
                  <td>${r.weekly_study_minutes || 0}m</td>
                  <td>${r.study_streak} Days</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  renderHabitsHTML() {
    return `
      <div class="page-header">
        <div>
          <div class="page-eyebrow">Behavioral Consistency</div>
          <h1 class="page-title">Daily Habits & Missions</h1>
          <p class="page-desc">Build durable daily routines and earn XP for consistency.</p>
        </div>
        <div>
          <button type="button" class="btn btn-primary" onclick="window.app.openQuickAddModal('habit')">Add New Habit</button>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header"><div class="card-title">Active Daily Habits</div></div>
          ${this.habits.map(h => `
            <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 0;border-bottom:1px solid var(--stone-light);gap:10px;">
              <div>
                <div style="font-weight:600;font-size:14px;">${this.esc(h.title)}</div>
                <div style="font-size:12px;color:var(--pencil);margin-top:2px;">
                  Streak: <strong>${h.current_streak}d</strong> &bull; Best: ${h.best_streak}d &bull; +${h.xp_per_completion} XP
                </div>
              </div>
              <div style="display:flex;gap:6px;">
                <button type="button" class="btn ${Number(h.completed_today) > 0 ? 'btn-secondary' : 'btn-primary'} btn-sm" onclick="window.app.toggleHabit(${h.id})">
                  ${Number(h.completed_today) > 0 ? '&#10003; Done' : 'Mark Done'}
                </button>
                <button type="button" class="btn btn-ghost btn-icon btn-sm text-danger" onclick="window.app.deleteHabit(${h.id})" title="Archive habit">&times;</button>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="card">
          <div class="card-header"><div class="card-title">Daily Student Missions</div></div>
          <div style="display:flex;flex-direction:column;gap:10px;">
            ${this.missions.map(m => `
              <div style="padding:12px;border-radius:var(--radius);background:var(--surface-subtle);display:flex;justify-content:space-between;align-items:center;gap:10px;">
                <div>
                  <div style="font-weight:600;font-size:13px;${m.completed ? 'text-decoration:line-through;color:var(--pencil);' : ''}">${this.esc(m.title)}</div>
                  <div style="font-size:11px;color:var(--pencil);">${m.completed ? 'Completed today' : 'In progress'}</div>
                </div>
                <span class="badge ${m.completed ? 'badge-forest' : 'badge-low'}">${m.completed ? '&#10003; ' : ''}+${m.xp} XP</span>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  renderLifeBalanceHTML() {
    const lb = this.lifeBalance || { balance_score: 0, breakdown: { sleep: 0, study: 0, activity: 0, tasks: 0 }, recommendations: [], today_sleep: null };
    return `
      <div class="page-header">
        <div>
          <div class="page-eyebrow">Health & Equilibrium</div>
          <h1 class="page-title">Sleep & Life Balance</h1>
          <p class="page-desc">Track rest, daily energy, and maintain sustainable study equilibrium.</p>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header"><div class="card-title">Log Sleep & Energy</div></div>
          <div class="form-group">
            <label class="form-label">Hours Slept Last Night</label>
            <input type="number" id="sleep-hours-input" class="form-control" step="0.5" min="1" max="16" value="${lb.today_sleep?.hours_slept || 7.5}">
          </div>
          <div class="form-group">
            <label class="form-label">Energy Level Today (1 to 5)</label>
            <select id="sleep-energy-input" class="form-select">
              ${[5, 4, 3, 2, 1].map(v => `<option value="${v}" ${(lb.today_sleep?.energy_level || 4) == v ? 'selected' : ''}>${v} / 5</option>`).join('')}
            </select>
          </div>
          <button type="button" class="btn btn-primary" onclick="window.app.saveSleepLog()">Save Sleep Log</button>
        </div>

        <div class="card">
          <div class="card-header"><div class="card-title">Today's Live Balance Index</div></div>
          <div style="display:flex;justify-content:center;margin:10px 0 16px;">
            ${window.ui.renderProgressRingSVG(lb.balance_score, 120, 10, 'var(--forest)', 'Balance')}
          </div>
          <div class="grid-2" style="gap:8px;margin-bottom:14px;">
            <div class="mini-stat"><span>Sleep</span><strong>${lb.breakdown.sleep}/25</strong></div>
            <div class="mini-stat"><span>Study</span><strong>${lb.breakdown.study}/25</strong></div>
            <div class="mini-stat"><span>Activity</span><strong>${lb.breakdown.activity}/25</strong></div>
            <div class="mini-stat"><span>Tasks</span><strong>${lb.breakdown.tasks}/25</strong></div>
          </div>
          ${(lb.recommendations || []).map(r => `<div style="font-size:12px;color:var(--pencil);margin-top:6px;">&bull; ${this.esc(r)}</div>`).join('')}
        </div>
      </div>
    `;
  }

  renderReportsHTML() {
    const today = this.toLocalDateStr(new Date());
    const firstDay = this.toLocalDateStr(new Date(new Date().getFullYear(), new Date().getMonth(), 1));

    return `
      <div class="page-header">
        <div>
          <div class="page-eyebrow">Document Generation</div>
          <h1 class="page-title">Reports & Data Export</h1>
          <p class="page-desc">Generate PDF schedules, genuine Word (.docx) documents, and portable JSON backups.</p>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header"><div class="card-title">Export Academic & Daily Report</div></div>
          <div class="form-group">
            <label class="form-label">Date Range Start</label>
            <input type="date" id="export-start-date" class="form-control" value="${firstDay}">
          </div>
          <div class="form-group">
            <label class="form-label">Date Range End</label>
            <input type="date" id="export-end-date" class="form-control" value="${today}">
          </div>
          <div class="form-group">
            <label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;">
              <input type="checkbox" id="export-include-meds">
              <span>Include Medication Schedule (Privacy Protected)</span>
            </label>
          </div>
          <div class="form-group">
            <label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;">
              <input type="checkbox" id="export-include-done" checked>
              <span>Include Completed Tasks</span>
            </label>
          </div>
          <div style="display:flex;gap:10px;margin-top:18px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" onclick="window.app.triggerPdfExport()">Export PDF Report</button>
            <button type="button" class="btn btn-secondary" onclick="window.app.triggerDocxExport()">Download Word (.docx)</button>
          </div>
        </div>

        <div class="card">
          <div class="card-header"><div class="card-title">JSON Data Backup & Restore</div></div>
          <p style="font-size:13px;color:var(--pencil);margin-bottom:14px;">
            Download a portable JSON archive of all your tasks, events, medications, workouts, and habits.
          </p>
          <div style="margin-bottom:20px;">
            <button type="button" class="btn btn-secondary" onclick="window.exportManager.downloadJsonBackup()">Download JSON Backup</button>
          </div>
          <div style="border-top:1px solid var(--stone-light);padding-top:14px;">
            <label class="form-label">Restore from JSON Archive</label>
            <input type="file" id="json-restore-file" accept=".json" class="form-control" style="margin-bottom:10px;">
            <button type="button" class="btn btn-secondary btn-sm" onclick="window.exportManager.importJsonBackup(document.getElementById('json-restore-file'))">Restore Data</button>
          </div>
        </div>
      </div>
    `;
  }

  renderSettingsHTML() {
    const currTheme = this.user.theme || localStorage.getItem('slp_theme') || 'light';
    const currAccent = this.user.accent_color || localStorage.getItem('slp_accent') || 'ember';
    const currDensity = this.user.ui_density || localStorage.getItem('slp_density') || 'comfortable';
    const currReduced = Number(this.user.reduced_motion || 0) === 1;
    const accents = [
      { id: 'ember', label: 'Ember', hex: '#e34432' },
      { id: 'indigo', label: 'Indigo', hex: '#4f46e5' },
      { id: 'emerald', label: 'Emerald', hex: '#059669' },
      { id: 'cobalt', label: 'Cobalt', hex: '#0284c7' },
      { id: 'amber', label: 'Amber', hex: '#d97706' },
      { id: 'violet', label: 'Violet', hex: '#7c3aed' }
    ];

    return `
      <div class="page-header">
        <div>
          <div class="page-eyebrow">Personalization & Accessibility</div>
          <h1 class="page-title">Settings & Workspace</h1>
          <p class="page-desc">Customize theme, accent colors, density, Pomodoro intervals, and accessibility preferences.</p>
        </div>
        <div>
          <button type="button" class="btn btn-secondary" onclick="window.ui.showOnboardingModal()">Launch Welcome Tour</button>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header"><div class="card-title">Appearance & Accessibility</div></div>
          <div class="form-group">
            <label class="form-label">Interface Theme</label>
            <select id="settings-theme" class="form-select" onchange="window.app.setTheme(this.value)">
              <option value="light" ${currTheme === 'light' ? 'selected' : ''}>Light (Warm Paper)</option>
              <option value="dark" ${currTheme === 'dark' ? 'selected' : ''}>Dark (Charcoal Ink)</option>
              <option value="system" ${currTheme === 'system' ? 'selected' : ''}>System Default</option>
            </select>
          </div>

          <div class="form-group">
            <label class="form-label">Accent Color</label>
            <div class="accent-swatches">
              ${accents.map(ac => `
                <button type="button" class="accent-swatch ${currAccent === ac.id ? 'active' : ''}"
                  style="--swatch:${ac.hex}" onclick="window.app.setAccent('${ac.id}'); window.app.renderCurrentView()"
                  title="${ac.label}" aria-label="Accent color ${ac.label}">
                  <span></span>
                </button>
              `).join('')}
            </div>
          </div>

          <div class="grid-2">
            <div class="form-group">
              <label class="form-label">Workspace Density</label>
              <select id="settings-density" class="form-select" onchange="window.app.setDensity(this.value)">
                <option value="comfortable" ${currDensity === 'comfortable' ? 'selected' : ''}>Comfortable</option>
                <option value="compact" ${currDensity === 'compact' ? 'selected' : ''}>Compact</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Language / اللغة</label>
              <select id="settings-lang" class="form-select" onchange="window.i18n.setLanguage(this.value)">
                <option value="en" ${window.i18n.currentLang === 'en' ? 'selected' : ''}>English (LTR)</option>
                <option value="ar" ${window.i18n.currentLang === 'ar' ? 'selected' : ''}>العربية (RTL)</option>
                <option value="fr" ${window.i18n.currentLang === 'fr' ? 'selected' : ''}>Français (LTR)</option>
              </select>
            </div>
          </div>

          <label style="display:flex;align-items:center;gap:10px;cursor:pointer;margin-top:6px;">
            <input type="checkbox" id="settings-reduced-motion" ${currReduced ? 'checked' : ''} onchange="window.app.setReducedMotion(this.checked)">
            <span style="font-size:13px;">Reduce motion & 3D animations (Accessibility)</span>
          </label>
        </div>

        <div class="card">
          <div class="card-header"><div class="card-title">Profile & Pomodoro Defaults</div></div>
          <div class="form-group">
            <label class="form-label">Display Name</label>
            <input type="text" id="settings-name" class="form-control" value="${this.esc(this.user.name)}">
          </div>
          <div class="form-group">
            <label class="form-label">Email Address</label>
            <input type="email" class="form-control" value="${this.esc(this.user.email)}" disabled>
          </div>
          <div class="grid-3">
            <div class="form-group">
              <label class="form-label">Work (min)</label>
              <input type="number" id="settings-pomo-work" class="form-control" min="5" max="90" value="${this.user.pomodoro_work || 25}">
            </div>
            <div class="form-group">
              <label class="form-label">Short Break</label>
              <input type="number" id="settings-pomo-short" class="form-control" min="1" max="30" value="${this.user.pomodoro_short || 5}">
            </div>
            <div class="form-group">
              <label class="form-label">Long Break</label>
              <input type="number" id="settings-pomo-long" class="form-control" min="5" max="45" value="${this.user.pomodoro_long || 15}">
            </div>
          </div>
          <button type="button" class="btn btn-primary" onclick="window.app.saveProfile()">Save Preferences</button>
        </div>
      </div>

      <div class="grid-2" style="margin-top:20px;">
        <div class="card">
          <div class="card-header">
            <div class="card-title">Notifications & Alarm Sound</div>
            <span class="badge ${window.reminderManager?.getNotificationPermission() === 'granted' ? 'badge-forest' : 'badge-medium'}">
              ${window.reminderManager?.getNotificationPermission() === 'granted' ? 'Enabled' : (window.reminderManager?.getNotificationPermission() === 'denied' ? 'Blocked' : 'Permission Needed')}
            </span>
          </div>
          <div class="form-group">
            <label style="display:flex;align-items:center;gap:10px;cursor:pointer;">
              <input type="checkbox" id="settings-alarm-enabled" ${(window.soundPlayer?.alarmEnabled !== false) ? 'checked' : ''} onchange="window.app.updateAlarmSettings()">
              <span style="font-size:13px;font-weight:600;">Enable alarm sound for reminders</span>
            </label>
          </div>
          <div class="grid-2">
            <div class="form-group">
              <label class="form-label" for="settings-alarm-sound">Alarm Tone</label>
              <select id="settings-alarm-sound" class="form-select" onchange="window.app.updateAlarmSettings()">
                <option value="marimba" ${(window.soundPlayer?.alarmSound || 'marimba') === 'marimba' ? 'selected' : ''}>Gentle Marimba</option>
                <option value="horizon" ${window.soundPlayer?.alarmSound === 'horizon' ? 'selected' : ''}>Warm Horizon</option>
                <option value="bell" ${window.soundPlayer?.alarmSound === 'bell' ? 'selected' : ''}>Crystal Bell</option>
                <option value="pulse" ${window.soundPlayer?.alarmSound === 'pulse' ? 'selected' : ''}>Soft Pulse</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="settings-alarm-volume">Alarm Volume (<span id="alarm-vol-label">${Math.round((window.soundPlayer?.alarmVolume ?? 0.75) * 100)}%</span>)</label>
              <input type="range" id="settings-alarm-volume" min="0" max="100" step="5" value="${Math.round((window.soundPlayer?.alarmVolume ?? 0.75) * 100)}" oninput="document.getElementById('alarm-vol-label').textContent = this.value + '%'; window.app.updateAlarmSettings()" style="width:100%;">
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
            <button type="button" class="btn btn-secondary btn-sm" onclick="window.app.testAlarmSound()">Test Alarm Sound</button>
            <button type="button" class="btn btn-ghost btn-sm" onclick="window.soundPlayer?.stopAlarm(); window.ui.toast('Alarm sound stopped', 'info')">Stop Sound</button>
            <button type="button" class="btn btn-primary btn-sm" onclick="window.app.enableNotificationsPermission()">Enable Browser Notifications</button>
          </div>
          <div class="safety-banner" style="font-size:12px;margin-bottom:0;">
            <strong>Browser Reminder Note:</strong> Reminders trigger at the exact selected date and time while the browser is running. If the browser is completely closed or the device is asleep, missed reminders are detected automatically on next launch.
          </div>
        </div>

        <div class="card">
          <div class="card-header"><div class="card-title">About Application</div></div>
          <p style="font-size:13px;color:var(--pencil);margin-bottom:10px;">
            <strong>Student Life Planner</strong> — Complete academic, health, focus, and daily life management workspace built with PHP, MySQL/SQLite, and Web Audio.
          </p>
          <div class="about-credit-box">
            <strong data-i18n="devCredit">Developed by Rahali Akram</strong>
          </div>
        </div>
      </div>
    `;
  }

  // ==========================================
  // TASK ACTIONS + UNDO / REDO
  // ==========================================

  pushUndo(entry) {
    this.undoStack.push(entry);
    if (this.undoStack.length > 25) this.undoStack.shift();
    this.redoStack = [];
  }

  async undoLastAction() {
    const entry = this.undoStack.pop();
    if (!entry) {
      window.ui.toast('Nothing to undo', 'info');
      return;
    }

    if (entry.type === 'delete_task') {
      await fetch('api/tasks.php?action=restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: entry.id })
      });
      this.redoStack.push(entry);
      window.ui.toast(`Restored "${entry.title}"`, 'success');
    } else if (entry.type === 'toggle_task') {
      await fetch('api/tasks.php?action=toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: entry.id })
      });
      this.redoStack.push(entry);
      window.ui.toast('Reverted task status', 'info');
    } else if (entry.type === 'bulk_restore') {
      await fetch('api/tasks.php?action=bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: entry.ids, bulk_action: 'restore' })
      });
      this.redoStack.push(entry);
      window.ui.toast(`Restored ${entry.ids.length} tasks`, 'success');
    }

    await this.refreshData();
    this.renderCurrentView();
  }

  async redoLastAction() {
    const entry = this.redoStack.pop();
    if (!entry) return;
    if (entry.type === 'delete_task') {
      await fetch('api/tasks.php?action=delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: entry.id })
      });
    } else if (entry.type === 'toggle_task') {
      await fetch('api/tasks.php?action=toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: entry.id })
      });
    } else if (entry.type === 'bulk_restore') {
      await fetch('api/tasks.php?action=bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: entry.ids, bulk_action: 'delete' })
      });
    }
    this.undoStack.push(entry);
    await this.refreshData();
    this.renderCurrentView();
    window.ui.toast('Action redone', 'info');
  }

  async toggleTask(id, btnEl = null) {
    const task = this.tasks.find(t => Number(t.id) === Number(id));
    try {
      const res = await fetch('api/tasks.php?action=toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      const data = await res.json();
      if (data.success) {
        this.pushUndo({ type: 'toggle_task', id, title: task?.title || 'Task' });
        if (window.reminderManager && this.user) {
          window.reminderManager.clearEntityLocal(this.user.id, 'task', id);
        }
        const prevLevel = Number(this.user?.level || 1);
        let celebrate = false;
        if (data.is_completed) {
          celebrate = !!btnEl;
          if (window.soundPlayer) window.soundPlayer.playChime();
          if (btnEl) window.ui.spawnCompletionBurst(btnEl);
          const xp = data.xp_earned || 15;
          window.ui.toast(window.i18n.t('taskDone', { n: xp }), 'success', {
            actionLabel: 'Undo',
            onAction: () => this.undoLastAction()
          });
        } else {
          window.ui.toast('Task marked pending', 'info');
        }
        const t0 = performance.now();
        await this.refreshData();
        const newLevel = Number(this.user?.level || prevLevel);
        const levelUp = data.is_completed && newLevel > prevLevel;
        if (celebrate) window.viz.celebrateTask(btnEl, { levelUp });
        if (levelUp) window.ui.toast(window.i18n.t('levelUp', { l: newLevel }), 'success');
        // Let the check-mark / strike-through animation finish before the list re-renders
        if (celebrate && !window.viz.reduced) {
          const wait = Math.max(0, 650 - (performance.now() - t0));
          await new Promise(r => setTimeout(r, wait));
        }
        this.renderCurrentView();
      }
    } catch (e) {}
  }

  async duplicateTask(id) {
    try {
      const res = await fetch('api/tasks.php?action=duplicate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      const data = await res.json();
      if (data.success) {
        await this.refreshData();
        this.renderCurrentView();
        window.ui.toast('Task duplicated', 'success');
      }
    } catch (e) {}
  }

  async deleteTask(id) {
    const task = this.tasks.find(t => Number(t.id) === Number(id));
    const ok = await window.ui.confirm({
      title: 'Delete Task',
      message: `Move "${task ? task.title : 'this task'}" to trash? You can undo right after.`,
      confirmLabel: 'Delete',
      danger: true
    });
    if (!ok) return;

    try {
      const res = await fetch('api/tasks.php?action=delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      const data = await res.json();
      if (data.success) {
        this.pushUndo({ type: 'delete_task', id, title: task?.title || 'Task' });
        if (window.reminderManager && this.user) {
          window.reminderManager.clearEntityLocal(this.user.id, 'task', id);
        }
        await this.refreshData();
        this.renderCurrentView();
        window.ui.toast(`Deleted "${task?.title || 'Task'}"`, 'info', {
          actionLabel: 'Undo',
          onAction: () => this.undoLastAction()
        });
      }
    } catch (e) {}
  }

  async toggleSubtask(subtaskId) {
    try {
      await fetch('api/tasks.php?action=subtask_toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subtask_id: subtaskId })
      });
      await this.refreshData();
      this.renderCurrentView();
    } catch (e) {}
  }

  // ==========================================
  // OTHER DOMAIN HANDLERS
  // ==========================================

  async recordMedDose(logId, status) {
    try {
      const res = await fetch('api/medications.php?action=update_status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ log_id: logId, status })
      });
      const data = await res.json();
      if (data.success) {
        if (status === 'taken' && window.soundPlayer) window.soundPlayer.playChime();
        window.ui.toast(data.message || `Status updated: ${status}`, 'success');
        await this.refreshData();
        this.renderCurrentView();
      }
    } catch (e) {}
  }

  async deleteMedication(id) {
    const med = this.medications.find(m => Number(m.id) === Number(id));
    const name = med ? med.name : 'this medication';
    const ok = await window.ui.confirm({
      title: 'Archive Medication',
      message: `Stop tracking "${name}" in your active schedule?`,
      confirmLabel: 'Archive',
      danger: true
    });
    if (!ok) return;
    await fetch('api/medications.php?action=delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    });
    if (window.reminderManager && this.user) {
      window.reminderManager.clearEntityLocal(this.user.id, 'medication', id);
    }
    await this.refreshData();
    this.renderCurrentView();
    window.ui.toast('Medication archived', 'info');
  }

  openMedModal(medId) {
    const med = this.medications.find(m => Number(m.id) === Number(medId));
    if (!med) return;
    this.editingMedId = Number(medId);
    document.getElementById('me-name').value = med.name || '';
    document.getElementById('me-dosage').value = med.dosage || '';
    document.getElementById('me-time').value = med.scheduled_time ? med.scheduled_time.substring(0, 5) : '08:00';
    document.getElementById('me-instructions').value = med.instructions || '';
    document.getElementById('me-start').value = med.start_date || '';
    document.getElementById('me-end').value = med.end_date || '';
    const err = document.getElementById('me-error');
    if (err) { err.textContent = ''; err.style.display = 'none'; }
    document.getElementById('med-editor-modal')?.classList.add('active');
    setTimeout(() => document.getElementById('me-name')?.focus(), 60);
  }

  closeMedModal() {
    document.getElementById('med-editor-modal')?.classList.remove('active');
    this.editingMedId = null;
  }

  async saveMedModal() {
    if (!this.editingMedId) return;
    const name = (document.getElementById('me-name').value || '').trim();
    const dosage = (document.getElementById('me-dosage').value || '').trim();
    const scheduled_time = document.getElementById('me-time').value;
    const instructions = (document.getElementById('me-instructions').value || '').trim();
    const start_date = document.getElementById('me-start').value;
    const end_date = document.getElementById('me-end').value;
    const setErr = (msg) => {
      const el = document.getElementById('me-error');
      if (el) { el.textContent = msg; el.style.display = msg ? 'block' : 'none'; }
    };
    if (!name || !dosage || !scheduled_time) return setErr('Name, dosage, and scheduled time are required.');
    try {
      const res = await fetch('api/medications.php?action=update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: this.editingMedId, name, dosage, scheduled_time, instructions, start_date, end_date })
      });
      const data = await res.json();
      if (!data.success) return setErr(data.error || 'Could not update medication.');
      if (window.reminderManager && this.user) {
        window.reminderManager.clearEntityLocal(this.user.id, 'medication', this.editingMedId);
      }
      this.closeMedModal();
      await this.refreshData();
      this.renderCurrentView();
      window.ui.toast('Medication updated', 'success');
    } catch (e) {
      setErr('Network error while updating medication.');
    }
  }

  async addExerciseToWorkout(workoutId) {
    const nameEl = document.getElementById(`gym-ex-name-${workoutId}`);
    const setsEl = document.getElementById(`gym-ex-sets-${workoutId}`);
    const repsEl = document.getElementById(`gym-ex-reps-${workoutId}`);
    const kgEl = document.getElementById(`gym-ex-kg-${workoutId}`);
    const name = (nameEl?.value || '').trim();
    if (!name) {
      window.ui.toast('Enter an exercise name first.', 'warning');
      return;
    }
    const res = await fetch('api/gym.php?action=add_exercise', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workout_id: workoutId,
        name,
        sets: parseInt(setsEl?.value, 10) || 3,
        reps: parseInt(repsEl?.value, 10) || 10,
        weight_kg: parseFloat(kgEl?.value) || 0
      })
    });
    const data = await res.json();
    if (data.success) {
      await this.refreshData();
      this.renderCurrentView();
      window.ui.toast('Exercise added to workout', 'success');
    }
  }

  async toggleHabit(habitId) {
    try {
      const res = await fetch('api/habits.php?action=toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ habit_id: habitId })
      });
      const data = await res.json();
      if (data.success) {
        if (data.completed) {
          if (window.soundPlayer) window.soundPlayer.playChime();
          window.ui.toast(`Habit completed! +${data.xp_earned || 10} XP`, 'success');
        }
        await this.refreshData();
        this.renderCurrentView();
      }
    } catch (e) {}
  }

  async deleteHabit(id) {
    const ok = await window.ui.confirm({ title: 'Archive Habit', message: 'Remove this habit from your daily list?', confirmLabel: 'Archive', danger: true });
    if (!ok) return;
    await fetch('api/habits.php?action=delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    });
    await this.refreshData();
    this.renderCurrentView();
    window.ui.toast('Habit archived', 'info');
  }

  async completeWorkout(workoutId) {
    try {
      const res = await fetch('api/gym.php?action=complete_workout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workout_id: workoutId })
      });
      const data = await res.json();
      if (data.success) {
        window.ui.toast(data.message, 'success');
        await this.refreshData();
        this.renderCurrentView();
      }
    } catch (e) {}
  }

  async toggleExercise(exId) {
    try {
      await fetch('api/gym.php?action=complete_exercise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ exercise_id: exId })
      });
      await this.refreshData();
      this.renderCurrentView();
    } catch (e) {}
  }

  async deleteWorkout(id) {
    const ok = await window.ui.confirm({ title: 'Delete Workout', message: 'Delete this workout session?', confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    await fetch('api/gym.php?action=delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    });
    if (window.reminderManager && this.user) {
      window.reminderManager.clearEntityLocal(this.user.id, 'gym', id);
    }
    await this.refreshData();
    this.renderCurrentView();
    window.ui.toast('Workout deleted', 'info');
  }

  async toggleStudyRoom(roomId) {
    const leaving = Number(this.joinedRoomId) === Number(roomId);
    const action = leaving ? 'leave_room' : 'join_room';
    await fetch(`api/study.php?action=${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ room_id: roomId })
    });
    this.joinedRoomId = leaving ? null : roomId;
    window.ui.toast(leaving ? 'Left study hall' : 'Joined Silent Study Hall — stay focused!', 'success');
    await this.refreshData();
    this.renderCurrentView();
  }

  async changeWilaya(wilayaId) {
    if (window.prayerManager) {
      await window.prayerManager.init(wilayaId);
      this.user.wilaya_id = wilayaId;
      const w = window.prayerManager.wilayasList[wilayaId];
      const wilayaName = w ? w.name_fr : this.user.wilaya_name;
      await fetch('api/auth.php?action=profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ wilaya_id: wilayaId, wilaya_name: wilayaName })
      });
      this.user.wilaya_name = wilayaName;
      this.renderCurrentView();
      window.ui.toast(`Prayer times updated for ${wilayaName}`, 'success');
    }
  }

  async loadAdhkarData() {
    if (window.prayerManager) {
      await window.prayerManager.fetchAdhkar();
      this.renderCurrentView();
    }
  }

  async saveSleepLog() {
    const hours = parseFloat(document.getElementById('sleep-hours-input').value) || 7.5;
    const energy = parseInt(document.getElementById('sleep-energy-input').value, 10) || 4;
    if (hours < 1 || hours > 16) {
      window.ui.toast('Please enter sleep hours between 1 and 16.', 'error');
      return;
    }
    const res = await fetch('api/life_balance.php?action=save_sleep', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hours_slept: hours, energy_level: energy })
    });
    const data = await res.json();
    if (data.success) {
      await this.refreshData();
      this.renderCurrentView();
      window.ui.toast('Sleep & energy log saved!', 'success');
    }
  }

  async saveProfile() {
    const name = (document.getElementById('settings-name').value || '').trim();
    if (!name) {
      window.ui.toast('Display name cannot be empty.', 'error');
      return;
    }
    const theme = document.getElementById('settings-theme').value;
    const language = document.getElementById('settings-lang').value;
    const accent_color = localStorage.getItem('slp_accent') || 'ember';
    const ui_density = document.getElementById('settings-density').value;
    const reduced_motion = document.getElementById('settings-reduced-motion').checked ? 1 : 0;
    const pomodoro_work = parseInt(document.getElementById('settings-pomo-work').value, 10) || 25;
    const pomodoro_short = parseInt(document.getElementById('settings-pomo-short').value, 10) || 5;
    const pomodoro_long = parseInt(document.getElementById('settings-pomo-long').value, 10) || 15;

    const res = await fetch('api/auth.php?action=profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name, theme, language, accent_color, ui_density, reduced_motion,
        pomodoro_work, pomodoro_short, pomodoro_long,
        alarm_enabled: window.soundPlayer?.alarmEnabled ? 1 : 0,
        alarm_sound: window.soundPlayer?.alarmSound || 'marimba',
        alarm_volume: Math.round((window.soundPlayer?.alarmVolume ?? 0.75) * 100)
      })
    });
    const data = await res.json();
    if (data.success) {
      this.user = data.user;
      this.syncUserBadge();
      if (!this.pomodoro.isRunning && this.pomodoro.phase === 'work') {
        this.setPomodoroPhase('work');
      }
      window.ui.toast('Preferences saved!', 'success');
    }
  }

  updateAlarmSettings() {
    const enabledEl = document.getElementById('settings-alarm-enabled');
    const soundEl = document.getElementById('settings-alarm-sound');
    const volEl = document.getElementById('settings-alarm-volume');
    const enabled = enabledEl ? enabledEl.checked : true;
    const sound = soundEl ? soundEl.value : 'marimba';
    const volume = volEl ? Number(volEl.value) : 75;

    if (window.soundPlayer) {
      window.soundPlayer.setAlarmPreferences({ enabled, sound, volume });
    }
    this._persistProfilePatch({
      alarm_enabled: enabled ? 1 : 0,
      alarm_sound: sound,
      alarm_volume: volume
    });
  }

  async testAlarmSound() {
    const soundEl = document.getElementById('settings-alarm-sound');
    const tone = soundEl ? soundEl.value : (window.soundPlayer?.alarmSound || 'marimba');
    if (window.soundPlayer) {
      const ok = await window.soundPlayer.testAlarm(tone);
      if (ok) window.ui.toast('Playing test alarm sound', 'info');
      else window.ui.toast('Click again to allow browser audio playback.', 'warning');
    }
  }

  async enableNotificationsPermission() {
    if (window.reminderManager) {
      await window.reminderManager.requestNotificationPermission();
      if (this.currentView === 'settings') this.renderCurrentView();
    }
  }

  _persistProfilePatch(patch) {
    if (!this.user) return;
    Object.assign(this.user, patch);
    clearTimeout(this._prefSaveTimer);
    this._prefSaveTimer = setTimeout(() => {
      fetch('api/auth.php?action=profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch)
      }).catch(() => {});
    }, 250);
  }

  // ==========================================
  // POMODORO FOCUS TIMER ENGINE
  // ==========================================

  startFocusForTask(taskId) {
    const task = this.tasks.find(t => Number(t.id) === Number(taskId));
    if (task) {
      this.pomodoro.linkedTaskId = task.id;
      this.pomodoro.subject = task.title;
    }
    this.setPomodoroPhase('work');
    this.navigate('study');
  }

  selectFocusSubject(val) {
    if (val.startsWith('task:')) {
      const id = Number(val.split(':')[1]);
      const t = this.tasks.find(x => Number(x.id) === id);
      this.pomodoro.linkedTaskId = id;
      this.pomodoro.subject = t ? t.title : 'Task Focus';
    } else {
      this.pomodoro.linkedTaskId = null;
      this.pomodoro.subject = val;
    }
  }

  setPomodoroPhase(phase) {
    clearInterval(this.pomodoro.interval);
    this.pomodoro.isRunning = false;
    this.pomodoro.endTimestamp = null;
    this.pomodoro.phase = phase;
    const workMins = Number(this.user?.pomodoro_work || 25);
    const shortMins = Number(this.user?.pomodoro_short || 5);
    const longMins = Number(this.user?.pomodoro_long || 15);
    const mins = phase === 'work' ? workMins : (phase === 'short_break' ? shortMins : longMins);
    this.pomodoro.timeLeft = mins * 60;
    this.pomodoro.totalTime = mins * 60;
    this.pomodoro.mode = phase === 'work' ? 'pomodoro_25' : 'custom';
    this.updatePomodoroDisplay();
    if (this.currentView === 'study' || this.currentView === 'dashboard') this.renderCurrentView();
  }

  setPomodoroPreset(minutes) {
    clearInterval(this.pomodoro.interval);
    this.pomodoro.isRunning = false;
    this.pomodoro.endTimestamp = null;
    this.pomodoro.phase = 'work';
    this.pomodoro.timeLeft = minutes * 60;
    this.pomodoro.totalTime = minutes * 60;
    this.pomodoro.mode = minutes === 50 ? 'pomodoro_50' : 'pomodoro_25';
    this.updatePomodoroDisplay();
    if (this.currentView === 'study' || this.currentView === 'dashboard') this.renderCurrentView();
  }

  _tickPomodoro() {
    if (!this.pomodoro.isRunning || !this.pomodoro.endTimestamp) return;
    const remaining = Math.max(0, Math.ceil((this.pomodoro.endTimestamp - Date.now()) / 1000));
    this.pomodoro.timeLeft = remaining;
    this.updatePomodoroDisplay();
    if (remaining <= 0) {
      this.handlePomodoroComplete();
    }
  }

  togglePomodoro() {
    if (this.pomodoro.isRunning) {
      this._tickPomodoro();
      clearInterval(this.pomodoro.interval);
      this.pomodoro.isRunning = false;
      this.pomodoro.endTimestamp = null;
      if (window.soundPlayer) window.soundPlayer.stop();
      window.ui.toast('Timer paused', 'info');
    } else {
      this.pomodoro.isRunning = true;
      this.pomodoro.endTimestamp = Date.now() + (this.pomodoro.timeLeft * 1000);
      this.pomodoro.interval = setInterval(() => this._tickPomodoro(), 500);
      window.ui.toast(this.pomodoro.phase === 'work' ? 'Focus session started!' : 'Break started — rest your eyes.', 'success');
    }
    this.renderCurrentView();
  }

  async handlePomodoroComplete() {
    clearInterval(this.pomodoro.interval);
    this.pomodoro.isRunning = false;
    this.pomodoro.endTimestamp = null;
    if (window.soundPlayer) {
      window.soundPlayer.stop();
      if (window.soundPlayer.alarmEnabled) {
        window.soundPlayer.testAlarm();
      }
    }

    const wasWork = this.pomodoro.phase === 'work';
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(wasWork ? 'Focus Session Complete!' : 'Break Finished!', {
          body: wasWork ? `Completed "${this.pomodoro.subject}". Time for a break!` : 'Ready for your next focus cycle.',
          icon: 'assets/icons/icon.svg'
        });
      } catch (e) {}
    }

    if (wasWork) {
      this.pomodoro.cyclesCompleted++;
      await this.recordFocusSession();
      const nextPhase = (this.pomodoro.cyclesCompleted % 4 === 0) ? 'long_break' : 'short_break';
      window.ui.toast(`Focus complete! Starting ${nextPhase === 'long_break' ? '15m Long Break' : '5m Short Break'}.`, 'success');
      this.setPomodoroPhase(nextPhase);
    } else {
      window.ui.toast('Break finished! Ready for next Focus cycle.', 'info');
      this.setPomodoroPhase('work');
    }
  }

  skipPomodoroPhase() {
    clearInterval(this.pomodoro.interval);
    this.pomodoro.isRunning = false;
    this.pomodoro.endTimestamp = null;
    const next = this.pomodoro.phase === 'work' ? 'short_break' : 'work';
    this.setPomodoroPhase(next);
  }

  resetPomodoro() {
    clearInterval(this.pomodoro.interval);
    this.pomodoro.isRunning = false;
    this.pomodoro.endTimestamp = null;
    this.pomodoro.timeLeft = this.pomodoro.totalTime;
    if (window.soundPlayer) window.soundPlayer.stop();
    this.updatePomodoroDisplay();
    this.renderCurrentView();
  }

  updatePomodoroDisplay() {
    const formatted = this.formatMinutes(this.pomodoro.timeLeft);
    const el = document.getElementById('pomodoro-clock');
    if (el) el.textContent = formatted;
    const dashEl = document.getElementById('dash-pomodoro-clock');
    if (dashEl) dashEl.textContent = formatted;

    const arc = document.getElementById('pomodoro-progress-arc');
    if (arc && this.pomodoro.totalTime > 0) {
      const pct = (this.pomodoro.totalTime - this.pomodoro.timeLeft) / this.pomodoro.totalTime;
      const c = 2 * Math.PI * 92;
      arc.setAttribute('stroke-dashoffset', (c - pct * c).toFixed(2));
    }
  }

  formatMinutes(secs) {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  async recordFocusSession() {
    const mins = Math.max(1, Math.floor(this.pomodoro.totalTime / 60));
    try {
      await fetch('api/study.php?action=record_session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: this.pomodoro.subject,
          duration_minutes: mins,
          session_type: this.pomodoro.mode
        })
      });
      await this.refreshData();
    } catch (e) {}
  }

  // ==========================================
  // QUICK ADD MODAL (EVENTS, MEDS, WORKOUTS, HABITS, TASKS)
  // ==========================================

  openQuickAddModal(type = 'task', prefillDate = null) {
    if (type === 'task') {
      this.openTaskModal(null, prefillDate);
      return;
    }
    const modal = document.getElementById('quick-add-modal');
    const typeSelect = document.getElementById('quick-add-type');
    if (typeSelect) typeSelect.value = type;
    this.switchQuickAddFields(type);

    const d = prefillDate || this.toLocalDateStr(new Date());
    if (document.getElementById('quick-event-date')) document.getElementById('quick-event-date').value = d;
    if (document.getElementById('quick-workout-date')) document.getElementById('quick-workout-date').value = d;
    this.setQuickAddError('');
    modal?.classList.add('active');
  }

  closeQuickAddModal() {
    document.getElementById('quick-add-modal')?.classList.remove('active');
  }

  setQuickAddError(msg) {
    const el = document.getElementById('quick-add-error');
    if (el) {
      el.textContent = msg || '';
      el.style.display = msg ? 'block' : 'none';
    }
  }

  switchQuickAddFields(type) {
    document.querySelectorAll('.quick-field-group').forEach(el => el.style.display = 'none');
    document.getElementById(`quick-fields-${type}`)?.style.setProperty('display', 'block');
    this.setQuickAddError('');
  }

  async submitQuickAdd() {
    const type = document.getElementById('quick-add-type').value;
    this.setQuickAddError('');
    let resData = null;

    if (type === 'task') {
      const title = (document.getElementById('quick-task-title').value || '').trim();
      const dueDate = document.getElementById('quick-task-date').value;
      const dueTime = document.getElementById('quick-task-time')?.value || '';
      const remVal = document.getElementById('quick-task-reminder')?.value ?? '';
      const priority = document.getElementById('quick-task-priority').value;
      const category = document.getElementById('quick-task-category').value;
      if (!title) return this.setQuickAddError('Task title is required.');

      const res = await fetch('api/tasks.php?action=create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          due_date: dueDate || null,
          due_time: dueTime || null,
          reminder_minutes: remVal === '' ? null : parseInt(remVal, 10),
          priority,
          category
        })
      });
      resData = await res.json();
      if (!resData.success) return this.setQuickAddError(resData.error || 'Could not create task.');
      document.getElementById('quick-task-title').value = '';
    } else if (type === 'event') {
      const title = (document.getElementById('quick-event-title').value || '').trim();
      const date = document.getElementById('quick-event-date').value;
      const start = document.getElementById('quick-event-start').value;
      const end = document.getElementById('quick-event-end').value;
      const eventType = document.getElementById('quick-event-type').value;
      const location = (document.getElementById('quick-event-location')?.value || '').trim();
      const remVal = document.getElementById('quick-event-reminder')?.value ?? '15';
      if (!title) return this.setQuickAddError('Event title is required.');
      if (start && end && end <= start) return this.setQuickAddError('End time must be after start time.');

      const res = await fetch('api/events.php?action=create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          event_date: date,
          start_time: start,
          end_time: end,
          event_type: eventType,
          location,
          reminder_minutes: remVal === '' ? null : parseInt(remVal, 10)
        })
      });
      resData = await res.json();
      if (!resData.success) return this.setQuickAddError(resData.error || 'Could not create event.');
      document.getElementById('quick-event-title').value = '';
    } else if (type === 'med') {
      const name = (document.getElementById('quick-med-name').value || '').trim();
      const dosage = (document.getElementById('quick-med-dosage').value || '').trim();
      const time = document.getElementById('quick-med-time').value;
      const instructions = (document.getElementById('quick-med-instructions')?.value || '').trim();
      if (!name || !dosage) return this.setQuickAddError('Medication name and dosage are required.');

      const res = await fetch('api/medications.php?action=create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, dosage, scheduled_time: time, instructions })
      });
      resData = await res.json();
      if (!resData.success) return this.setQuickAddError(resData.error || 'Could not schedule medication.');
      document.getElementById('quick-med-name').value = '';
      document.getElementById('quick-med-dosage').value = '';
      if (document.getElementById('quick-med-instructions')) document.getElementById('quick-med-instructions').value = '';
    } else if (type === 'habit') {
      const title = (document.getElementById('quick-habit-title').value || '').trim();
      if (!title) return this.setQuickAddError('Habit name is required.');

      const res = await fetch('api/habits.php?action=create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title })
      });
      resData = await res.json();
      if (!resData.success) return this.setQuickAddError(resData.error || 'Could not create habit.');
      document.getElementById('quick-habit-title').value = '';
    } else if (type === 'workout') {
      const title = (document.getElementById('quick-workout-title').value || '').trim();
      const scheduled_date = document.getElementById('quick-workout-date').value;
      const scheduled_time = document.getElementById('quick-workout-time').value;
      const duration_minutes = parseInt(document.getElementById('quick-workout-duration').value, 10) || 50;
      if (!title) return this.setQuickAddError('Workout title is required.');

      const res = await fetch('api/gym.php?action=create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, scheduled_date, scheduled_time, duration_minutes })
      });
      resData = await res.json();
      if (!resData.success) return this.setQuickAddError(resData.error || 'Could not schedule workout.');
      document.getElementById('quick-workout-title').value = '';
    }

    this.closeQuickAddModal();
    await this.refreshData();
    this.renderCurrentView();
    window.ui.toast('Item added to your planner!', 'success');
  }

  // ==========================================
  // EXPORT TRIGGERS
  // ==========================================

  triggerPdfExport() {
    const s = document.getElementById('export-start-date').value;
    const e = document.getElementById('export-end-date').value;
    const meds = document.getElementById('export-include-meds').checked;
    const done = document.getElementById('export-include-done').checked;
    window.exportManager.printPdfReport(s, e, meds, done);
  }

  triggerDocxExport() {
    const s = document.getElementById('export-start-date').value;
    const e = document.getElementById('export-end-date').value;
    const meds = document.getElementById('export-include-meds').checked;
    window.exportManager.downloadWordDocx(s, e, meds);
  }

  // ==========================================
  // THEME, ACCENT, SIDEBAR & KEYBOARD SHORTCUTS
  // ==========================================

  setTheme(theme, persist = true) {
    localStorage.setItem('slp_theme', theme);
    let resolved = theme;
    if (theme === 'system') {
      resolved = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    document.documentElement.setAttribute('data-theme', resolved);
    if (this.user && persist) this._persistProfilePatch({ theme });
  }

  toggleTheme() {
    const curr = localStorage.getItem('slp_theme') || 'light';
    const next = (curr === 'dark') ? 'light' : 'dark';
    this.setTheme(next);
    if (this.currentView === 'settings') this.renderCurrentView();
    window.ui.toast(`Switched to ${next} theme`, 'info');
  }

  setAccent(accent, persist = true) {
    document.documentElement.setAttribute('data-accent', accent);
    localStorage.setItem('slp_accent', accent);
    if (this.user && persist) this._persistProfilePatch({ accent_color: accent });
  }

  setDensity(density, persist = true) {
    document.documentElement.setAttribute('data-density', density);
    localStorage.setItem('slp_density', density);
    if (this.user && persist) this._persistProfilePatch({ ui_density: density });
  }

  setReducedMotion(enabled, persist = true) {
    document.documentElement.setAttribute('data-reduced-motion', enabled ? '1' : '0');
    localStorage.setItem('slp_reduced_motion', enabled ? '1' : '0');
    if (this.user && persist) this._persistProfilePatch({ reduced_motion: enabled ? 1 : 0 });
  }

  toggleSidebar() {
    const sb = document.querySelector('.sidebar');
    if (!sb) return;
    if (window.innerWidth <= 768) {
      const open = sb.classList.toggle('mobile-open');
      document.body.classList.toggle('nav-open', open);
    } else {
      const collapsed = sb.classList.toggle('collapsed');
      localStorage.setItem('slp_sidebar_collapsed', collapsed ? '1' : '0');
    }
  }

  toggleMobileSidebar() {
    this.toggleSidebar();
  }

  toggleNotificationsMenu() {
    const menu = document.getElementById('notif-menu');
    if (!menu) return;
    menu.classList.toggle('active');
    if (menu.classList.contains('active')) {
      this.renderNotificationList();
      fetch('api/notifications.php?action=mark_read', { method: 'POST' });
      this.unreadNotifs = 0;
      this.updateNotificationBadge();
    }
  }

  renderNotificationList() {
    const container = document.getElementById('notif-menu-list');
    if (!container) return;
    const smartAlerts = this.getSmartAlerts();
    const parts = [];

    if (smartAlerts.length > 0) {
      parts.push(`<div class="notif-section-label">Smart Deadline & Health Alerts</div>`);
      smartAlerts.forEach(a => {
        parts.push(`
          <div class="notif-item notif-${a.type}" onclick="window.app.toggleNotificationsMenu(); window.app.navigate('${a.actionView}')">
            <div style="font-weight:600;font-size:13px;">${this.esc(a.title)}</div>
            <div style="font-size:12px;color:var(--pencil);">${this.esc(a.message)}</div>
          </div>
        `);
      });
    }

    if (this.notifications.length > 0) {
      parts.push(`<div class="notif-section-label">Activity Feed</div>`);
      this.notifications.slice(0, 8).forEach(n => {
        parts.push(`
          <div class="notif-item">
            <div style="font-weight:600;font-size:13px;">${this.esc(n.title)}</div>
            <div style="font-size:12px;color:var(--pencil);">${this.esc(n.message)}</div>
          </div>
        `);
      });
    }

    container.innerHTML = parts.length > 0 ? parts.join('') : '<div style="padding:18px;color:var(--pencil);text-align:center;">All caught up! No new notifications.</div>';
  }

  bindGlobalEvents() {
    // Global search live filtering
    const searchInput = document.getElementById('global-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        const query = e.target.value.trim();
        this.taskState.search = query;
        if (query && !['tasks', 'today', 'upcoming', 'completed'].includes(this.currentView)) {
          this.navigate('tasks');
        } else if (['tasks', 'today', 'upcoming', 'completed'].includes(this.currentView)) {
          this.renderCurrentView();
        }
      });
    }

    // Close notification menu when clicking outside
    document.addEventListener('click', (e) => {
      const menu = document.getElementById('notif-menu');
      const wrap = document.getElementById('notif-wrapper');
      if (menu && menu.classList.contains('active') && wrap && !wrap.contains(e.target)) {
        menu.classList.remove('active');
      }
    });

    // Sync Pomodoro timer when tab wakes up
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.pomodoro.isRunning) {
        this._tickPomodoro();
      }
    });

    // Global keyboard shortcuts (HCI Efficiency & Accessibility)
    document.addEventListener('keydown', (e) => {
      const tag = (e.target.tagName || '').toLowerCase();
      const typing = ['input', 'textarea', 'select'].includes(tag);

      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-overlay.active').forEach(m => {
          if (m.id === 'confirm-modal') window.ui.resolveConfirm(false);
          else if (m.id === 'alarm-modal') window.reminderManager?.dismissActiveAlarm();
          else if (m.id !== 'auth-modal') m.classList.remove('active');
        });
        document.getElementById('notif-menu')?.classList.remove('active');
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !typing) {
        e.preventDefault();
        this.undoLastAction();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z')) && !typing) {
        e.preventDefault();
        this.redoLastAction();
        return;
      }

      if (typing) return;

      if (e.key === '/' && searchInput) {
        e.preventDefault();
        searchInput.focus();
      } else if (e.key.toLowerCase() === 'n' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        this.openTaskModal();
      } else if (e.key === '?') {
        e.preventDefault();
        window.ui.showShortcutsModal();
      }
    });
  }
}

window.app = new StudentLifeApp();
window.addEventListener('DOMContentLoaded', () => {
  window.app.init();
});
