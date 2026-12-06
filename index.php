<?php
require_once __DIR__ . '/config.php';
seedDemoDataIfEmpty();
$user = getCurrentUser();
?>
<!DOCTYPE html>
<html lang="<?= htmlspecialchars($user['language'] ?? 'en') ?>" dir="<?= ($user['language'] ?? 'en') === 'ar' ? 'rtl' : 'ltr' ?>" data-theme="<?= htmlspecialchars($user['theme'] ?? 'light') ?>" data-accent="<?= htmlspecialchars($user['accent_color'] ?? 'ember') ?>">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Student Life Planner — HCI Productivity Suite</title>

  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=Inter:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@600;700;800&family=Tajawal:wght@400;500;700&display=swap" rel="stylesheet">

  <link rel="icon" href="assets/icons/icon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="assets/css/style.css?v=4">
  <link rel="manifest" href="manifest.json">
  <meta name="theme-color" content="#e34432">
  <meta name="color-scheme" content="light dark">
</head>
<body>
<a href="#main-content-view" class="skip-link" data-i18n="skipLink">Skip to main content</a>
<div class="sidebar-scrim" onclick="window.app.toggleSidebar()" aria-hidden="true"></div>
<div class="app-container">

  <!-- Sidebar Navigation -->
  <aside class="sidebar" aria-label="Primary sidebar navigation">
    <div class="sidebar-header">
      <div class="brand">
        <div class="brand-icon" aria-hidden="true">S</div>
        <div class="brand-text">
          <div class="brand-name">Life Planner</div>
          <div class="brand-sub">Rahali Akram</div>
        </div>
      </div>
      <button type="button" class="btn btn-ghost btn-icon btn-sm sidebar-collapse-btn" onclick="window.app.toggleSidebar()" title="Collapse / Expand Sidebar" aria-label="Toggle sidebar">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"></rect><line x1="9" y1="3" x2="9" y2="21"></line></svg>
      </button>
    </div>

    <nav class="sidebar-nav" aria-label="Workspace views">
      <div class="nav-group-label" data-i18n="groupWorkspace">Workspace</div>

      <button type="button" class="nav-item active" data-view="dashboard" onclick="window.app.navigate('dashboard')" title="Dashboard">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="3" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="14" width="7" height="7" rx="1.5"></rect><rect x="3" y="14" width="7" height="7" rx="1.5"></rect></svg>
        <span class="nav-label" data-i18n="dashboard">Dashboard</span>
      </button>

      <button type="button" class="nav-item" data-view="tasks" onclick="window.app.navigate('tasks')" title="My Tasks">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M9 11l3 3L22 4"></path><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path></svg>
        <span class="nav-label" data-i18n="myTasks">My Tasks</span>
        <span id="nav-count-tasks" class="nav-badge" style="display:none;">0</span>
      </button>

      <button type="button" class="nav-item" data-view="today" onclick="window.app.navigate('today')" title="Today">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line></svg>
        <span class="nav-label" data-i18n="today">Today</span>
        <span id="nav-count-today" class="nav-badge" style="display:none;">0</span>
      </button>

      <button type="button" class="nav-item" data-view="upcoming" onclick="window.app.navigate('upcoming')" title="Upcoming">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline></svg>
        <span class="nav-label" data-i18n="upcoming">Upcoming</span>
      </button>

      <button type="button" class="nav-item" data-view="calendar" onclick="window.app.navigate('calendar')" title="Calendar">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
        <span class="nav-label" data-i18n="calendar">Calendar</span>
      </button>

      <button type="button" class="nav-item" data-view="completed" onclick="window.app.navigate('completed')" title="Completed">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
        <span class="nav-label" data-i18n="completed">Completed</span>
      </button>

      <button type="button" class="nav-item" data-view="projects" onclick="window.app.navigate('projects')" title="Projects">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>
        <span class="nav-label" data-i18n="projects">Projects</span>
      </button>

      <button type="button" class="nav-item" data-view="statistics" onclick="window.app.navigate('statistics')" title="Statistics">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>
        <span class="nav-label" data-i18n="statistics">Statistics</span>
      </button>

      <div class="nav-group-label" data-i18n="groupLife" style="margin-top:10px;">Health &amp; Focus</div>

      <button type="button" class="nav-item" data-view="my_day" onclick="window.app.navigate('my_day')" title="My Day / Timeline">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
        <span class="nav-label" data-i18n="myDay">My Day</span>
      </button>

      <button type="button" class="nav-item" data-view="study" onclick="window.app.navigate('study')" title="Pomodoro Focus">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="10"></circle><polygon points="10 8 16 12 10 16 10 8"></polygon></svg>
        <span class="nav-label" data-i18n="study">Pomodoro Focus</span>
      </button>

      <button type="button" class="nav-item" data-view="medications" onclick="window.app.navigate('medications')" title="Medications">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M12 2v20M2 12h20"></path></svg>
        <span class="nav-label" data-i18n="medications">Medications</span>
        <span class="nav-badge badge-priority">PRIORITY</span>
      </button>

      <button type="button" class="nav-item" data-view="prayer" onclick="window.app.navigate('prayer')" title="Prayer & Adhkar">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path></svg>
        <span class="nav-label" data-i18n="prayer">Prayer &amp; Adhkar</span>
      </button>

      <button type="button" class="nav-item" data-view="gym" onclick="window.app.navigate('gym')" title="Gym & Fitness">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M6 5v14M18 5v14M3 8v8M21 8v8M6 12h12"></path></svg>
        <span class="nav-label" data-i18n="gym">Gym &amp; Fitness</span>
      </button>

      <button type="button" class="nav-item" data-view="habits" onclick="window.app.navigate('habits')" title="Habits & Missions">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4"></path></svg>
        <span class="nav-label" data-i18n="habits">Habits</span>
      </button>

      <button type="button" class="nav-item" data-view="rooms" onclick="window.app.navigate('rooms')" title="Study Rooms">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path></svg>
        <span class="nav-label" data-i18n="rooms">Study Rooms</span>
      </button>

      <button type="button" class="nav-item" data-view="competition" onclick="window.app.navigate('competition')" title="Leaderboard">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
        <span class="nav-label" data-i18n="competition">Leaderboard</span>
      </button>

      <button type="button" class="nav-item" data-view="life_balance" onclick="window.app.navigate('life_balance')" title="Life Balance">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
        <span class="nav-label" data-i18n="lifeBalance">Life Balance</span>
      </button>

      <div class="nav-group-label" data-i18n="groupSystem" style="margin-top:10px;">System</div>

      <button type="button" class="nav-item" data-view="reports" onclick="window.app.navigate('reports')" title="Reports & Export">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>
        <span class="nav-label" data-i18n="reports">Reports &amp; Export</span>
      </button>

      <button type="button" class="nav-item" data-view="settings" onclick="window.app.navigate('settings')" title="Settings">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
        <span class="nav-label" data-i18n="settings">Settings</span>
      </button>
    </nav>

    <div class="sidebar-footer">
      <div id="user-avatar-initials" class="user-avatar">A</div>
      <div class="user-info">
        <div id="user-display-name" class="user-name">Akram Dev</div>
        <div id="user-xp-badge" class="user-role">Lvl 2 • 280 XP</div>
      </div>
      <button type="button" class="btn btn-ghost btn-icon btn-sm" onclick="window.app.logout()" title="Sign Out" aria-label="Sign Out">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
      </button>
    </div>
  </aside>

  <!-- Main Content Wrapper -->
  <div class="main-wrapper">
    <header class="topbar">
      <div class="topbar-left">
        <button type="button" class="btn btn-ghost btn-icon mobile-menu-btn" onclick="window.app.toggleSidebar()" aria-label="Toggle navigation menu" title="Toggle Menu">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
        </button>
        <div class="topbar-search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          <input type="search" id="global-search-input" aria-label="Search workspace" data-i18n-placeholder="searchPlaceholder" placeholder="Search tasks, tags, events... (Press /)">
        </div>
      </div>

      <div class="topbar-right">
        <div id="save-indicator" class="save-status saved" aria-live="polite">
          <span class="status-dot"></span>
          <span>Synced</span>
        </div>

        <button type="button" class="btn btn-ghost btn-icon btn-sm hide-sm" onclick="window.app.undoLastAction()" title="Undo last task action (Ctrl+Z)" aria-label="Undo">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7v6h6"></path><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"></path></svg>
        </button>

        <button type="button" class="btn btn-ghost btn-icon btn-sm hide-sm" onclick="window.ui.showShortcutsModal()" title="Keyboard Shortcuts (?)" aria-label="Keyboard shortcuts">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
        </button>

        <select id="topbar-lang-select" class="form-select lang-select" aria-label="Language selector" onchange="window.i18n.setLanguage(this.value)">
          <option value="en" <?= ($user['language'] ?? 'en') === 'en' ? 'selected' : '' ?>>EN</option>
          <option value="ar" <?= ($user['language'] ?? 'en') === 'ar' ? 'selected' : '' ?>>عربي</option>
          <option value="fr" <?= ($user['language'] ?? 'en') === 'fr' ? 'selected' : '' ?>>FR</option>
        </select>

        <button type="button" class="btn btn-ghost btn-icon" onclick="window.app.toggleTheme()" title="Toggle Light/Dark Theme" aria-label="Toggle theme">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>
        </button>

        <div id="notif-wrapper" style="position:relative;">
          <button type="button" class="btn btn-ghost btn-icon" onclick="window.app.toggleNotificationsMenu()" title="Notifications & Smart Alerts" aria-label="Notifications">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>
            <span id="notif-badge" class="badge badge-critical" style="position:absolute;top:-2px;right:-2px;padding:2px 5px;font-size:9px;display:none;">0</span>
          </button>
          <div id="notif-menu" class="notification-menu" role="region" aria-label="Notifications">
            <div style="padding:10px 14px;font-weight:700;border-bottom:1px solid var(--stone);display:flex;justify-content:space-between;align-items:center;">
              <span>Notifications</span>
              <button type="button" class="btn btn-ghost btn-sm" onclick="fetch('api/notifications.php?action=mark_read', {method:'POST'}); window.app.unreadNotifs = 0; window.app.updateNotificationBadge();">Mark read</button>
            </div>
            <div id="notif-menu-list"></div>
          </div>
        </div>

        <button type="button" class="btn btn-primary" onclick="window.app.openTaskModal()" title="Create new task (Press N)">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          <span class="hide-xs" data-i18n="quickAdd">New Task</span>
        </button>
      </div>
    </header>

    <main class="content-area" id="content-area" tabindex="-1">
      <div id="missed-reminders-host" class="container-max" style="display:none;margin-bottom:14px;"></div>
      <div id="main-content-view" class="container-max"></div>
      <footer class="app-footer container-max" role="contentinfo">
        <span data-i18n="devCredit">Developed by Rahali Akram</span>
      </footer>
    </main>

    <!-- Touch-Friendly Mobile Bottom Navigation -->
    <nav class="mobile-nav" aria-label="Mobile navigation">
      <button type="button" class="mobile-nav-btn active" data-view="dashboard" onclick="window.app.navigate('dashboard')">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
        <span>Home</span>
      </button>
      <button type="button" class="mobile-nav-btn" data-view="today" onclick="window.app.navigate('today')">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"></circle></svg>
        <span>Today</span>
      </button>
      <button type="button" class="mobile-nav-btn" onclick="window.app.openTaskModal()" aria-label="New Task">
        <div class="mobile-fab">+</div>
      </button>
      <button type="button" class="mobile-nav-btn" data-view="tasks" onclick="window.app.navigate('tasks')">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"></path></svg>
        <span>Tasks</span>
      </button>
      <button type="button" class="mobile-nav-btn" data-view="calendar" onclick="window.app.navigate('calendar')">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line></svg>
        <span>Calendar</span>
      </button>
    </nav>
  </div>
