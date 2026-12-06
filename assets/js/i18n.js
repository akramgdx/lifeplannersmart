// ============================================================
// Internationalization (i18n) & RTL Engine
// Arabic (RTL), English (LTR), French (LTR)
// ============================================================

const translations = {
  en: {
    orbAria:"Momentum Orbit: four progress rings for tasks, focus, streak and level", orbLegend:"Momentum metrics", orbOpen:"Open {view}",
    orbTasks:"Tasks done", orbTasksSub:"{a} of {b} tasks", orbFocus:"Focus today", orbFocusSub:"of {n}m daily goal", orbStreak:"Study streak", orbStreakSub:"days in a row (max 7)", orbLevel:"Level", orbLevelSub:"{n}/100 XP to next level",
    tipTasks:"{n} tasks completed", tipFocus:"{n} focus minutes", weeklyChartAria:"Last 7 days: tasks completed and focus minutes",
    greetMorning:"Good morning", greetAfternoon:"Good afternoon", greetEvening:"Good evening",
    heroPending0:"You're all caught up — nothing pending.", heroPending1:"You have {n} pending task", heroPendingN:"You have {n} pending tasks", heroOverdue:", including {n} overdue", heroXp:"{n} XP to reach Level {l}.",
    kpiTotalDone:"{a} of {b} total done", kpiDueToday:"{n} due today", kpiStreakLvl:"Streak {s}d · Level {l}", kpiFocusMin:"{n} min focus today",
    viewAll:"View All ({n})", nextPrayer:"Next Prayer ({city})", habitsDone:"{a} / {b} done", skipLink:"Skip to main content", levelUp:"Level up! You reached Level {l}",
    taskDone:"Task completed! +{n} XP", orbHint:"Drag to tilt · hover or tap a ring to inspect",
    appName: "Student Life Planner",
    tagline: "Academic, Health & Daily Balance",
    dashboard: "Dashboard",
    myTasks: "My Tasks",
    today: "Today",
    upcoming: "Upcoming",
    completed: "Completed",
    projects: "Projects",
    statistics: "Statistics",
    myDay: "My Day",
    tasks: "Tasks",
    calendar: "Calendar",
    timeline: "Smart Timeline",
    medications: "Medications",
    prayer: "Prayer & Adhkar",
    gym: "Gym & Fitness",
    study: "Pomodoro Focus",
    rooms: "Study Rooms",
    competition: "Leaderboard",
    habits: "Habits & Missions",
    lifeBalance: "Life Balance",
    reports: "Reports & Export",
    settings: "Settings",
    quickAdd: "New Task",
    searchPlaceholder: "Search tasks, tags, events... (Press /)",
    todayTasks: "Today's Tasks",
    highPriority: "Priority Tasks",
    nextPrayer: "Next Prayer",
    medReminders: "Medication Reminders",
    studyTime: "Study Time Today",
    gymPlan: "Today's Workout",
    habitStreak: "Habit Streak",
    level: "Level",
    xp: "XP",
    addTask: "Add Task",
    addEvent: "Add Event",
    addMed: "Add Medication",
    addWorkout: "Add Workout",
    addHabit: "Add Habit",
    critical: "Urgent",
    high: "High",
    medium: "Medium",
    low: "Low",
    save: "Save",
    cancel: "Cancel",
    delete: "Delete",
    edit: "Edit",
    duplicate: "Duplicate",
    undo: "Undo",
    redo: "Redo",
    statusTaken: "Taken",
    statusMissed: "Missed",
    statusSkipped: "Skipped",
    statusUpcoming: "Upcoming",
    statusDueNow: "Due Now",
    medSafetyWarning: "Medical Safety Notice: Never double a dose if missed. Record your actual status accurately.",
    exportPdf: "Export PDF Report",
    exportDocx: "Download Word (.docx)",
    exportJson: "Backup JSON Data",
    importJson: "Restore from JSON",
    conflictDetected: "Schedule Conflict Detected",
    startFocus: "Start Focus",
    pause: "Pause",
    resume: "Resume",
    reset: "Reset",
    soundRain: "Rain",
    soundOcean: "Ocean Waves",
    soundCafe: "White Noise",
    soundNone: "Mute",
    wilaya: "Wilaya (Algeria)",
    language: "Language",
    theme: "Theme",
    light: "Light",
    dark: "Dark",
    system: "System",
    logout: "Log Out",
    welcomeBack: "Welcome back",
    pending: "Pending",
    overdue: "Overdue",
    morningAdhkar: "Morning Adhkar",
    eveningAdhkar: "Evening Adhkar",
    groupWorkspace: "Workspace",
    groupLife: "Health & Focus",
    groupSystem: "System",
    shortcuts: "Shortcuts",
    devCredit: "Developed by Rahali Akram"
  },
  ar: {
    orbAria:"مدار الزخم: أربع حلقات تقدّم للمهام والتركيز والسلسلة والمستوى", orbLegend:"مؤشرات الزخم", orbOpen:"فتح {view}",
    orbTasks:"مهام منجزة", orbTasksSub:"{a} من {b} مهام", orbFocus:"تركيز اليوم", orbFocusSub:"من هدف {n} دقيقة", orbStreak:"سلسلة المذاكرة", orbStreakSub:"أيام متتالية (حتى 7)", orbLevel:"المستوى", orbLevelSub:"{n}/100 خبرة للمستوى التالي",
    tipTasks:"{n} مهام منجزة", tipFocus:"{n} دقيقة تركيز", weeklyChartAria:"آخر 7 أيام: المهام المنجزة ودقائق التركيز",
    greetMorning:"صباح الخير", greetAfternoon:"مساء الخير", greetEvening:"مساء الخير",
    heroPending0:"أنت على اطلاع كامل — لا شيء معلّق.", heroPending1:"لديك {n} مهمة معلّقة", heroPendingN:"لديك {n} مهام معلّقة", heroOverdue:"، منها {n} متأخرة", heroXp:"{n} خبرة للوصول إلى المستوى {l}.",
    kpiTotalDone:"{a} من {b} منجزة", kpiDueToday:"{n} مستحقة اليوم", kpiStreakLvl:"سلسلة {s} يوم · المستوى {l}", kpiFocusMin:"{n} دقيقة تركيز اليوم",
    viewAll:"عرض الكل ({n})", nextPrayer:"الصلاة القادمة ({city})", habitsDone:"\u200E{a} / {b}\u200E منجزة", skipLink:"تخطَّ إلى المحتوى الرئيسي", levelUp:"مستوى جديد! وصلت إلى المستوى {l}",
    taskDone:"تم إنجاز المهمة! +{n} خبرة", orbHint:"اسحب للإمالة · مرّر أو المس حلقة لعرض التفاصيل",
    appName: "مخطط حياة الطالب",
    tagline: "الدراسة، الصحة والتوازن اليومي",
    dashboard: "لوحة التحكم",
    myTasks: "مهامي",
    today: "اليوم",
    upcoming: "القادمة",
    completed: "المكتملة",
    projects: "المشاريع",
    statistics: "الإحصائيات",
    myDay: "يومي الذكي",
    tasks: "المهام",
    calendar: "التقويم",
    timeline: "الجدول الموحد",
    medications: "الأدوية والمواعيد",
    prayer: "الصلاة والأذكار",
    gym: "الرياضة واللياقة",
    study: "مؤقت بومودورو",
    rooms: "قاعات المذاكرة",
    competition: "التصنيف والتنافس",
    habits: "العادات اليومية",
    lifeBalance: "التوازن والراحة",
    reports: "التقارير والتصدير",
    settings: "الإعدادات",
    quickAdd: "مهمة جديدة",
    searchPlaceholder: "ابحث في المهام، الوسوم، المواعيد... (/)",
    todayTasks: "مهام اليوم",
    highPriority: "مهام ذات أولوية",
    nextPrayer: "الصلاة القادمة",
    medReminders: "تنبيهات الأدوية",
    studyTime: "وقت المذاكرة اليوم",
    gymPlan: "تمرين اليوم",
    habitStreak: "سلسلة العادات",
    level: "المستوى",
    xp: "نقاط الخبرة",
    addTask: "إضافة مهمة",
    addEvent: "إضافة موعد",
    addMed: "إضافة دواء",
    addWorkout: "إضافة تمرين",
    addHabit: "إضافة عادة",
    critical: "عاجل",
    high: "مرتفع",
    medium: "متوسط",
    low: "منخفض",
    save: "حفظ",
    cancel: "إلغاء",
    delete: "حذف",
    edit: "تعديل",
    duplicate: "تكرار",
    undo: "تراجع",
    redo: "إعادة",
    statusTaken: "تم التناول",
    statusMissed: "فائتة",
    statusSkipped: "تم التخطي",
    statusUpcoming: "قادمة",
    statusDueNow: "حان موعدها",
    medSafetyWarning: "تنبيه طبي: لا تضاعف الجرعة أبداً في حال نسيانها. سجل حالتك بدقة.",
    exportPdf: "تصدير تقرير PDF",
    exportDocx: "تحميل مستند Word (.docx)",
    exportJson: "نسخ احتياطي JSON",
    importJson: "استعادة من ملف JSON",
    conflictDetected: "تعارض في الجدول الزمني",
    startFocus: "بدء التركيز",
    pause: "إيقاف مؤقت",
    resume: "استئناف",
    reset: "إعادة ضبط",
    soundRain: "مطر هادئ",
    soundOcean: "أمواج البحر",
    soundCafe: "ضوضاء بيضاء",
    soundNone: "صامت",
    wilaya: "الولاية (الجزائر)",
    language: "اللغة",
    theme: "المظهر",
    light: "فاتح",
    dark: "داكن",
    system: "النظام",
    logout: "تسجيل الخروج",
    welcomeBack: "مرحباً بك",
    pending: "قيد الانتظار",
    overdue: "متأخرة",
    morningAdhkar: "أذكار الصباح",
    eveningAdhkar: "أذكار المساء",
    groupWorkspace: "مساحة العمل",
    groupLife: "الصحة والتركيز",
    groupSystem: "النظام",
    shortcuts: "الاختصارات",
    devCredit: "تم التطوير بواسطة Rahali Akram"
  },
  fr: {
    orbAria:"Orbite d'élan : quatre anneaux pour tâches, focus, série et niveau", orbLegend:"Indicateurs d'élan", orbOpen:"Ouvrir {view}",
    orbTasks:"Tâches faites", orbTasksSub:"{a} sur {b} tâches", orbFocus:"Focus du jour", orbFocusSub:"sur {n} min d'objectif", orbStreak:"Série d'étude", orbStreakSub:"jours d'affilée (max 7)", orbLevel:"Niveau", orbLevelSub:"{n}/100 XP avant le prochain niveau",
    tipTasks:"{n} tâches terminées", tipFocus:"{n} minutes de focus", weeklyChartAria:"7 derniers jours : tâches terminées et minutes de focus",
    greetMorning:"Bonjour", greetAfternoon:"Bon après-midi", greetEvening:"Bonsoir",
    heroPending0:"Tout est à jour — rien en attente.", heroPending1:"Vous avez {n} tâche en attente", heroPendingN:"Vous avez {n} tâches en attente", heroOverdue:", dont {n} en retard", heroXp:"{n} XP pour atteindre le niveau {l}.",
    kpiTotalDone:"{a} sur {b} terminées", kpiDueToday:"{n} pour aujourd'hui", kpiStreakLvl:"Série {s} j · Niveau {l}", kpiFocusMin:"{n} min de focus aujourd'hui",
    viewAll:"Tout voir ({n})", nextPrayer:"Prochaine prière ({city})", habitsDone:"{a} / {b} faites", skipLink:"Aller au contenu principal", levelUp:"Niveau supérieur ! Vous êtes niveau {l}",
    taskDone:"Tâche terminée ! +{n} XP", orbHint:"Glissez pour incliner · survolez ou touchez un anneau",
    appName: "Student Life Planner",
    tagline: "Études, Santé et Équilibre Quotidien",
    dashboard: "Tableau de Bord",
    myTasks: "Mes Tâches",
    today: "Aujourd'hui",
    upcoming: "À venir",
    completed: "Terminées",
    projects: "Projets",
    statistics: "Statistiques",
    myDay: "Ma Journée",
    tasks: "Tâches",
    calendar: "Calendrier",
    timeline: "Chronologie",
    medications: "Médicaments",
    prayer: "Prières & Adhkar",
    gym: "Sport & Fitness",
    study: "Focus Pomodoro",
    rooms: "Salles d'Étude",
    competition: "Classement",
    habits: "Habitudes",
    lifeBalance: "Équilibre de Vie",
    reports: "Rapports & Export",
    settings: "Paramètres",
    quickAdd: "Nouvelle Tâche",
    searchPlaceholder: "Rechercher tâches, tags, cours... (/)",
    todayTasks: "Tâches du Jour",
    highPriority: "Tâches Prioritaires",
    nextPrayer: "Prochaine Prière",
    medReminders: "Rappels Médicaments",
    studyTime: "Temps d'Étude",
    gymPlan: "Entraînement du Jour",
    habitStreak: "Série d'Habitudes",
    level: "Niveau",
    xp: "XP",
    addTask: "Ajouter Tâche",
    addEvent: "Ajouter Événement",
    addMed: "Ajouter Médicament",
    addWorkout: "Ajouter Séance",
    addHabit: "Ajouter Habitude",
    critical: "Urgent",
    high: "Haute",
    medium: "Moyenne",
    low: "Basse",
    save: "Enregistrer",
    cancel: "Annuler",
    delete: "Supprimer",
    edit: "Modifier",
    duplicate: "Dupliquer",
    undo: "Annuler l'action",
    redo: "Rétablir",
    statusTaken: "Pris",
    statusMissed: "Manqué",
    statusSkipped: "Sauté",
    statusUpcoming: "À venir",
    statusDueNow: "À prendre maintenant",
    medSafetyWarning: "Avis médical: Ne jamais doubler une dose oubliée. Notez votre statut avec précision.",
    exportPdf: "Exporter en PDF",
    exportDocx: "Télécharger Word (.docx)",
    exportJson: "Sauvegarde JSON",
    importJson: "Restaurer depuis JSON",
    conflictDetected: "Conflit d'horaire détecté",
    startFocus: "Démarrer Focus",
    pause: "Pause",
    resume: "Reprendre",
    reset: "Réinitialiser",
    soundRain: "Pluie",
    soundOcean: "Vagues de mer",
    soundCafe: "Bruit blanc",
    soundNone: "Muet",
    wilaya: "Wilaya (Algérie)",
    language: "Langue",
    theme: "Thème",
    light: "Clair",
    dark: "Sombre",
    system: "Système",
    logout: "Se déconnecter",
    welcomeBack: "Bon retour",
    pending: "En attente",
    overdue: "En retard",
    morningAdhkar: "Adhkar du Matin",
    eveningAdhkar: "Adhkar du Soir",
    groupWorkspace: "Espace de Travail",
    groupLife: "Santé & Focus",
    groupSystem: "Système",
    shortcuts: "Raccourcis",
    devCredit: "Developed by Rahali Akram"
  }
};

