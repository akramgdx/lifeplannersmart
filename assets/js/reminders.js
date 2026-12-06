// ============================================================
// Student Life Planner - Exact-Time Reminder & Alarm Engine
// Handles Tasks, Events, Medications & Gym Workouts with:
//   - Local wall-clock parsing (no UTC shift bugs)
//   - Precision setTimeout for nearest reminder + 10s drift-proof poll
//   - visibilitychange / focus immediate catch-up
//   - DB + localStorage duplicate prevention across refreshes
//   - Intelligent missed-reminder recovery (without alarm spam)
//   - Snooze, quick-complete, and ServiceWorker / Web Notifications
// ============================================================

class ReminderManager {
  constructor() {
    this.deliveries = new Map(); // key -> { status, snooze_until, fired_at }
    this.missedQueue = [];
    this.activeAlarmItem = null;
    this.alarmQueue = [];
    this._nextTimeout = null;
    this._pollInterval = null;
    this._swReg = null;
    this._listenersBound = false;
    this._onTimeWindowMs = 3 * 60 * 1000;      // 3 min grace for live alarm
    this._missedMaxAgeMs = 48 * 60 * 60 * 1000; // 48 hours lookback for missed reminders
  }

  init() {
    this.registerServiceWorker();
    if (!this._listenersBound) {
      this._listenersBound = true;
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) this.checkNow();
      });
      window.addEventListener('focus', () => this.checkNow());
      document.addEventListener('slp:audio-unlocked', () => {
        // If an alarm is currently ringing silently due to autoplay block, start audio now
        if (this.activeAlarmItem && window.soundPlayer && !window.soundPlayer.isAlarmRinging) {
          window.soundPlayer.startAlarm();
          this.updateAlarmModalAudioNotice();
        }
      });
    }
    if (this._pollInterval) clearInterval(this._pollInterval);
    this._pollInterval = setInterval(() => this.checkNow(), 10000);
  }

  async registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      try {
        this._swReg = await navigator.serviceWorker.register('sw.js');
      } catch (e) {}
    }
  }

  async requestNotificationPermission() {
    if (!('Notification' in window)) {
      window.ui?.toast('Desktop notifications are not supported in this browser.', 'warning');
      return 'unsupported';
    }
    try {
      const res = await Notification.requestPermission();
      if (res === 'granted') {
        window.ui?.toast('Browser notifications enabled!', 'success');
      } else if (res === 'denied') {
        window.ui?.toast('Notifications are blocked in browser settings.', 'warning');
      }
      return res;
    } catch (e) {
      return Notification.permission || 'default';
    }
  }

  getNotificationPermission() {
    if (!('Notification' in window)) return 'unsupported';
    return Notification.permission;
  }

  /**
   * Parse 'YYYY-MM-DD' + 'HH:MM(:SS)' strictly as local wall-clock Date
   */
  parseLocalDateTime(dateStr, timeStr) {
    if (!dateStr || !timeStr) return null;
    const dParts = String(dateStr).trim().split('-').map(Number);
    const tParts = String(timeStr).trim().split(':').map(Number);
    if (dParts.length !== 3 || tParts.length < 2) return null;
    const [y, m, d] = dParts;
    const [hh, mm] = tParts;
    const ss = Number.isFinite(tParts[2]) ? tParts[2] : 0;
    if (!y || !m || !d || Number.isNaN(hh) || Number.isNaN(mm)) return null;
    const dt = new Date(y, m - 1, d, hh, mm, ss, 0);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }

  formatLocalDateTime(dt) {
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    const hh = String(dt.getHours()).padStart(2, '0');
    const mm = String(dt.getMinutes()).padStart(2, '0');
    const ss = String(dt.getSeconds()).padStart(2, '0');
    return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
  }

  _storageKey(userId) {
    return `slp_reminders_${userId || 0}`;
  }

  _loadLocalLedger(userId) {
    try {
      const raw = localStorage.getItem(this._storageKey(userId));
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  _saveLocalLedger(userId, mapObj) {
    try {
      // Prune entries older than 7 days to keep storage tiny
      const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
      const pruned = {};
      for (const [k, v] of Object.entries(mapObj)) {
        if (!v || !v.ts || v.ts >= cutoff) pruned[k] = v;
      }
      localStorage.setItem(this._storageKey(userId), JSON.stringify(pruned));
    } catch (e) {}
  }

  makeKey(entityType, entityId, scheduledFor) {
    return `${entityType}:${entityId}:${scheduledFor}`;
  }

  async syncFromServer(userId) {
    this.deliveries.clear();
    const local = this._loadLocalLedger(userId);
    for (const [k, v] of Object.entries(local)) {
      this.deliveries.set(k, v);
    }

    try {
      const res = await fetch('api/notifications.php?action=deliveries');
      const data = await res.json();
      if (data.success && Array.isArray(data.deliveries)) {
        for (const d of data.deliveries) {
          const k = this.makeKey(d.entity_type, d.entity_id, d.scheduled_for);
          this.deliveries.set(k, {
            status: d.status,
            snooze_until: d.snooze_until || null,
            fired_at: d.fired_at || null,
            ts: Date.now()
          });
        }
      }
    } catch (e) {}

    this.checkNow();
  }

  /**
   * Clear delivery ledger when an entity is updated or deleted
   */
  clearEntityLocal(userId, entityType, entityId) {
    const prefix = `${entityType}:${entityId}:`;
    for (const k of Array.from(this.deliveries.keys())) {
      if (k.startsWith(prefix)) this.deliveries.delete(k);
    }
    const local = this._loadLocalLedger(userId);
    for (const k of Object.keys(local)) {
      if (k.startsWith(prefix)) delete local[k];
    }
    this._saveLocalLedger(userId, local);
    this.missedQueue = this.missedQueue.filter(m => !(m.entityType === entityType && Number(m.entityId) === Number(entityId)));
    this.alarmQueue = this.alarmQueue.filter(m => !(m.entityType === entityType && Number(m.entityId) === Number(entityId)));
    if (this.activeAlarmItem && this.activeAlarmItem.entityType === entityType && Number(this.activeAlarmItem.entityId) === Number(entityId)) {
      this.dismissActiveAlarm(false);
    }
  }

  /**
   * Build list of all active upcoming/due reminders from current app state
   */
  collectCandidates() {
    const app = window.app;
    if (!app || !app.user) return [];

    const items = [];
    const now = new Date();
    const todayStr = app.toLocalDateStr(now);

    // 1. Tasks
    for (const t of (app.tasks || [])) {
      if (Number(t.is_completed) === 1 || Number(t.is_archived) === 1 || t.deleted_at) continue;
      if (!t.due_date || !t.due_time) continue;
      if (t.reminder_minutes === null || t.reminder_minutes === undefined || t.reminder_minutes === '') continue;

      const offsetMin = Number(t.reminder_minutes);
      if (!Number.isFinite(offsetMin) || offsetMin < 0) continue;

      const dueDt = this.parseLocalDateTime(t.due_date, t.due_time);
      if (!dueDt) continue;

      const triggerDt = new Date(dueDt.getTime() - offsetMin * 60000);
      items.push({
        entityType: 'task',
        entityId: Number(t.id),
        title: t.title,
        subtitle: offsetMin === 0
          ? `Task due now (${t.due_date} at ${t.due_time.substring(0, 5)})`
          : `Task due in ${offsetMin} min (${t.due_date} at ${t.due_time.substring(0, 5)})`,
        categoryLabel: t.category || 'Task',
        scheduledFor: this.formatLocalDateTime(triggerDt),
        triggerAtMs: triggerDt.getTime(),
        eventTimeStr: t.due_time.substring(0, 5),
        dateStr: t.due_date,
        raw: t
      });
    }

    // 2. Calendar Events
    for (const ev of (app.events || [])) {
      if (!ev.event_date || !ev.start_time) continue;
      if (ev.reminder_minutes === null || ev.reminder_minutes === undefined || ev.reminder_minutes === '') continue;

      const offsetMin = Number(ev.reminder_minutes);
      if (!Number.isFinite(offsetMin) || offsetMin < 0) continue;

      const startDt = this.parseLocalDateTime(ev.event_date, ev.start_time);
      if (!startDt) continue;

      const triggerDt = new Date(startDt.getTime() - offsetMin * 60000);
      items.push({
        entityType: 'event',
        entityId: Number(ev.id),
        title: ev.title,
        subtitle: offsetMin === 0
          ? `${ev.event_type.toUpperCase()} starting now (${ev.start_time.substring(0, 5)})${ev.location ? ' • ' + ev.location : ''}`
          : `${ev.event_type.toUpperCase()} in ${offsetMin} min (${ev.start_time.substring(0, 5)})${ev.location ? ' • ' + ev.location : ''}`,
        categoryLabel: ev.event_type || 'Event',
        scheduledFor: this.formatLocalDateTime(triggerDt),
        triggerAtMs: triggerDt.getTime(),
        eventTimeStr: ev.start_time.substring(0, 5),
        dateStr: ev.event_date,
        raw: ev
      });
    }

    // 3. Medications (today's scheduled active doses)
    for (const m of (app.medications || [])) {
      if (!m.scheduled_time || Number(m.is_active) === 0) continue;
      const status = m.today_log?.status || 'upcoming';
      if (status === 'taken' || status === 'skipped') continue;

      const medDt = this.parseLocalDateTime(todayStr, m.scheduled_time);
      if (!medDt) continue;

      items.push({
        entityType: 'medication',
        entityId: Number(m.id),
        logId: m.today_log ? Number(m.today_log.id) : null,
        title: `Medication: ${m.name}`,
        subtitle: `${m.dosage} — Scheduled at ${m.scheduled_time.substring(0, 5)}`,
        categoryLabel: 'Medication',
        scheduledFor: this.formatLocalDateTime(medDt),
        triggerAtMs: medDt.getTime(),
        eventTimeStr: m.scheduled_time.substring(0, 5),
        dateStr: todayStr,
        raw: m
      });
    }

    // 4. Gym Workouts
    for (const w of (app.workouts || [])) {
      if (w.status === 'completed' || !w.scheduled_date || !w.scheduled_time) continue;
      const offsetMin = (w.reminder_minutes !== null && w.reminder_minutes !== undefined && w.reminder_minutes !== '')
        ? Number(w.reminder_minutes)
        : 15;
      if (!Number.isFinite(offsetMin) || offsetMin < 0) continue;

      const wDt = this.parseLocalDateTime(w.scheduled_date, w.scheduled_time);
      if (!wDt) continue;

      const triggerDt = new Date(wDt.getTime() - offsetMin * 60000);
      items.push({
        entityType: 'gym',
        entityId: Number(w.id),
        title: `Workout: ${w.title}`,
        subtitle: offsetMin === 0
          ? `Workout starting now (${w.scheduled_time.substring(0, 5)})`
          : `Workout in ${offsetMin} min (${w.scheduled_time.substring(0, 5)})`,
        categoryLabel: 'Fitness',
        scheduledFor: this.formatLocalDateTime(triggerDt),
        triggerAtMs: triggerDt.getTime(),
        eventTimeStr: w.scheduled_time.substring(0, 5),
        dateStr: w.scheduled_date,
        raw: w
      });
    }

    return items;
  }

  checkNow() {
    if (this._nextTimeout) {
      clearTimeout(this._nextTimeout);
      this._nextTimeout = null;
    }

    const app = window.app;
    if (!app || !app.user) return;

    const nowMs = Date.now();
    const candidates = this.collectCandidates();
    const newMissed = [];
    let soonestFutureMs = null;

    for (const item of candidates) {
      const key = this.makeKey(item.entityType, item.entityId, item.scheduledFor);
      const record = this.deliveries.get(key);

      // Handle snoozed reminders
      if (record && record.status === 'snoozed' && record.snooze_until) {
        const [dStr, tStr] = record.snooze_until.split(' ');
        const snoozeDt = this.parseLocalDateTime(dStr, tStr);
        if (snoozeDt) {
          const snoozeMs = snoozeDt.getTime();
          if (nowMs >= snoozeMs) {
            if (nowMs - snoozeMs <= this._onTimeWindowMs) {
              this._triggerLiveReminder(item, key, true);
            } else if (nowMs - snoozeMs <= this._missedMaxAgeMs) {
              newMissed.push(item);
            }
          } else {
            if (soonestFutureMs === null || snoozeMs < soonestFutureMs) {
              soonestFutureMs = snoozeMs;
            }
          }
        }
        continue;
      }

      // Skip already fired or dismissed reminders
      if (record && (record.status === 'fired' || record.status === 'dismissed')) {
        continue;
      }

      const diffMs = nowMs - item.triggerAtMs;
      if (diffMs >= 0) {
        if (diffMs <= this._onTimeWindowMs) {
          this._triggerLiveReminder(item, key, false);
        } else if (diffMs <= this._missedMaxAgeMs) {
          newMissed.push(item);
        }
      } else {
        if (soonestFutureMs === null || item.triggerAtMs < soonestFutureMs) {
          soonestFutureMs = item.triggerAtMs;
        }
      }
    }

    // Update missed reminders queue (only items not dismissed)
    const prevCount = this.missedQueue.length;
    this.missedQueue = newMissed;
    if (this.missedQueue.length !== prevCount) {
      this._renderMissedBanner();
    }

    // Precision setTimeout for the exact next upcoming reminder (capped at 1h to avoid 32-bit overflow)
    if (soonestFutureMs !== null) {
      const delay = Math.max(50, Math.min(soonestFutureMs - Date.now(), 3600000));
      this._nextTimeout = setTimeout(() => this.checkNow(), delay);
    }
  }

  _persistDelivery(item, status, snoozeUntil = null, logNotification = false) {
    const userId = window.app?.user?.id;
    const key = this.makeKey(item.entityType, item.entityId, item.scheduledFor);
    const entry = {
      status,
      snooze_until: snoozeUntil,
      fired_at: this.formatLocalDateTime(new Date()),
      ts: Date.now()
    };
    this.deliveries.set(key, entry);

    const local = this._loadLocalLedger(userId);
    local[key] = entry;
    this._saveLocalLedger(userId, local);

    fetch('api/notifications.php?action=record_delivery', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        entity_type: item.entityType,
        entity_id: item.entityId,
        scheduled_for: item.scheduledFor,
        status,
        snooze_until: snoozeUntil,
        log_notification: logNotification ? 1 : 0,
        title: item.title,
        message: item.subtitle
      })
    }).catch(() => {});
  }

  async _triggerLiveReminder(item, key, isSnoozed = false) {
    // Mark immediately in memory & ledger before async operations to prevent race duplicates
    this._persistDelivery(item, 'fired', null, !isSnoozed);

    // 1. Show Desktop / Browser Notification
    this._showSystemNotification(item);

    // 2. Queue or display Alarm Modal + play Alarm Sound
    if (this.activeAlarmItem) {
      this.alarmQueue.push(item);
      window.ui?.toast(`Reminder: ${item.title} (${item.eventTimeStr})`, 'warning', { duration: 7000 });
    } else {
      this._showAlarmModal(item);
    }

    // 3. Refresh bell notifications feed lightly
    try {
      const nRes = await fetch('api/notifications.php?action=list');
      const nData = await nRes.json();
      if (nData.success && window.app) {
        window.app.notifications = nData.notifications;
        window.app.unreadNotifs = nData.unread_count;
        window.app.updateNotificationBadge();
      }
    } catch (e) {}
  }

  _showSystemNotification(item) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const title = `⏰ ${item.title}`;
    const opts = {
      body: item.subtitle,
      icon: 'assets/icons/icon.svg',
      badge: 'assets/icons/icon.svg',
      tag: `${item.entityType}-${item.entityId}-${item.scheduledFor}`,
      requireInteraction: true
    };
    try {
      if (this._swReg && this._swReg.showNotification) {
        this._swReg.showNotification(title, opts).catch(() => new Notification(title, opts));
      } else {
        const n = new Notification(title, opts);
        n.onclick = () => {
          window.focus();
          n.close();
        };
      }
    } catch (e) {}
  }

  async _showAlarmModal(item) {
    this.activeAlarmItem = item;
    const modal = document.getElementById('alarm-modal');
    if (!modal) return;

    document.getElementById('alarm-modal-category').textContent = item.categoryLabel.toUpperCase();
    document.getElementById('alarm-modal-title').textContent = item.title;
    document.getElementById('alarm-modal-subtitle').textContent = item.subtitle;

    const completeBtn = document.getElementById('alarm-modal-complete-btn');
    if (completeBtn) {
      if (item.entityType === 'task') {
        completeBtn.style.display = 'inline-flex';
        completeBtn.textContent = window.i18n ? window.i18n.tr('Mark Done') : 'Mark Done';
      } else if (item.entityType === 'medication' && item.logId) {
        completeBtn.style.display = 'inline-flex';
        completeBtn.textContent = window.i18n ? window.i18n.tr('Mark Taken') : 'Mark Taken';
      } else if (item.entityType === 'gym') {
        completeBtn.style.display = 'inline-flex';
        completeBtn.textContent = window.i18n ? window.i18n.tr('Complete Workout') : 'Complete Workout';
      } else {
        completeBtn.style.display = 'none';
      }
    }

    modal.classList.add('active');

    let audioStarted = false;
    if (window.soundPlayer) {
      audioStarted = await window.soundPlayer.startAlarm();
    }
    this.updateAlarmModalAudioNotice(!audioStarted && window.soundPlayer?.alarmEnabled);
  }

  updateAlarmModalAudioNotice(showBlocked = false) {
    const el = document.getElementById('alarm-autoplay-notice');
    if (!el) return;
    el.style.display = showBlocked ? 'flex' : 'none';
  }

  async enableSoundFromAlarmModal() {
    if (window.soundPlayer) {
      const ok = await window.soundPlayer.startAlarm();
      this.updateAlarmModalAudioNotice(!ok);
    }
  }

  dismissActiveAlarm(showNext = true) {
    if (window.soundPlayer) window.soundPlayer.stopAlarm();
    if (this.activeAlarmItem) {
      this._persistDelivery(this.activeAlarmItem, 'dismissed', null, false);
    }
    this.activeAlarmItem = null;
    document.getElementById('alarm-modal')?.classList.remove('active');

    if (showNext && this.alarmQueue.length > 0) {
      const next = this.alarmQueue.shift();
      setTimeout(() => this._showAlarmModal(next), 250);
    }
  }

  snoozeActiveAlarm(minutes = 5) {
    if (window.soundPlayer) window.soundPlayer.stopAlarm();
    if (this.activeAlarmItem) {
      const snoozeDt = new Date(Date.now() + minutes * 60000);
      const snoozeStr = this.formatLocalDateTime(snoozeDt);
      this._persistDelivery(this.activeAlarmItem, 'snoozed', snoozeStr, false);
      window.ui?.toast(`Snoozed "${this.activeAlarmItem.title}" for ${minutes} minutes`, 'info');
    }
    this.activeAlarmItem = null;
    document.getElementById('alarm-modal')?.classList.remove('active');

    if (this.alarmQueue.length > 0) {
      const next = this.alarmQueue.shift();
      setTimeout(() => this._showAlarmModal(next), 250);
    }
    this.checkNow();
  }

  async completeActiveAlarmItem() {
    const item = this.activeAlarmItem;
    if (!item || !window.app) return;
    this.dismissActiveAlarm(false);

    if (item.entityType === 'task') {
      await window.app.toggleTask(item.entityId);
    } else if (item.entityType === 'medication' && item.logId) {
      await window.app.recordMedDose(item.logId, 'taken');
    } else if (item.entityType === 'gym') {
      await window.app.completeWorkout(item.entityId);
    }

    if (this.alarmQueue.length > 0) {
      const next = this.alarmQueue.shift();
      setTimeout(() => this._showAlarmModal(next), 250);
    }
  }

  dismissMissedReminder(entityType, entityId, scheduledFor) {
    const item = this.missedQueue.find(
      m => m.entityType === entityType && Number(m.entityId) === Number(entityId) && m.scheduledFor === scheduledFor
    );
    if (item) {
      this._persistDelivery(item, 'dismissed', null, true);
    }
    this.missedQueue = this.missedQueue.filter(
      m => !(m.entityType === entityType && Number(m.entityId) === Number(entityId) && m.scheduledFor === scheduledFor)
    );
    this._renderMissedBanner();
  }

  dismissAllMissed() {
    for (const item of this.missedQueue) {
      this._persistDelivery(item, 'dismissed', null, true);
    }
    this.missedQueue = [];
    this._renderMissedBanner();
  }

  _renderMissedBanner() {
    const host = document.getElementById('missed-reminders-host');
    if (!host) return;
    if (!this.missedQueue.length) {
      host.innerHTML = '';
      host.style.display = 'none';
      return;
    }

    const esc = (v) => window.ui ? window.ui.esc(v) : String(v ?? '');
    host.style.display = 'block';
    host.innerHTML = `
      <div class="missed-reminders-banner" role="region" aria-label="Missed Reminders">
        <div class="missed-head">
          <div style="display:flex;align-items:center;gap:8px;font-weight:700;">
            <span>&#9200;</span>
            <span>Missed Reminders (${this.missedQueue.length})</span>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" onclick="window.reminderManager.dismissAllMissed()">Dismiss All</button>
        </div>
        <div class="missed-list">
          ${this.missedQueue.slice(0, 5).map(m => `
            <div class="missed-item">
              <div style="min-width:0;flex:1;">
                <div style="font-weight:600;font-size:13px;">${esc(m.title)}</div>
                <div style="font-size:12px;color:var(--pencil);">${esc(m.subtitle)}</div>
              </div>
              <div style="display:flex;gap:6px;flex-shrink:0;">
                ${m.entityType === 'task' ? `<button type="button" class="btn btn-primary btn-sm" onclick="window.reminderManager.dismissMissedReminder('${m.entityType}', ${m.entityId}, '${esc(m.scheduledFor)}'); window.app.toggleTask(${m.entityId})">Done</button>` : ''}
                ${m.entityType === 'medication' && m.logId ? `<button type="button" class="btn btn-primary btn-sm" onclick="window.reminderManager.dismissMissedReminder('${m.entityType}', ${m.entityId}, '${esc(m.scheduledFor)}'); window.app.recordMedDose(${m.logId}, 'taken')">Taken</button>` : ''}
                <button type="button" class="btn btn-secondary btn-sm" onclick="window.reminderManager.dismissMissedReminder('${m.entityType}', ${m.entityId}, '${esc(m.scheduledFor)}')">Dismiss</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }
}

window.reminderManager = new ReminderManager();