</div>

<!-- ==========================================
     TASK EDITOR MODAL (CREATE & EDIT + SUBTASKS)
     ========================================== -->
<div id="task-editor-modal" class="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="task-modal-title">
  <div class="modal-content" style="max-width:600px;">
    <div class="modal-header">
      <div id="task-modal-title" class="modal-title">Create New Task</div>
      <button type="button" class="btn btn-ghost btn-icon btn-sm" onclick="window.app.closeTaskModal()" aria-label="Close modal">&times;</button>
    </div>
    <div class="modal-body">
      <div id="te-error" class="form-error" style="display:none;" role="alert"></div>
      <div class="form-group">
        <label class="form-label" for="te-title">Task Title *</label>
        <input type="text" id="te-title" class="form-control" placeholder="e.g. Complete Algorithms Lab 4">
      </div>
      <div class="form-group">
        <label class="form-label" for="te-desc">Description</label>
        <textarea id="te-desc" class="form-control" rows="2" placeholder="Add context, links, or deliverables..."></textarea>
      </div>
      <div class="grid-3">
        <div class="form-group">
          <label class="form-label" for="te-date">Due Date</label>
          <input type="date" id="te-date" class="form-control">
        </div>
        <div class="form-group">
          <label class="form-label" for="te-time">Due Time</label>
          <input type="time" id="te-time" class="form-control">
        </div>
        <div class="form-group">
          <label class="form-label" for="te-duration">Duration (min)</label>
          <input type="number" id="te-duration" class="form-control" min="5" max="600" value="30">
        </div>
      </div>
      <div class="grid-3">
        <div class="form-group">
          <label class="form-label" for="te-priority">Priority</label>
          <select id="te-priority" class="form-select">
            <option value="critical">Urgent</option>
            <option value="high">High</option>
            <option value="medium" selected>Medium</option>
            <option value="low">Low</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label" for="te-category">Project / Category</label>
          <select id="te-category" class="form-select"></select>
        </div>
        <div class="form-group">
          <label class="form-label" for="te-reminder">Reminder</label>
          <select id="te-reminder" class="form-select">
            <option value="">None</option>
            <option value="0">At exact time</option>
            <option value="5">5 mins before</option>
            <option value="10">10 mins before</option>
            <option value="15">15 mins before</option>
            <option value="30">30 mins before</option>
            <option value="60">1 hour before</option>
            <option value="1440">1 day before</option>
          </select>
        </div>
      </div>
      <div class="grid-2">
        <div class="form-group">
          <label class="form-label" for="te-tags">Tags (comma separated)</label>
          <input type="text" id="te-tags" class="form-control" placeholder="e.g. exam, algorithms, cs">
        </div>
        <div class="form-group">
          <label class="form-label" for="te-recurrence">Repeat</label>
          <select id="te-recurrence" class="form-select">
            <option value="">Does not repeat</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Subtasks Checklist</label>
        <div style="display:flex;gap:8px;margin-bottom:8px;">
          <input type="text" id="te-subtask-input" class="form-control" placeholder="Add a subtask step..." onkeydown="if(event.key==='Enter'){event.preventDefault();window.app.addModalSubtask();}">
          <button type="button" class="btn btn-secondary btn-sm" onclick="window.app.addModalSubtask()">Add</button>
        </div>
        <div id="te-subtasks-list"></div>
      </div>
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-secondary" onclick="window.app.closeTaskModal()">Cancel</button>
      <button type="button" id="task-modal-save-btn" class="btn btn-primary" onclick="window.app.saveTaskModal()">Create Task</button>
    </div>
  </div>
