<?php
// ============================================================
// Student Life Planner - Configuration & Helpers
// ============================================================

// Error reporting for development (safe JSON response on API)
ini_set('display_errors', 0);
error_reporting(E_ALL);

// Consistent timezone for Algeria (UTC+1 year-round, avoids Europe/Berlin DST shift)
date_default_timezone_set(getenv('APP_TIMEZONE') ?: 'Africa/Algiers');

if (session_status() === PHP_SESSION_NONE) {
    $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['SERVER_PORT'] ?? '') == 443);
    session_start([
        'cookie_httponly' => true,
        'cookie_samesite' => 'Lax',
        'cookie_secure' => $isHttps,
        'cookie_lifetime' => 86400 * 30 // 30 days
    ]);
}

// Database Credentials (XAMPP defaults)
define('DB_HOST', getenv('DB_HOST') ?: '127.0.0.1');
define('DB_PORT', getenv('DB_PORT') ?: '3306');
define('DB_NAME', getenv('DB_NAME') ?: 'student_life_planner');
define('DB_USER', getenv('DB_USER') ?: 'root');
define('DB_PASS', getenv('DB_PASS') ?: '');

// Google OAuth configuration (Configure in .env or settings)
define('GOOGLE_CLIENT_ID', getenv('GOOGLE_CLIENT_ID') ?: '');
define('GOOGLE_CLIENT_SECRET', getenv('GOOGLE_CLIENT_SECRET') ?: '');
if (getenv('GOOGLE_REDIRECT_URI')) {
    define('GOOGLE_REDIRECT_URI', getenv('GOOGLE_REDIRECT_URI'));
} elseif (!empty($_SERVER['HTTP_HOST'])) {
    $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    $baseDir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/index.php')), '/');
    $baseDir = preg_replace('#/api$#', '', $baseDir);
    define('GOOGLE_REDIRECT_URI', $scheme . '://' . $_SERVER['HTTP_HOST'] . $baseDir . '/api/auth.php?action=google_callback');
} else {
    define('GOOGLE_REDIRECT_URI', 'http://localhost/TODOLIST%20UPDATE/api/auth.php?action=google_callback');
}

/**
 * SQLite compatibility layer (used ONLY when MySQL is unreachable).
 * Translates the handful of MySQL-specific constructs used by this app so the
 * local SQLite fallback behaves like the MySQL database. It is never used on a
 * normal XAMPP/MySQL setup.
 */
class SlpSqlitePDO extends PDO {
    public static function rewrite(string $sql): string {
        $sql = preg_replace('/\bINSERT\s+IGNORE\b/i', 'INSERT OR IGNORE', $sql);
        $sql = preg_replace('/DATE_SUB\(\s*CURDATE\(\)\s*,\s*INTERVAL\s+(\d+)\s+DAY\s*\)/i', "date('now','localtime','-$1 days')", $sql);
        $sql = preg_replace('/\bCURDATE\(\)/i', "date('now','localtime')", $sql);
        $sql = preg_replace('/\bNOW\(\)/i', "datetime('now','localtime')", $sql);
        $sql = preg_replace('/\bGREATEST\s*\(/i', 'MAX(', $sql);
        if (preg_match('/ON\s+DUPLICATE\s+KEY\s+UPDATE/i', $sql)) {
            $sql = preg_replace('/ON\s+DUPLICATE\s+KEY\s+UPDATE/i', 'ON CONFLICT DO UPDATE SET', $sql);
            $sql = preg_replace('/VALUES\(\s*([a-z_]+)\s*\)/i', 'excluded.$1', $sql);
        }
        return $sql;
    }
    #[\ReturnTypeWillChange]
    public function prepare(string $query, array $options = []) { return parent::prepare(self::rewrite($query), $options); }
    #[\ReturnTypeWillChange]
    public function query(string $query, ?int $fetchMode = null, ...$args) {
        $query = self::rewrite($query);
        return $fetchMode === null ? parent::query($query) : parent::query($query, $fetchMode, ...$args);
    }
    #[\ReturnTypeWillChange]
    public function exec(string $statement) { return parent::exec(self::rewrite($statement)); }
}