class I18nManager {
  constructor() {
    this.currentLang = localStorage.getItem('slp_lang') || 'en';
    this._busy = false;
    this._skip = 'script,style,textarea,.task-title,.task-desc,.tag-chip,.deadline-title,.cal-pill,.user-name,.dhikr-arabic,.subtask-row span,.modal-subtask-item span,[data-no-i18n]';
  }

  /** Key lookup with {param} interpolation. */
  t(key, params) {
    const langDict = translations[this.currentLang] || translations.en;
    let str = langDict[key] || translations.en[key] || key;
    if (params) str = str.replace(/\{(\w+)\}/g, (_, k) => (params[k] !== undefined ? params[k] : ''));
    return str;
  }

  /** Translate a literal English UI string (exact phrase, then regex pattern). Falls back to input. */
  tr(str, lang = this.currentLang) {
    if (lang === 'en' || typeof str !== 'string') return str;
    const idx = lang === 'fr' ? 0 : 1;
    const core = str.trim();
    if (!core) return str;
    const P = window.SLP_PHRASES || {};
    const hit = P[core];
    if (hit) return str.replace(core, hit[idx]);
    for (const [re, fr, ar] of (window.SLP_PATTERNS || [])) {
      const m = core.match(re);
      if (m) {
        let out = (idx === 0 ? fr : ar).replace(/\$(\d)/g, (_, n) => m[Number(n)] ?? '');
        const mon = (window.SLP_MONTHS || {})[lang];
        if (mon) out = out.replace(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\b/g, x => mon[x]);
        // Translate embedded weekday abbreviations / known phrases in captured parts
        out = out.split(' ').map(w => (P[w] ? P[w][idx] : w)).join(' ');
        return str.replace(core, out.replace(/\s+/g, ' ').trim());
      }
    }
    return str;
  }