</div>

<!-- ==========================================
     GLOBAL QUICK ADD MODAL (EVENTS / MEDS / GYM / HABITS)
     ========================================== -->
<div id="quick-add-modal" class="modal-overlay" role="dialog" aria-modal="true" aria-label="Quick Add Item">
  <div class="modal-content">
    <div class="modal-header">
      <div class="modal-title">Quick Add to Planner</div>
      <button type="button" class="btn btn-ghost btn-icon btn-sm" onclick="window.app.closeQuickAddModal()" aria-label="Close modal">&times;</button>
    </div>
    <div class="modal-body">
      <div id="quick-add-error" class="form-error" style="display:none;" role="alert"></div>
      <div class="form-group">
        <label class="form-label" for="quick-add-type">Item Type</label>
        <select id="quick-add-type" class="form-select" onchange="window.app.switchQuickAddFields(this.value)">
          <option value="event">Class, Exam or Calendar Event</option>
          <option value="med">Medication Reminder</option>
          <option value="workout">Gym Workout Session</option>
          <option value="habit">Daily Habit</option>
          <option value="task">Academic / Personal Task</option>
        </select>
      </div>

      <div id="quick-fields-task" class="quick-field-group" style="display:none;">
        <div class="form-group"><label class="form-label">Task Title</label><input type="text" id="quick-task-title" class="form-control"></div>
        <div class="grid-3">
          <div class="form-group"><label class="form-label">Due Date</label><input type="date" id="quick-task-date" class="form-control" value="<?= date('Y-m-d') ?>"></div>
          <div class="form-group"><label class="form-label">Due Time</label><input type="time" id="quick-task-time" class="form-control"></div>
          <div class="form-group"><label class="form-label">Reminder</label><select id="quick-task-reminder" class="form-select"><option value="">None</option><option value="0" selected>At exact time</option><option value="15">15 mins before</option><option value="30">30 mins before</option><option value="60">1 hour before</option></select></div>
        </div>
        <div class="grid-2">
          <div class="form-group"><label class="form-label">Priority</label><select id="quick-task-priority" class="form-select"><option value="critical">Urgent</option><option value="high">High</option><option value="medium" selected>Medium</option><option value="low">Low</option></select></div>
          <div class="form-group"><label class="form-label">Category</label><select id="quick-task-category" class="form-select"><option value="Academic">Academic</option><option value="Project">Project</option><option value="Personal">Personal</option><option value="Health">Health</option></select></div>
        </div>
      </div>

      <div id="quick-fields-event" class="quick-field-group" style="display:none;">
        <div class="form-group"><label class="form-label">Event / Lecture Title *</label><input type="text" id="quick-event-title" class="form-control" placeholder="e.g. Distributed Systems Lecture"></div>
        <div class="grid-3">
          <div class="form-group"><label class="form-label">Date</label><input type="date" id="quick-event-date" class="form-control" value="<?= date('Y-m-d') ?>"></div>
          <div class="form-group"><label class="form-label">Start</label><input type="time" id="quick-event-start" class="form-control" value="09:00"></div>
          <div class="form-group"><label class="form-label">End</label><input type="time" id="quick-event-end" class="form-control" value="10:30"></div>
        </div>
        <div class="grid-3">
          <div class="form-group"><label class="form-label">Event Type</label><select id="quick-event-type" class="form-select"><option value="class">Class / Lecture</option><option value="exam">Midterm / Exam</option><option value="study">Study Group</option><option value="appointment">Appointment</option><option value="other">Other</option></select></div>
          <div class="form-group"><label class="form-label">Location</label><input type="text" id="quick-event-location" class="form-control" placeholder="e.g. Amphi B"></div>
          <div class="form-group"><label class="form-label">Reminder</label><select id="quick-event-reminder" class="form-select"><option value="">None</option><option value="0">At exact time</option><option value="15" selected>15 mins before</option><option value="30">30 mins before</option><option value="60">1 hour before</option></select></div>
        </div>
      </div>

      <div id="quick-fields-med" class="quick-field-group" style="display:none;">
        <div class="form-group"><label class="form-label">Medication Name *</label><input type="text" id="quick-med-name" class="form-control" placeholder="e.g. Vitamin D3 1000 IU"></div>
        <div class="grid-2">
          <div class="form-group"><label class="form-label">Dosage *</label><input type="text" id="quick-med-dosage" class="form-control" placeholder="e.g. 1 capsule after meal"></div>
          <div class="form-group"><label class="form-label">Scheduled Time</label><input type="time" id="quick-med-time" class="form-control" value="08:00"></div>
        </div>
        <div class="form-group"><label class="form-label">Instructions</label><input type="text" id="quick-med-instructions" class="form-control" placeholder="e.g. Take with water after breakfast"></div>
      </div>

      <div id="quick-fields-workout" class="quick-field-group" style="display:none;">
        <div class="form-group"><label class="form-label">Workout Title *</label><input type="text" id="quick-workout-title" class="form-control" placeholder="e.g. Push Day & Core"></div>
        <div class="grid-3">
          <div class="form-group"><label class="form-label">Date</label><input type="date" id="quick-workout-date" class="form-control" value="<?= date('Y-m-d') ?>"></div>
          <div class="form-group"><label class="form-label">Time</label><input type="time" id="quick-workout-time" class="form-control" value="17:30"></div>
          <div class="form-group"><label class="form-label">Duration (m)</label><input type="number" id="quick-workout-duration" class="form-control" value="55"></div>
        </div>
      </div>

      <div id="quick-fields-habit" class="quick-field-group" style="display:none;">
        <div class="form-group"><label class="form-label">Habit Name *</label><input type="text" id="quick-habit-title" class="form-control" placeholder="e.g. Read 20 mins of technical book"></div>
      </div>
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-secondary" onclick="window.app.closeQuickAddModal()">Cancel</button>
      <button type="button" class="btn btn-primary" onclick="window.app.submitQuickAdd()">Create Item</button>
    </div>
  </div>