/** Build the SQLite schema from schema.sql (MySQL dialect) on first use. */
function slpInitSqlite(PDO $pdo): void {
    $has = $pdo->query("SELECT name FROM sqlite_master WHERE type='table' AND name='users'")->fetchColumn();
    if ($has) return;
    $sql = (string)@file_get_contents(__DIR__ . '/schema.sql');
    $sql = preg_replace('/^\s*(CREATE DATABASE|USE)\b[^;]*;/mi', '', $sql);
    $sql = preg_replace('/--[^\n]*/', '', $sql);
    $sql = preg_replace('/INT\s+AUTO_INCREMENT\s+PRIMARY\s+KEY/i', 'INTEGER PRIMARY KEY AUTOINCREMENT', $sql);
    $sql = preg_replace('/ENUM\s*\([^)]*\)/i', 'TEXT', $sql);
    $sql = preg_replace('/\bTINYINT\(1\)/i', 'INTEGER', $sql);
    $sql = preg_replace('/UNIQUE\s+KEY\s+`?\w+`?\s*\(/i', 'UNIQUE (', $sql);
    $sql = preg_replace('/,\s*INDEX\s+`?\w+`?\s*\([^)]*\)/i', '', $sql);
    $sql = preg_replace('/\)\s*ENGINE=[^;]*;/i', ');', $sql);
    foreach (array_filter(array_map('trim', explode(';', $sql))) as $stmt) {
        $pdo->exec($stmt);
    }
    $pdo->exec("CREATE TABLE IF NOT EXISTS projects (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, name TEXT NOT NULL, color TEXT DEFAULT '#e34432', icon TEXT DEFAULT 'folder', description TEXT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, UNIQUE (user_id, name), FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS reminder_deliveries (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, entity_type TEXT NOT NULL, entity_id INTEGER NOT NULL, scheduled_for TEXT NOT NULL, status TEXT DEFAULT 'fired', snooze_until TEXT NULL, fired_at TEXT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, UNIQUE (user_id, entity_type, entity_id, scheduled_for), FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)");
}

/**
 * Get PDO Database Connection
 */
function getDb() {
    static $pdo = null;
    if ($pdo === null) {
        $dsn = "mysql:host=" . DB_HOST . ";port=" . DB_PORT . ";dbname=" . DB_NAME . ";charset=utf8mb4";
        $options = [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ];
        try {
            $pdo = new PDO($dsn, DB_USER, DB_PASS, $options);
        } catch (PDOException $e) {
            // If MySQL is unavailable, use the local SQLite fallback (schema auto-created)
            $sqlitePath = getenv('SLP_SQLITE_PATH') ?: (__DIR__ . '/student_life_planner.sqlite');
            $pdo = new SlpSqlitePDO("sqlite:" . $sqlitePath, null, null, $options);
            $pdo->exec('PRAGMA foreign_keys = ON');
            slpInitSqlite($pdo);
        }
    }
    return $pdo;
}

/**
 * Return JSON response
 */