  setLanguage(lang) {
    if (!['en', 'ar', 'fr'].includes(lang)) return;
    this.currentLang = lang;
    localStorage.setItem('slp_lang', lang);

    const html = document.documentElement;
    html.lang = lang;
    html.dir = (lang === 'ar') ? 'rtl' : 'ltr';

    const langSelect = document.getElementById('topbar-lang-select');
    if (langSelect && langSelect.value !== lang) langSelect.value = lang;

    // Persist language change to user profile when signed in
    if (window.app && window.app.user && window.app.user.language !== lang) {
      window.app.user.language = lang;
      fetch('api/auth.php?action=profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language: lang })
      }).catch(() => {});
    }

    // Only re-render once a user is loaded (prevents a crash during start-up)
    if (window.app && window.app.user && window.app.renderCurrentView) {
      window.app.renderCurrentView();
    }
    this.translateDOM();
    document.title = this.tr('Student Life Planner') + ' — ' + this.t('tagline');
  }

  _translateNode(root) {
    const attrs = ['placeholder', 'title', 'aria-label'];
    const doText = (n) => {
      if (n.parentElement && n.parentElement.closest(this._skip)) return;
      const orig = n.__en !== undefined ? n.__en : n.nodeValue;
      const out = this.currentLang === 'en' ? orig : this.tr(orig);
      if (out !== n.nodeValue) { if (n.__en === undefined) n.__en = orig; n.nodeValue = out; }
    };
    const doEl = (el) => {
      if (el.closest && el.closest(this._skip.replace('.subtask-row span,', '').replace('.modal-subtask-item span,', ''))) return;
      for (const a of attrs) {
        if (!el.hasAttribute || !el.hasAttribute(a)) continue;
        const k = 'data-en-' + a;
        const orig = el.hasAttribute(k) ? el.getAttribute(k) : el.getAttribute(a);
        const out = this.currentLang === 'en' ? orig : this.tr(orig);
        if (out !== el.getAttribute(a)) { if (!el.hasAttribute(k)) el.setAttribute(k, orig); el.setAttribute(a, out); }
      }
    };
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1) return;
    doEl(root);
    root.querySelectorAll('[placeholder],[title],[aria-label]').forEach(doEl);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n; while ((n = w.nextNode())) doText(n);
  }

  translateDOM(root = document.body) {
    // 1) key-based static markup
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = this.t(el.getAttribute('data-i18n')); });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => { el.placeholder = this.t(el.getAttribute('data-i18n-placeholder')); });
    // 2) literal-English markup generated by templates
    this._busy = true;
    try { this._translateNode(root); } finally { this._busy = false; }
    if (!this._observer && document.body) {
      this._observer = new MutationObserver((recs) => {
        if (this._busy) return;
        this._busy = true;
        try {
          for (const r of recs) {
            if (r.type === 'characterData') this._translateNode(r.target);
            else if (r.type === 'childList') r.addedNodes.forEach(n => this._translateNode(n));
            else if (r.type === 'attributes') this._translateNode(r.target);
          }
        } finally { this._busy = false; }
      });
      this._observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'title', 'aria-label'] });
    }
  }
}

window.i18n = new I18nManager();
