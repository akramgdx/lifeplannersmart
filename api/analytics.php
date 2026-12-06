<?php
require_once __DIR__ . '/../config.php';

$user = requireAuth();
$userId = $user['id'];
$db = getDb();

$action = $_GET['action'] ?? 'summary';
$today = date('Y-m-d');

switch ($action) {
    case 'summary':
        // Task counts (excluding soft-deleted and archived)
        $tasksStmt = $db->prepare("SELECT id, title, priority, category, due_date, is_completed, completed_at, created_at FROM tasks WHERE user_id = ? AND deleted_at IS NULL AND is_archived = 0");
        $tasksStmt->execute([$userId]);
        $allTasks = $tasksStmt->fetchAll();

        $totalTasks = count($allTasks);
        $completedTotal = 0;
        $completedToday = 0;
        $pendingTotal = 0;
        $overdueTotal = 0;
        $todayPending = 0;

        $priorityDist = ['critical' => 0, 'high' => 0, 'medium' => 0, 'low' => 0];
        $categoryDist = [];

        foreach ($allTasks as $t) {
            $isDone = (int)$t['is_completed'] === 1;
            $p = $t['priority'] ?: 'medium';
            if (isset($priorityDist[$p])) $priorityDist[$p]++;
            $cat = $t['category'] ?: 'Academic';
            if (!isset($categoryDist[$cat])) {
                $categoryDist[$cat] = ['total' => 0, 'completed' => 0];
            }
            $categoryDist[$cat]['total']++;

            if ($isDone) {
                $completedTotal++;
                $categoryDist[$cat]['completed']++;
                if (!empty($t['completed_at']) && substr($t['completed_at'], 0, 10) === $today) {
                    $completedToday++;
                }
            } else {
                $pendingTotal++;
                if (!empty($t['due_date']) && $t['due_date'] < $today) {
                    $overdueTotal++;
                }
                if ($t['due_date'] === $today) {
                    $todayPending++;
                }
            }
        }

        $completionPct = $totalTasks > 0 ? round(($completedTotal / $totalTasks) * 100) : 0;

        // 7-day productivity series (tasks completed + focus minutes)
        $weeklySeries = [];
        for ($i = 6; $i >= 0; $i--) {
            $d = date('Y-m-d', strtotime("-$i days"));
            $label = date('D', strtotime($d));
            $doneCount = 0;
            foreach ($allTasks as $t) {
                if ((int)$t['is_completed'] === 1 && !empty($t['completed_at']) && substr($t['completed_at'], 0, 10) === $d) {
                    $doneCount++;
                }
            }
            $fStmt = $db->prepare("SELECT COALESCE(SUM(duration_minutes), 0) FROM focus_sessions WHERE user_id = ? AND session_date = ?");
            $fStmt->execute([$userId, $d]);
            $focusMins = (int)$fStmt->fetchColumn();

            $weeklySeries[] = [
                'date' => $d,
                'label' => $label,
                'tasks_completed' => $doneCount,
                'focus_minutes' => $focusMins,
                'score' => ($doneCount * 20) + min(60, $focusMins)
            ];
        }

        // 30-day monthly trend (grouped by 4 weeks or last 14 days + totals)
        $monthFocusStmt = $db->prepare("SELECT COALESCE(SUM(duration_minutes), 0) as mins, COUNT(*) as sessions FROM focus_sessions WHERE user_id = ? AND session_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)");
        $monthFocusStmt->execute([$userId]);
        $monthFocus = $monthFocusStmt->fetch();

        $weekFocusStmt = $db->prepare("SELECT COALESCE(SUM(duration_minutes), 0) as mins, COUNT(*) as sessions FROM focus_sessions WHERE user_id = ? AND session_date >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)");
        $weekFocusStmt->execute([$userId]);
        $weekFocus = $weekFocusStmt->fetch();

        $todayFocusStmt = $db->prepare("SELECT COALESCE(SUM(duration_minutes), 0) as mins, COUNT(*) as sessions FROM focus_sessions WHERE user_id = ? AND session_date = ?");
        $todayFocusStmt->execute([$userId, $today]);
        $todayFocus = $todayFocusStmt->fetch();

        // Monthly 4-week breakdown
        $monthlyWeeks = [];
        for ($w = 3; $w >= 0; $w--) {
            $startW = date('Y-m-d', strtotime("-" . (($w + 1) * 7 - 1) . " days"));
            $endW   = date('Y-m-d', strtotime("-" . ($w * 7) . " days"));
            $tW = 0;
            foreach ($allTasks as $t) {
                if ((int)$t['is_completed'] === 1 && !empty($t['completed_at'])) {
                    $cd = substr($t['completed_at'], 0, 10);
                    if ($cd >= $startW && $cd <= $endW) $tW++;
                }
            }
            $fWStmt = $db->prepare("SELECT COALESCE(SUM(duration_minutes), 0) FROM focus_sessions WHERE user_id = ? AND session_date BETWEEN ? AND ?");
            $fWStmt->execute([$userId, $startW, $endW]);
            $monthlyWeeks[] = [
                'label' => 'W' . (4 - $w),
                'range' => substr($startW, 5) . ' - ' . substr($endW, 5),
                'tasks_completed' => $tW,
                'focus_minutes' => (int)$fWStmt->fetchColumn()
            ];
        }

        // Total focus sessions & habits for badges (prepared statements)
        $s1 = $db->prepare("SELECT COUNT(*) FROM focus_sessions WHERE user_id = ?");
        $s1->execute([$userId]);
        $totalFocusSessions = (int)$s1->fetchColumn();

        $s2 = $db->prepare("SELECT COALESCE(SUM(duration_minutes), 0) FROM focus_sessions WHERE user_id = ?");
        $s2->execute([$userId]);
        $totalFocusMinutes = (int)$s2->fetchColumn();

        $s3 = $db->prepare("SELECT COUNT(*) FROM medication_logs WHERE user_id = ? AND status = 'taken'");
        $s3->execute([$userId]);
        $medsTakenCount = (int)$s3->fetchColumn();

        $s4 = $db->prepare("SELECT COALESCE(MAX(best_streak), 0) FROM habits WHERE user_id = ?");
        $s4->execute([$userId]);
        $maxHabitStreak = (int)$s4->fetchColumn();

        $xp = (int)$user['xp'];
        $level = max(1, (int)floor($xp / 100) + 1);
        $xpInLevel = $xp % 100;
        $xpToNext = 100 - $xpInLevel;

        // Achievement Badges
        $badges = [
            [
                'id' => 'first_step',
                'title' => 'First Step',
                'desc' => 'Complete your first task',
                'icon' => 'check-circle',
                'unlocked' => $completedTotal >= 1,
                'progress' => min(1, $completedTotal) . '/1'
            ],
            [
                'id' => 'task_crusher',
                'title' => 'Momentum Builder',
                'desc' => 'Complete 5 or more tasks',
                'icon' => 'zap',
                'unlocked' => $completedTotal >= 5,
                'progress' => min(5, $completedTotal) . '/5'
            ],
            [
                'id' => 'deep_focus',
                'title' => 'Deep Focus Initiate',
                'desc' => 'Log 60+ minutes of Pomodoro focus',
                'icon' => 'clock',
                'unlocked' => $totalFocusMinutes >= 60,
                'progress' => min(60, $totalFocusMinutes) . '/60m'
            ],
            [
                'id' => 'streak_keeper',
                'title' => 'Streak Keeper',
                'desc' => 'Reach a 5-day streak',
                'icon' => 'flame',
                'unlocked' => ((int)$user['study_streak'] >= 5 || $maxHabitStreak >= 5),
                'progress' => max((int)$user['study_streak'], $maxHabitStreak) . '/5d'
            ],
            [
                'id' => 'health_guardian',
                'title' => 'Health Guardian',
                'desc' => 'Log 2+ medication doses safely',
                'icon' => 'heart',
                'unlocked' => $medsTakenCount >= 2,
                'progress' => min(2, $medsTakenCount) . '/2'
            ],
            [
                'id' => 'scholar_lvl3',
                'title' => 'Scholar Level 3',
                'desc' => 'Earn 300+ XP across tasks & focus',
                'icon' => 'award',
                'unlocked' => $xp >= 300,
                'progress' => min(300, $xp) . '/300 XP'
            ]
        ];

        jsonResponse([
            'success' => true,
            'tasks' => [
                'total' => $totalTasks,
                'completed' => $completedTotal,
                'completed_today' => $completedToday,
                'pending' => $pendingTotal,
                'today_pending' => $todayPending,
                'overdue' => $overdueTotal,
                'completion_pct' => $completionPct,
                'priority_distribution' => $priorityDist,
                'category_distribution' => $categoryDist
            ],
            'focus' => [
                'today_minutes' => (int)$todayFocus['mins'],
                'today_sessions' => (int)$todayFocus['sessions'],
                'week_minutes' => (int)$weekFocus['mins'],
                'week_sessions' => (int)$weekFocus['sessions'],
                'month_minutes' => (int)$monthFocus['mins'],
                'month_sessions' => (int)$monthFocus['sessions'],
                'total_minutes' => $totalFocusMinutes,
                'total_sessions' => $totalFocusSessions
            ],
            'weekly_series' => $weeklySeries,
            'monthly_weeks' => $monthlyWeeks,
            'gamification' => [
                'xp' => $xp,
                'level' => $level,
                'xp_in_level' => $xpInLevel,
                'xp_to_next' => $xpToNext,
                'study_streak' => (int)$user['study_streak'],
                'badges' => $badges
            ]
        ]);
        break;

    default:
        jsonResponse(['error' => 'Invalid analytics action'], 400);
}