</div>

<!-- ==========================================
     NEW PROJECT MODAL
     ========================================== -->
<div id="project-modal" class="modal-overlay" role="dialog" aria-modal="true" aria-label="Create Project">
  <div class="modal-content" style="max-width:440px;">
    <div class="modal-header">
      <div class="modal-title">New Project</div>
      <button type="button" class="btn btn-ghost btn-icon btn-sm" onclick="document.getElementById('project-modal').classList.remove('active')">&times;</button>
    </div>
    <div class="modal-body">
      <div class="form-group"><label class="form-label">Project Name *</label><input type="text" id="proj-name" class="form-control" placeholder="e.g. Graduation Thesis"></div>
      <div class="form-group"><label class="form-label">Color</label><input type="color" id="proj-color" class="form-control" value="#4f46e5" style="height:40px;padding:4px;"></div>
      <div class="form-group"><label class="form-label">Description</label><input type="text" id="proj-desc" class="form-control" placeholder="Short summary of goals"></div>
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-secondary" onclick="document.getElementById('project-modal').classList.remove('active')">Cancel</button>
      <button type="button" class="btn btn-primary" onclick="window.app.saveNewProject()">Save Project</button>
    </div>
  </div>
</div>

<!-- ==========================================
     CONFIRMATION MODAL (ERROR PREVENTION)
     ========================================== -->
