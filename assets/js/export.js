// ============================================================
// Reports & Export Helper (PDF Printable, Word .docx, JSON Backup)
// ============================================================

class ExportManager {
  async downloadWordDocx(startDate, endDate, includeMeds) {
    const url = `api/export.php?action=export_docx&start_date=${encodeURIComponent(startDate)}&end_date=${encodeURIComponent(endDate)}&include_medications=${includeMeds ? 1 : 0}`;
    window.location.href = url;
  }

  downloadJsonBackup() {
    window.location.href = 'api/export.php?action=export_json';
  }

  async importJsonBackup(fileInput) {
    const file = fileInput.files[0];
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);

      const res = await fetch('api/export.php?action=import_json', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed)
      });
      const data = await res.json();
      if (data.success) {
        if (window.ui) window.ui.toast(data.message, 'success'); else alert(data.message);
        if (window.app) await window.app.refreshData();
      } else {
        const msg = 'Import Error: ' + (data.error || 'Failed to import');
        if (window.ui) window.ui.toast(msg, 'error'); else alert(msg);
      }
    } catch (err) {
      const msg = 'Invalid backup file. Please select a valid JSON backup.';
      if (window.ui) window.ui.toast(msg, 'error'); else alert(msg);
    }
  }

  async printPdfReport(startDate, endDate, includeMeds, includeCompleted) {
    const url = `api/export.php?action=report_data&start_date=${encodeURIComponent(startDate)}&end_date=${encodeURIComponent(endDate)}&include_medications=${includeMeds ? 1 : 0}&include_completed=${includeCompleted ? 1 : 0}`;
    const res = await fetch(url);
    const data = await res.json();
    if (!data.success) {
      if (window.ui) window.ui.toast('Failed to generate report data.', 'error'); else alert('Failed to generate report data.');
      return;
    }

    const esc = (v) => window.ui ? window.ui.esc(v) : String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const printWin = window.open('', '_blank');
    if (!printWin) {
      if (window.ui) window.ui.toast('Please allow pop-ups to print the PDF report.', 'warning');
      return;
    }
    const isAr = (window.i18n && window.i18n.currentLang === 'ar');
    const lang = isAr ? 'ar' : 'en';
    const dir = isAr ? 'rtl' : 'ltr';

    let html = `<!DOCTYPE html>
    <html lang="${lang}" dir="${dir}">
    <head>
      <meta charset="utf-8">
      <title>Student Life Report - ${esc(data.range.start)} to ${esc(data.range.end)}</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 40px; color: #25221e; background: #fff; }
        h1 { color: #cf3520; font-size: 26px; margin-bottom: 4px; border-bottom: 2px solid #e34432; padding-bottom: 8px; }
        .meta { color: #6f6c69; font-size: 13px; margin-bottom: 24px; }
        h2 { font-size: 18px; color: #25221e; margin-top: 24px; margin-bottom: 10px; border-bottom: 1px solid #d7d6d4; padding-bottom: 4px; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 13px; }
        th, td { border: 1px solid #d7d6d4; padding: 8px 10px; text-align: left; }
        [dir="rtl"] th, [dir="rtl"] td { text-align: right; }
        th { background: #fff6f0; font-weight: 600; color: #4a4744; }
        .badge { display: inline-block; padding: 2px 6px; border-radius: 4px; font-size: 11px; font-weight: bold; background: #eee; }
        .badge-critical { background: #fee2e2; color: #b91c1c; }
        .badge-high { background: #ffedd5; color: #c2410c; }
        @media print {
          body { padding: 10px; }
          .no-print { display: none; }
        }
      </style>
    </head>
    <body>
      <div class="no-print" style="margin-bottom: 20px;">
        <button onclick="window.print()" style="padding: 10px 18px; background: #e34432; color: #fff; border: none; border-radius: 6px; font-weight: bold; cursor: pointer;">Print / Save to PDF</button>
      </div>
      <h1>Student Life Planner — Academic & Daily Report</h1>
      <div class="meta">
        <strong>Student:</strong> ${esc(data.user.name)} &bull; <strong>Wilaya:</strong> ${esc(data.user.wilaya)} &bull; <strong>Level:</strong> ${esc(data.user.level)} (${esc(data.user.xp)} XP) &bull; <strong>Date Range:</strong> ${esc(data.range.start)} to ${esc(data.range.end)}
      </div>

      <h2>1. Tasks & Academic Commitments (${data.tasks.length})</h2>
      <table>
        <thead>
          <tr>
            <th>Status</th>
            <th>Title</th>
            <th>Priority</th>
            <th>Category</th>
            <th>Due Date</th>
          </tr>
        </thead>
        <tbody>
          ${data.tasks.map(t => `
            <tr>
              <td>${Number(t.is_completed) ? '&#10003; Done' : 'Pending'}</td>
              <td><strong>${esc(t.title)}</strong><br><small style="color: #666;">${esc(t.description || '')}</small></td>
              <td><span class="badge ${t.priority === 'critical' ? 'badge-critical' : (t.priority === 'high' ? 'badge-high' : '')}">${esc((t.priority || 'medium').toUpperCase())}</span></td>
              <td>${esc(t.category)}</td>
              <td>${esc(t.due_date || 'None')} ${t.due_time ? esc(t.due_time.substring(0, 5)) : ''}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      <h2>2. Scheduled Events & Classes (${data.events.length})</h2>
      <table>
        <thead>
          <tr>
            <th>Type</th>
            <th>Title</th>
            <th>Date & Time</th>
            <th>Location</th>
          </tr>
        </thead>
        <tbody>
          ${data.events.map(e => `
            <tr>
              <td>${esc((e.event_type || 'class').toUpperCase())}</td>
              <td><strong>${esc(e.title)}</strong></td>
              <td>${esc(e.event_date)} (${esc(e.start_time.substring(0, 5))} - ${esc(e.end_time.substring(0, 5))})</td>
              <td>${esc(e.location || 'Campus')}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      <h2>3. Daily Habits & Streaks</h2>
      <table>
        <thead>
          <tr>
            <th>Habit</th>
            <th>Current Streak</th>
            <th>Best Streak</th>
          </tr>
        </thead>
        <tbody>
          ${data.habits.map(h => `
            <tr>
              <td>${esc(h.title)}</td>
              <td>${esc(h.current_streak)} days</td>
              <td>${esc(h.best_streak)} days</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;

    if (includeMeds && data.medications.length > 0) {
      html += `
        <h2>4. Prescribed Medications & Reminders (${data.medications.length})</h2>
        <table>
          <thead>
            <tr>
              <th>Medication</th>
              <th>Dosage</th>
              <th>Scheduled Time</th>
              <th>Instructions</th>
            </tr>
          </thead>
          <tbody>
            ${data.medications.map(m => `
              <tr>
                <td><strong>${esc(m.name)}</strong></td>
                <td>${esc(m.dosage)}</td>
                <td>${esc(m.scheduled_time.substring(0, 5))}</td>
                <td>${esc(m.instructions || 'Follow doctor instructions')}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
    }

    html += `
      <div style="margin-top: 40px; font-size: 11px; color: #888; text-align: center; border-top: 1px solid #ddd; padding-top: 10px;">
        Generated automatically by Student Life Planner &bull; ${esc(new Date().toLocaleString())} &bull; Developed by Rahali Akram
      </div>
    </body></html>`;

    printWin.document.write(html);
    printWin.document.close();
  }
}

window.exportManager = new ExportManager();