function jsonResponse($data, $statusCode = 200) {
    http_response_code($statusCode);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/**
 * Safe idempotent schema migration (preserves all existing data)
 */
function ensureSchemaUpgraded($db) {
    static $checked = false;
    if ($checked) return;
    $checked = true;

    try {
        $driver = $db->getAttribute(PDO::ATTR_DRIVER_NAME);
        if ($driver === 'mysql') {
            $userCols = $db->query("SHOW COLUMNS FROM users")->fetchAll(PDO::FETCH_COLUMN);
            $userAlters = [
                'accent_color'   => "ALTER TABLE users ADD COLUMN accent_color VARCHAR(30) DEFAULT 'ember'",
                'ui_density'     => "ALTER TABLE users ADD COLUMN ui_density VARCHAR(20) DEFAULT 'comfortable'",
                'reduced_motion' => "ALTER TABLE users ADD COLUMN reduced_motion TINYINT(1) DEFAULT 0",
                'onboarding_done'=> "ALTER TABLE users ADD COLUMN onboarding_done TINYINT(1) DEFAULT 0",
                'pomodoro_work'  => "ALTER TABLE users ADD COLUMN pomodoro_work INT DEFAULT 25",
                'pomodoro_short' => "ALTER TABLE users ADD COLUMN pomodoro_short INT DEFAULT 5",
                'pomodoro_long'  => "ALTER TABLE users ADD COLUMN pomodoro_long INT DEFAULT 15",
                'alarm_enabled'  => "ALTER TABLE users ADD COLUMN alarm_enabled TINYINT(1) DEFAULT 1",
                'alarm_sound'    => "ALTER TABLE users ADD COLUMN alarm_sound VARCHAR(30) DEFAULT 'marimba'",
                'alarm_volume'   => "ALTER TABLE users ADD COLUMN alarm_volume INT DEFAULT 75"
            ];
            foreach ($userAlters as $col => $sql) {
                if (!in_array($col, $userCols, true)) {
                    $db->exec($sql);
                }
            }

            $taskCols = $db->query("SHOW COLUMNS FROM tasks")->fetchAll(PDO::FETCH_COLUMN);
            $taskAlters = [
                'reminder_minutes' => "ALTER TABLE tasks ADD COLUMN reminder_minutes INT NULL",
                'project_id'       => "ALTER TABLE tasks ADD COLUMN project_id INT NULL",
                'deleted_at'       => "ALTER TABLE tasks ADD COLUMN deleted_at DATETIME NULL"
            ];
            foreach ($taskAlters as $col => $sql) {
                if (!in_array($col, $taskCols, true)) {
                    $db->exec($sql);
                }
            }

            $gymCols = $db->query("SHOW COLUMNS FROM gym_workouts")->fetchAll(PDO::FETCH_COLUMN);
            if (!in_array('reminder_minutes', $gymCols, true)) {
                $db->exec("ALTER TABLE gym_workouts ADD COLUMN reminder_minutes INT NULL DEFAULT 15");
            }

            $db->exec("CREATE TABLE IF NOT EXISTS projects (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                name VARCHAR(80) NOT NULL,
                color VARCHAR(30) DEFAULT '#e34432',
                icon VARCHAR(40) DEFAULT 'folder',
                description VARCHAR(255) NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE KEY uniq_user_project (user_id, name),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

            $db->exec("CREATE TABLE IF NOT EXISTS reminder_deliveries (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                entity_type VARCHAR(30) NOT NULL,
                entity_id INT NOT NULL,
                scheduled_for DATETIME NOT NULL,
                status VARCHAR(20) DEFAULT 'fired',
                snooze_until DATETIME NULL,
                fired_at DATETIME NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE KEY uniq_user_reminder (user_id, entity_type, entity_id, scheduled_for),
                INDEX idx_user_status (user_id, status),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
        } elseif ($driver === 'sqlite') {
            $userCols = array_column($db->query("PRAGMA table_info(users)")->fetchAll(), 'name');
            $sqliteUserAlters = [
                'alarm_enabled' => "ALTER TABLE users ADD COLUMN alarm_enabled INTEGER DEFAULT 1",
                'alarm_sound'   => "ALTER TABLE users ADD COLUMN alarm_sound TEXT DEFAULT 'marimba'",
                'alarm_volume'  => "ALTER TABLE users ADD COLUMN alarm_volume INTEGER DEFAULT 75"
            ];
            foreach ($sqliteUserAlters as $col => $sql) {
                if (!in_array($col, $userCols, true)) {
                    $db->exec($sql);
                }
            }
            $gymCols = array_column($db->query("PRAGMA table_info(gym_workouts)")->fetchAll(), 'name');
            if (!in_array('reminder_minutes', $gymCols, true)) {
                $db->exec("ALTER TABLE gym_workouts ADD COLUMN reminder_minutes INTEGER NULL DEFAULT 15");
            }
            $db->exec("CREATE TABLE IF NOT EXISTS reminder_deliveries (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, entity_type TEXT NOT NULL, entity_id INTEGER NOT NULL, scheduled_for TEXT NOT NULL, status TEXT DEFAULT 'fired', snooze_until TEXT NULL, fired_at TEXT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, UNIQUE (user_id, entity_type, entity_id, scheduled_for), FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)");
        }
    } catch (Exception $e) {
        // Non-fatal migration guard
    }
}

/**
 * Seed default projects for a user if none exist
 */
function ensureUserProjects($db, $userId) {
    try {
        $stmt = $db->prepare("SELECT COUNT(*) FROM projects WHERE user_id = ?");
        $stmt->execute([$userId]);
        if ((int)$stmt->fetchColumn() === 0) {
            $defaults = [
                ['Academic', '#0f66ae', 'book', 'Lectures, assignments, labs & exams'],
                ['Project',  '#6d28d9', 'layers', 'Capstone, coding & semester projects'],
                ['Personal', '#b45309', 'user', 'Daily errands, chores & personal goals'],
                ['Health',   '#446c3d', 'heart', 'Medical, fitness & wellness habits']
            ];
            $ins = $db->prepare("INSERT IGNORE INTO projects (user_id, name, color, icon, description) VALUES (?, ?, ?, ?, ?)");
            foreach ($defaults as $d) {
                $ins->execute([$userId, $d[0], $d[1], $d[2], $d[3]]);
            }
        }
    } catch (Exception $e) {}
}

/**
 * Clear stored reminder delivery records for an entity when edited/deleted
 */
function clearEntityReminderDeliveries($db, $userId, $entityType, $entityId) {
    try {
        ensureSchemaUpgraded($db);
        $stmt = $db->prepare("DELETE FROM reminder_deliveries WHERE user_id = ? AND entity_type = ? AND entity_id = ?");
        $stmt->execute([$userId, $entityType, $entityId]);
    } catch (Exception $e) {}
}

/**
 * Validate YYYY-MM-DD date and HH:MM(:SS) time strings
 */
function validateIsoDate($dateStr) {
    if ($dateStr === null || $dateStr === '') return null;
    $d = DateTime::createFromFormat('Y-m-d', $dateStr);
    return ($d && $d->format('Y-m-d') === $dateStr) ? $dateStr : false;
}

function normalizeTimeStr($timeStr) {
    if ($timeStr === null || $timeStr === '') return null;
    if (preg_match('/^(\d{2}):(\d{2})(?::(\d{2}))?$/', trim($timeStr), $m)) {
        $h = (int)$m[1]; $i = (int)$m[2]; $s = isset($m[3]) ? (int)$m[3] : 0;
        if ($h >= 0 && $h <= 23 && $i >= 0 && $i <= 59 && $s >= 0 && $s <= 59) {
            return sprintf('%02d:%02d:%02d', $h, $i, $s);
        }
    }
    return false;
}

/**
 * Get current authenticated user
 */
function getCurrentUser() {
    if (!empty($_SESSION['user_id'])) {
        $db = getDb();
        ensureSchemaUpgraded($db);
        $stmt = $db->prepare("SELECT id, name, email, avatar, wilaya_id, wilaya_name, theme, language, accent_color, ui_density, reduced_motion, onboarding_done, pomodoro_work, pomodoro_short, pomodoro_long, alarm_enabled, alarm_sound, alarm_volume, xp, level, study_streak, created_at FROM users WHERE id = ?");
        $stmt->execute([$_SESSION['user_id']]);
        $user = $stmt->fetch();
        if ($user) {
            ensureUserProjects($db, $user['id']);
            return $user;
        }
    }
    return null;
}

/**
 * Require authentication or return 401
 */
function requireAuth() {
    $user = getCurrentUser();
    if (!$user) {
        jsonResponse(['success' => false, 'error' => 'Unauthorized. Please sign in.'], 401);
    }
    return $user;
}

/**
 * Auto-Seed Sample Data for first-time use
 */
function seedDemoDataIfEmpty() {
    $db = getDb();
    $count = $db->query("SELECT COUNT(*) FROM users")->fetchColumn();
    if ($count > 0) return;
    seedDemoData();
}

/**
 * Create the demo account + sample data (only if the demo e-mail does not exist yet).
 * Existing users and their data are never touched.
 */
function seedDemoData() {
    $db = getDb();
    $exists = $db->prepare("SELECT id FROM users WHERE email = ?");
    $exists->execute(['demo@student.edu']);
    if ($exists->fetch()) return;

    // Create demo user
    $passHash = password_hash('password123', PASSWORD_BCRYPT);
    $stmt = $db->prepare("INSERT INTO users (name, email, password_hash, wilaya_id, wilaya_name, theme, language, xp, level, study_streak) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
    $stmt->execute(['Akram Dev', 'demo@student.edu', $passHash, 16, 'Alger', 'light', 'en', 280, 2, 5]);
    $userId = $db->lastInsertId();

    $today = date('Y-m-d');
    $tomorrow = date('Y-m-d', strtotime('+1 day'));
    $nextWeek = date('Y-m-d', strtotime('+6 days'));

    // Sample Tasks
    $tasks = [
        ['Algorithms & Data Structures: Finalize Assignment 3', 'Review binary search trees and submit PDF report on Moodle', $today, '14:00', 90, 'critical', 'Academic', 'algorithms,cs'],
        ['Review Linear Algebra Eigenvalues', 'Chapters 4.1 to 4.5 practice exercises for upcoming exam', $today, '16:30', 60, 'high', 'Academic', 'math,revision'],
        ['Buy Pharmacy Refill (Vitamin D3 & Allergy drops)', 'Pick up from neighborhood pharmacy after classes', $today, '18:30', 20, 'medium', 'Personal', 'health,errands'],
        ['Read Operating Systems Chapter 7: Memory Management', 'Virtual memory, paging algorithms, and page fault handling', $tomorrow, '10:00', 75, 'high', 'Academic', 'os,theory'],
        ['Weekly Room Cleanup & Laundry', 'Clean study desk, organize binders, wash sports clothes', $tomorrow, '16:00', 45, 'low', 'Personal', 'chores']
    ];
    $stmtTask = $db->prepare("INSERT INTO tasks (user_id, title, description, due_date, due_time, duration_minutes, priority, category, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
    foreach ($tasks as $t) {
        $stmtTask->execute([$userId, $t[0], $t[1], $t[2], $t[3], $t[4], $t[5], $t[6], $t[7]]);
        $taskId = $db->lastInsertId();
        if ($t[0] === 'Algorithms & Data Structures: Finalize Assignment 3') {
            $db->prepare("INSERT INTO subtasks (task_id, title, is_completed) VALUES (?, ?, ?)")->execute([$taskId, 'Implement AVL rotation test cases', 1]);
            $db->prepare("INSERT INTO subtasks (task_id, title, is_completed) VALUES (?, ?, ?)")->execute([$taskId, 'Generate complexity benchmark graphs', 1]);
            $db->prepare("INSERT INTO subtasks (task_id, title, is_completed) VALUES (?, ?, ?)")->execute([$taskId, 'Write 2-page conclusion report', 0]);
        }
    }

    // Sample Events (Classes, Exams)
    $events = [
        ['Software Engineering Lecture (Amphi C)', 'class', 'Auditorium C - Science Faculty', $today, '08:30:00', '10:00:00', 15, 'Sprint planning & architectural design patterns'],
        ['Database Systems Lab (Room 204)', 'class', 'Lab 204 Computer Science', $today, '10:15:00', '12:15:00', 15, 'PostgreSQL index optimization and transactions'],
        ['Machine Learning Midterm Exam', 'exam', 'Amphi B', $nextWeek, '09:00:00', '11:00:00', 60, 'Bring student card, calculator, blue pen'],
        ['Study Group: Cloud Computing Project', 'study', 'Library 2nd Floor Study Room 3', $tomorrow, '14:00:00', '16:00:00', 30, 'Deploying containerized microservices']
    ];
    $stmtEvent = $db->prepare("INSERT INTO events (user_id, title, event_type, location, event_date, start_time, end_time, reminder_minutes, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
    foreach ($events as $ev) {
        $stmtEvent->execute([$userId, $ev[0], $ev[1], $ev[2], $ev[3], $ev[4], $ev[5], $ev[6], $ev[7]]);
    }

    // Sample Medications
    $meds = [
        ['Vitamin D3 1000 IU', '1 softgel with breakfast', 'Take with meal for optimal absorption', '08:00:00', 'daily', $today, date('Y-m-d', strtotime('+30 days')), 'Prescribed for winter deficiency'],
        ['Omega-3 Fish Oil', '1 capsule after lunch', 'Take with full glass of water', '13:00:00', 'daily', $today, date('Y-m-d', strtotime('+60 days')), 'Cognitive & joint health'],
        ['Magnesium Glycinate 200mg', '1 tablet 30m before bedtime', 'Supports muscle relaxation and deep sleep', '22:30:00', 'daily', $today, date('Y-m-d', strtotime('+30 days')), 'Bedtime routine']
    ];
    $stmtMed = $db->prepare("INSERT INTO medications (user_id, name, dosage, instructions, scheduled_time, frequency, start_date, end_date, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
    $stmtMedLog = $db->prepare("INSERT INTO medication_logs (medication_id, user_id, scheduled_date, scheduled_time, status, recorded_at) VALUES (?, ?, ?, ?, ?, ?)");
    foreach ($meds as $m) {
        $stmtMed->execute([$userId, $m[0], $m[1], $m[2], $m[3], $m[4], $m[5], $m[6], $m[7]]);
        $medId = $db->lastInsertId();
        // Today's log
        $status = ($m[3] === '08:00:00') ? 'taken' : (($m[3] === '13:00:00') ? 'taken' : 'upcoming');
        $recordedAt = ($status === 'taken') ? date('Y-m-d H:i:s', strtotime('-2 hours')) : null;
        $stmtMedLog->execute([$medId, $userId, $today, $m[3], $status, $recordedAt]);
    }

    // Sample Gym Workout
    $stmtGym = $db->prepare("INSERT INTO gym_workouts (user_id, title, scheduled_date, scheduled_time, duration_minutes, status, notes) VALUES (?, ?, ?, ?, ?, ?, ?)");
    $stmtGym->execute([$userId, 'Upper Body Strength & Hypertrophy', $today, '17:30:00', 55, 'planned', 'Chest, Shoulders & Triceps focus']);
    $gymId = $db->lastInsertId();

    $exercises = [
        ['Incline Dumbbell Bench Press', 'Chest', 4, 10, 22.0, 90],
        ['Overhead Dumbbell Shoulder Press', 'Shoulders', 3, 12, 16.0, 90],
        ['Cable Lateral Raises', 'Side Delts', 4, 15, 7.5, 60],
        ['Tricep Rope Pushdowns', 'Triceps', 3, 12, 20.0, 60]
    ];
    $stmtEx = $db->prepare("INSERT INTO gym_exercises (workout_id, name, target_muscle, sets, reps, weight_kg, rest_seconds) VALUES (?, ?, ?, ?, ?, ?, ?)");
    foreach ($exercises as $ex) {
        $stmtEx->execute([$gymId, $ex[0], $ex[1], $ex[2], $ex[3], $ex[4], $ex[5]]);
    }

    // Sample Focus Sessions
    $focus = [
        ['Algorithms & BST', 50, 'pomodoro_50', 50, $today, 'Completed AVL balancing code'],
        ['Linear Algebra', 25, 'pomodoro_25', 25, $today, 'Reviewed transformation matrices'],
        ['Operating Systems', 50, 'pomodoro_50', 50, date('Y-m-d', strtotime('-1 day')), 'Semaphore & deadlock practice']
    ];
    $stmtF = $db->prepare("INSERT INTO focus_sessions (user_id, subject, duration_minutes, session_type, xp_earned, notes, session_date) VALUES (?, ?, ?, ?, ?, ?, ?)");
    foreach ($focus as $f) {
        $stmtF->execute([$userId, $f[0], $f[1], $f[2], $f[3], $f[5], $f[4]]);
    }

    // Sample Habits
    $habits = [
        ['Morning Fajr in Mosque / On Time', 'mosque', 7, 14, 15],
        ['Read Morning & Evening Adhkar', 'book-open', 5, 10, 10],
        ['Drink 2.5L Water Daily', 'droplet', 12, 12, 10],
        ['Read 20 Pages of Book / Course Material', 'bookmark', 4, 8, 15],
        ['No Phone in Bed 30m Before Sleep', 'moon', 3, 6, 10]
    ];
    $stmtHab = $db->prepare("INSERT INTO habits (user_id, title, icon, current_streak, best_streak, xp_per_completion) VALUES (?, ?, ?, ?, ?, ?)");
    $stmtHabLog = $db->prepare("INSERT INTO habit_logs (habit_id, user_id, log_date, completed) VALUES (?, ?, ?, 1)");
    foreach ($habits as $h) {
        $stmtHab->execute([$userId, $h[0], $h[1], $h[2], $h[3], $h[4]]);
        $hId = $db->lastInsertId();
        // Mark first 3 completed today
        if ($h[2] >= 5) {
            $stmtHabLog->execute([$hId, $userId, $today]);
        }
    }

    // Sample Sleep Log
    $stmtSleep = $db->prepare("INSERT INTO sleep_logs (user_id, log_date, hours_slept, energy_level, notes) VALUES (?, ?, ?, ?, ?)");
    $stmtSleep->execute([$userId, $today, 7.5, 4, 'Slept at 23:30, woke up refreshed for Fajr at 05:25']);

    // Sample Study Rooms (shared across users: only seed when none exist)
    $roomCount = (int)$db->query("SELECT COUNT(*) FROM study_rooms")->fetchColumn();
    $rooms = $roomCount > 0 ? [] : [
        ['CS & Engineering Quiet Hall', 'Computer Science & Software', 30, 8],
        ['Medical & Pharmacy Silent Hub', 'Anatomy & Pharmacology', 20, 5],
        ['Deep Work Pomodoro Club', 'General Deep Focus', 50, 14]
    ];
    $stmtRoom = $db->prepare("INSERT INTO study_rooms (title, topic, max_participants, active_count) VALUES (?, ?, ?, ?)");
    foreach ($rooms as $r) {
        $stmtRoom->execute([$r[0], $r[1], $r[2], $r[3]]);
    }

    // Sample Notifications
    $notifs = [
        ['Medication Scheduled', 'Vitamin D3 taken successfully at 08:00 AM.', 'medication', 1],
        ['Exam Approaching', 'Machine Learning Midterm is scheduled in 6 days.', 'exam', 0],
        ['Streak Milestone!', 'You reached a 5-day study streak! Keep up the momentum.', 'gamification', 0]
    ];
    $stmtNotif = $db->prepare("INSERT INTO notifications (user_id, title, message, category, is_read) VALUES (?, ?, ?, ?, ?)");
    foreach ($notifs as $n) {
        $stmtNotif->execute([$userId, $n[0], $n[1], $n[2], $n[3]]);
    }
}