<div id="confirm-modal" class="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="confirm-modal-title">
  <div class="modal-content" style="max-width:420px;">
    <div class="modal-header">
      <div id="confirm-modal-title" class="modal-title">Confirm Action</div>
      <button type="button" class="btn btn-ghost btn-icon btn-sm" onclick="window.ui.resolveConfirm(false)" aria-label="Close">&times;</button>
    </div>
    <div class="modal-body">
      <p id="confirm-modal-message" style="font-size:14px;color:var(--charcoal);"></p>
    </div>
    <div class="modal-footer">
      <button type="button" id="confirm-modal-cancel" class="btn btn-secondary" onclick="window.ui.resolveConfirm(false)">Cancel</button>
      <button type="button" id="confirm-modal-ok" class="btn btn-primary" onclick="window.ui.resolveConfirm(true)">Confirm</button>
    </div>
  </div>
</div>

<!-- ==========================================
     ONBOARDING & SHORTCUTS MODALS (LEARNABILITY)
     ========================================== -->
<div id="onboarding-modal" class="modal-overlay" role="dialog" aria-modal="true" aria-label="Welcome Tour">
  <div class="modal-content" style="max-width:520px;">
    <div class="modal-header">
      <div class="modal-title">Welcome to Student Life Planner</div>
      <button type="button" class="btn btn-ghost btn-icon btn-sm" onclick="window.ui.closeOnboardingModal(true)">&times;</button>
    </div>
    <div class="modal-body">
      <div class="onboard-step"><strong>1. Smart Task Flow & Undo:</strong> Press <code>N</code> anywhere to create a task with subtasks and reminders. Accidentally deleted or completed something? Hit <strong>Undo</strong> in the toast or press <code>Ctrl+Z</code>.</div>
      <div class="onboard-step"><strong>2. Interactive 3D & Analytics:</strong> Hover or tap the Momentum Orbit on your Dashboard to inspect live completion, focus minutes, and streaks.</div>
      <div class="onboard-step"><strong>3. Pomodoro Focus & Balance:</strong> Run 25m/5m/15m focus cycles with offline Web Audio soundscapes while tracking medications, prayers, workouts, and habits.</div>
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-primary" onclick="window.ui.closeOnboardingModal(true)">Get Started</button>
    </div>
  </div>
