// ============================================================
// Prayer Times & Adhkar Module (58 Algerian Wilayas)
// ============================================================

class PrayerManager {
  constructor() {
    this.wilayaId = 16;
    this.wilayasList = [];
    this.timings = null;
    this.nextPrayer = null;
    this.adhkarData = null;
    this.timerInterval = null;
    this.counterStates = {};
  }

  async init(wilayaId = 16) {
    this.wilayaId = wilayaId;
    await Promise.all([
      this.fetchWilayas(),
      this.fetchTimings(),
      this.fetchAdhkar()
    ]);
    this.startCountdown();
  }

  async fetchWilayas() {
    try {
      const res = await fetch('api/prayer.php?action=wilayas');
      const data = await res.json();
      if (data.success) {
        this.wilayasList = data.wilayas;
      }
    } catch (e) {
      console.error('Failed to load wilayas:', e);
    }
  }

  async fetchTimings(date = '') {
    try {
      const url = `api/prayer.php?action=timings&wilaya_id=${this.wilayaId}${date ? '&date=' + date : ''}`;
      const res = await fetch(url);
      const data = await res.json();
      if (data.success) {
        this.timings = data.timings;
        this.nextPrayer = data.next_prayer;
        return data;
      }
    } catch (e) {
      console.error('Failed to fetch prayer times:', e);
    }
    return null;
  }

  async fetchAdhkar() {
    try {
      const res = await fetch('api/prayer.php?action=adhkar');
      const data = await res.json();
      if (data.success) {
        this.adhkarData = data.adhkar;
        return data.adhkar;
      }
    } catch (e) {
      console.error('Failed to fetch adhkar:', e);
    }
    return null;
  }

  startCountdown() {
    if (this.timerInterval) clearInterval(this.timerInterval);
    this.timerInterval = setInterval(() => {
      if (!this.nextPrayer || this.nextPrayer.seconds_remaining <= 0) {
        // Refresh timings when countdown reaches 0
        this.fetchTimings();
        return;
      }
      this.nextPrayer.seconds_remaining--;
      this.updateCountdownDisplay();
    }, 1000);
  }

  formatSeconds(secs) {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  updateCountdownDisplay() {
    const el = document.getElementById('prayer-countdown');
    if (el && this.nextPrayer) {
      el.textContent = this.formatSeconds(this.nextPrayer.seconds_remaining);
    }
  }

  incrementCounter(id, max) {
    if (!this.counterStates[id]) {
      this.counterStates[id] = 0;
    }
    if (this.counterStates[id] < max) {
      this.counterStates[id]++;
      if (window.soundPlayer && window.soundPlayer.playChime && this.counterStates[id] === max) {
        window.soundPlayer.playChime();
      }
    }
    const badge = document.getElementById(`dhikr-count-${id}`);
    if (badge) {
      badge.textContent = `${this.counterStates[id]} / ${max}`;
      if (this.counterStates[id] === max) {
        badge.style.backgroundColor = 'var(--forest-subtle)';
        badge.style.borderColor = 'var(--forest)';
        badge.style.color = 'var(--forest)';
      }
    }
  }

  resetCounter(id) {
    this.counterStates[id] = 0;
    const badge = document.getElementById(`dhikr-count-${id}`);
    if (badge) {
      const max = badge.getAttribute('data-max') || 1;
      badge.textContent = `0 / ${max}`;
      badge.style.backgroundColor = '';
      badge.style.borderColor = '';
      badge.style.color = '';
    }
  }
}

window.prayerManager = new PrayerManager();