</div>

<div id="shortcuts-modal" class="modal-overlay" role="dialog" aria-modal="true" aria-label="Keyboard Shortcuts">
  <div class="modal-content" style="max-width:440px;">
    <div class="modal-header">
      <div class="modal-title">Keyboard Shortcuts</div>
      <button type="button" class="btn btn-ghost btn-icon btn-sm" onclick="window.ui.closeShortcutsModal()">&times;</button>
    </div>
    <div class="modal-body">
      <div class="shortcut-row"><span>New Task</span><kbd>N</kbd></div>
      <div class="shortcut-row"><span>Focus Search</span><kbd>/</kbd></div>
      <div class="shortcut-row"><span>Undo Last Task Action</span><kbd>Ctrl + Z</kbd></div>
      <div class="shortcut-row"><span>Redo Action</span><kbd>Ctrl + Y</kbd></div>
      <div class="shortcut-row"><span>Close Modal / Menu</span><kbd>Esc</kbd></div>
      <div class="shortcut-row"><span>Open This Guide</span><kbd>?</kbd></div>
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-primary" onclick="window.ui.closeShortcutsModal()">Got it</button>
    </div>
  </div>
</div>

<!-- ==========================================
     EVENT EDITOR MODAL (CREATE & EDIT)
     ========================================== -->
<div id="event-editor-modal" class="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="event-modal-title">
  <div class="modal-content" style="max-width:540px;">
    <div class="modal-header">
      <div id="event-modal-title" class="modal-title">Edit Event</div>
      <button type="button" class="btn btn-ghost btn-icon btn-sm" onclick="window.app.closeEventModal()" aria-label="Close modal">&times;</button>
    </div>
    <div class="modal-body">
      <div id="ee-error" class="form-error" style="display:none;" role="alert"></div>
      <div class="form-group">
        <label class="form-label" for="ee-title">Event Title *</label>
        <input type="text" id="ee-title" class="form-control" placeholder="e.g. Distributed Systems Lecture">
      </div>
      <div class="grid-3">
        <div class="form-group">
          <label class="form-label" for="ee-date">Date *</label>
          <input type="date" id="ee-date" class="form-control">
        </div>
        <div class="form-group">
          <label class="form-label" for="ee-start">Start Time *</label>
          <input type="time" id="ee-start" class="form-control">
        </div>
        <div class="form-group">
          <label class="form-label" for="ee-end">End Time *</label>
          <input type="time" id="ee-end" class="form-control">
        </div>
      </div>
      <div class="grid-3">
        <div class="form-group">
          <label class="form-label" for="ee-type">Event Type</label>
          <select id="ee-type" class="form-select">
            <option value="class">Class / Lecture</option>
            <option value="exam">Midterm / Exam</option>
            <option value="study">Study Group</option>
            <option value="appointment">Appointment</option>
            <option value="gym">Gym</option>
            <option value="other">Other</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label" for="ee-location">Location</label>
          <input type="text" id="ee-location" class="form-control" placeholder="e.g. Amphi B">
        </div>
        <div class="form-group">
          <label class="form-label" for="ee-reminder">Reminder</label>
          <select id="ee-reminder" class="form-select">
            <option value="">None</option>
            <option value="0">At exact time</option>
            <option value="5">5 mins before</option>
            <option value="15">15 mins before</option>
            <option value="30">30 mins before</option>
            <option value="60">1 hour before</option>
          </select>
        </div>
      </div>
      <div class="form-group">
        <label class="form-label" for="ee-notes">Notes</label>
        <textarea id="ee-notes" class="form-control" rows="2" placeholder="Optional event notes..."></textarea>
      </div>
    </div>
    <div class="modal-footer">
      <button type="button" id="ee-delete-btn" class="btn btn-danger" style="margin-inline-end:auto;display:none;" onclick="window.app.deleteEditingEvent()">Delete</button>
      <button type="button" class="btn btn-secondary" onclick="window.app.closeEventModal()">Cancel</button>
      <button type="button" class="btn btn-primary" onclick="window.app.saveEventModal()">Save Event</button>
    </div>
  </div>
</div>

<!-- ==========================================
     MEDICATION EDITOR MODAL
     ========================================== -->
<div id="med-editor-modal" class="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="med-modal-title">
  <div class="modal-content" style="max-width:500px;">
    <div class="modal-header">
      <div id="med-modal-title" class="modal-title">Edit Medication</div>
      <button type="button" class="btn btn-ghost btn-icon btn-sm" onclick="window.app.closeMedModal()" aria-label="Close modal">&times;</button>
    </div>
    <div class="modal-body">
      <div id="me-error" class="form-error" style="display:none;" role="alert"></div>
      <div class="form-group">
        <label class="form-label" for="me-name">Medication Name *</label>
        <input type="text" id="me-name" class="form-control">
      </div>
      <div class="grid-2">
        <div class="form-group">
          <label class="form-label" for="me-dosage">Dosage *</label>
          <input type="text" id="me-dosage" class="form-control">
        </div>
        <div class="form-group">
          <label class="form-label" for="me-time">Scheduled Time *</label>
          <input type="time" id="me-time" class="form-control">
        </div>
      </div>
      <div class="form-group">
        <label class="form-label" for="me-instructions">Instructions</label>
        <input type="text" id="me-instructions" class="form-control" placeholder="e.g. Take with food">
      </div>
      <div class="grid-2">
        <div class="form-group">
          <label class="form-label" for="me-start">Start Date</label>
          <input type="date" id="me-start" class="form-control">
        </div>
        <div class="form-group">
          <label class="form-label" for="me-end">End Date (Optional)</label>
          <input type="date" id="me-end" class="form-control">
        </div>
      </div>
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-secondary" onclick="window.app.closeMedModal()">Cancel</button>
      <button type="button" class="btn btn-primary" onclick="window.app.saveMedModal()">Save Changes</button>
    </div>
  </div>
</div>

<!-- ==========================================
     ACTIVE ALARM RINGING MODAL
     ========================================== -->
<div id="alarm-modal" class="modal-overlay alarm-overlay" role="alertdialog" aria-modal="true" aria-labelledby="alarm-modal-title">
  <div class="modal-content alarm-card" style="max-width:460px;">
    <div class="modal-header">
      <div style="display:flex;align-items:center;gap:10px;">
        <span class="alarm-pulse-dot" aria-hidden="true"></span>
        <span id="alarm-modal-category" class="badge badge-critical">REMINDER</span>
      </div>
      <button type="button" class="btn btn-ghost btn-icon btn-sm" onclick="window.reminderManager.dismissActiveAlarm()" aria-label="Dismiss alarm">&times;</button>
    </div>
    <div class="modal-body" style="text-align:center;padding-block:26px;">
      <div class="alarm-bell-icon" aria-hidden="true">&#9200;</div>
      <h2 id="alarm-modal-title" style="font-size:20px;font-weight:800;margin:10px 0 6px;">Reminder</h2>
      <p id="alarm-modal-subtitle" style="font-size:14px;color:var(--pencil);margin-bottom:14px;"></p>
      <div id="alarm-autoplay-notice" class="safety-banner" style="display:none;align-items:center;justify-content:space-between;gap:10px;text-align:left;margin-top:10px;">
        <span style="font-size:12px;">Browser blocked automatic audio before interaction.</span>
        <button type="button" class="btn btn-primary btn-sm" onclick="window.reminderManager.enableSoundFromAlarmModal()">Play Alarm Sound</button>
      </div>
    </div>
    <div class="modal-footer" style="justify-content:center;flex-wrap:wrap;gap:8px;">
      <button type="button" id="alarm-modal-complete-btn" class="btn btn-primary" onclick="window.reminderManager.completeActiveAlarmItem()">Mark Done</button>
      <button type="button" class="btn btn-secondary" onclick="window.reminderManager.snoozeActiveAlarm(5)">Snooze 5m</button>
      <button type="button" class="btn btn-secondary" onclick="window.reminderManager.snoozeActiveAlarm(10)">Snooze 10m</button>
      <button type="button" class="btn btn-danger" onclick="window.reminderManager.dismissActiveAlarm()">Stop / Dismiss</button>
    </div>
  </div>
</div>

<!-- ==========================================
     AUTHENTICATION MODAL
     ========================================== -->
<div id="auth-modal" class="modal-overlay" role="dialog" aria-modal="true" aria-label="Sign In">
  <div class="modal-content" style="max-width:440px;">
    <div class="modal-header">
      <div class="brand">
        <div class="brand-icon">S</div>
        <div>Student Life Planner</div>
      </div>
    </div>
    <div class="modal-body">
      <p style="font-size:13px;color:var(--pencil);margin-bottom:14px;">
        Sign in to your personalized planner, or launch instant demo access.
      </p>
      <div id="auth-error-msg" class="form-error" style="display:none;" role="alert"></div>

      <button type="button" class="btn btn-primary" style="width:100%;margin-bottom:14px;" onclick="window.app.quickDemoLogin()">
        Quick Demo Sign-In (Akram Dev)
      </button>

      <div style="text-align:center;margin:12px 0;color:var(--pencil);font-size:11px;font-weight:600;letter-spacing:0.6px;">OR SIGN IN WITH EMAIL</div>

      <div class="filter-pills" style="margin-bottom:12px;">
        <button type="button" id="auth-tab-login" class="pill-btn active" onclick="window.app.switchAuthTab('login')">Sign In</button>
        <button type="button" id="auth-tab-register" class="pill-btn" onclick="window.app.switchAuthTab('register')">Register</button>
      </div>

      <div id="auth-register-fields" style="display:none;">
        <div class="form-group">
          <label class="form-label" for="auth-name">Full Name *</label>
          <input type="text" id="auth-name" class="form-control" placeholder="e.g. Sara Mansouri">
        </div>
      </div>

      <div class="form-group">
        <label class="form-label" for="auth-email">Email</label>
        <input type="email" id="auth-email" class="form-control" placeholder="demo@student.edu">
      </div>
      <div class="form-group">
        <label class="form-label" for="auth-password">Password</label>
        <input type="password" id="auth-password" class="form-control" placeholder="••••••••">
      </div>

      <div style="display:flex;gap:8px;margin-top:14px;">
        <button type="button" id="auth-submit-login" class="btn btn-primary" style="flex:1;" onclick="window.app.login(document.getElementById('auth-email').value, document.getElementById('auth-password').value)">Sign In</button>
        <button type="button" id="auth-submit-register" class="btn btn-primary" style="flex:1;display:none;" onclick="window.app.register(document.getElementById('auth-name').value, document.getElementById('auth-email').value, document.getElementById('auth-password').value, 16, 'Alger')">Create Account</button>
      </div>
    </div>
  </div>
</div>

<!-- Toast Notification Stack -->
<div id="toast-stack" class="toast-stack" aria-live="polite" aria-atomic="true"></div>

<!-- Scripts -->
<script src="assets/js/audio.js?v=4"></script>
<script src="assets/js/reminders.js?v=4"></script>
<script src="assets/js/i18n-phrases.js?v=4"></script>
<script src="assets/js/i18n.js?v=4"></script>
<script src="assets/js/viz.js?v=4"></script>
<script src="assets/js/prayer.js?v=4"></script>
<script src="assets/js/export.js?v=4"></script>
<script src="assets/js/ui.js?v=4"></script>
<script src="assets/js/app.js?v=4"></script>

</body>
</html>
