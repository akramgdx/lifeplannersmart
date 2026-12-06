<?php
require_once __DIR__ . '/../config.php';

$user = requireAuth();
$userId = $user['id'];
$db = getDb();

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? ($_POST['action'] ?? 'list');

$input = [];
if ($method === 'POST') {
    $raw = file_get_contents('php://input');
    if (!empty($raw)) {
        $input = json_decode($raw, true) ?? [];
    }
    $input = array_merge($_POST, $input);
    if (isset($input['action'])) $action = $input['action'];
}

$today = date('Y-m-d');

switch ($action) {
    case 'list':
        $stmt = $db->prepare("SELECT h.*, 
                             (SELECT COUNT(*) FROM habit_logs WHERE habit_id = h.id AND log_date = ?) as completed_today 
                             FROM habits h 
                             WHERE h.user_id = ? AND h.is_archived = 0 
                             ORDER BY h.id ASC");
        $stmt->execute([$today, $userId]);
        $habits = $stmt->fetchAll();

        // Daily missions checklist (all prepared statements)
        $mStudyStmt = $db->prepare("SELECT COUNT(*) FROM focus_sessions WHERE user_id = ? AND session_date = ? AND duration_minutes >= 50");
        $mStudyStmt->execute([$userId, $today]);
        $mStudyDone = (int)$mStudyStmt->fetchColumn() > 0;

        $mMedPendingStmt = $db->prepare("SELECT COUNT(*) FROM medication_logs WHERE user_id = ? AND scheduled_date = ? AND status IN ('upcoming', 'due_now')");
        $mMedPendingStmt->execute([$userId, $today]);
        $mMedTotalStmt = $db->prepare("SELECT COUNT(*) FROM medication_logs WHERE user_id = ? AND scheduled_date = ?");
        $mMedTotalStmt->execute([$userId, $today]);
        $mMedDone = ((int)$mMedTotalStmt->fetchColumn() > 0) && ((int)$mMedPendingStmt->fetchColumn() === 0);

        $mTaskStmt = $db->prepare("SELECT COUNT(*) FROM tasks WHERE user_id = ? AND is_completed = 1 AND DATE(completed_at) = ?");
        $mTaskStmt->execute([$userId, $today]);
        $mTaskDone = (int)$mTaskStmt->fetchColumn() >= 3;

        $mPrayerStmt = $db->prepare("SELECT COUNT(*) FROM habit_logs hl JOIN habits h ON hl.habit_id = h.id WHERE hl.user_id = ? AND hl.log_date = ? AND (LOWER(h.title) LIKE '%adhkar%' OR LOWER(h.title) LIKE '%fajr%' OR LOWER(h.title) LIKE '%prayer%')");
        $mPrayerStmt->execute([$userId, $today]);
        $mPrayerDone = (int)$mPrayerStmt->fetchColumn() > 0;

        $missions = [
            [
                'id' => 'm_study',
                'title' => 'Complete at least 50 minutes of deep study',
                'xp' => 30,
                'completed' => $mStudyDone
            ],
            [
                'id' => 'm_med',
                'title' => 'Log all scheduled medication doses on time',
                'xp' => 20,
                'completed' => $mMedDone
            ],
            [
                'id' => 'm_task',
                'title' => 'Complete 3 daily academic or personal tasks',
                'xp' => 25,
                'completed' => $mTaskDone
            ],
            [
                'id' => 'm_prayer',
                'title' => 'Read Morning or Evening Adhkar with mindfulness',
                'xp' => 15,
                'completed' => $mPrayerDone
            ]
        ];

        jsonResponse([
            'success' => true,
            'habits' => $habits,
            'missions' => $missions
        ]);
        break;

    case 'create':
        $title = trim($input['title'] ?? '');
        $icon = trim($input['icon'] ?? 'sparkles');
        $xp = intval($input['xp_per_completion'] ?? 10);

        if (empty($title)) {
            jsonResponse(['success' => false, 'error' => 'Habit title is required'], 400);
        }

        $stmt = $db->prepare("INSERT INTO habits (user_id, title, icon, xp_per_completion) VALUES (?, ?, ?, ?)");
        $stmt->execute([$userId, $title, $icon, $xp]);

        jsonResponse(['success' => true, 'id' => $db->lastInsertId(), 'message' => 'Habit created']);
        break;

    case 'toggle':
        $habitId = intval($input['habit_id'] ?? 0);
        $stmt = $db->prepare("SELECT * FROM habits WHERE id = ? AND user_id = ?");
        $stmt->execute([$habitId, $userId]);
        $habit = $stmt->fetch();
        if (!$habit) {
            jsonResponse(['success' => false, 'error' => 'Habit not found'], 404);
        }

        $checkLog = $db->prepare("SELECT id FROM habit_logs WHERE habit_id = ? AND log_date = ?");
        $checkLog->execute([$habitId, $today]);
        $existing = $checkLog->fetch();

        if ($existing) {
            // Uncheck & revert XP safely
            $db->prepare("DELETE FROM habit_logs WHERE id = ? AND user_id = ?")->execute([$existing['id'], $userId]);
            $newStreak = max(0, $habit['current_streak'] - 1);
            $db->prepare("UPDATE habits SET current_streak = ? WHERE id = ? AND user_id = ?")->execute([$newStreak, $habitId, $userId]);
            $xpDelta = intval($habit['xp_per_completion']);
            $db->prepare("UPDATE users SET xp = GREATEST(0, xp - ?), level = FLOOR(GREATEST(0, xp - ?) / 100) + 1 WHERE id = ?")->execute([$xpDelta, $xpDelta, $userId]);
            jsonResponse(['success' => true, 'completed' => false, 'streak' => $newStreak]);
        } else {
            // Check & award XP
            $db->prepare("INSERT INTO habit_logs (habit_id, user_id, log_date, completed) VALUES (?, ?, ?, 1)")->execute([$habitId, $userId, $today]);
            $newStreak = $habit['current_streak'] + 1;
            $bestStreak = max($habit['best_streak'], $newStreak);
            $db->prepare("UPDATE habits SET current_streak = ?, best_streak = ? WHERE id = ? AND user_id = ?")->execute([$newStreak, $bestStreak, $habitId, $userId]);
            $xpDelta = intval($habit['xp_per_completion']);
            $db->prepare("UPDATE users SET xp = xp + ?, level = FLOOR((xp + ?) / 100) + 1 WHERE id = ?")->execute([$xpDelta, $xpDelta, $userId]);
            jsonResponse(['success' => true, 'completed' => true, 'streak' => $newStreak, 'xp_earned' => $xpDelta]);
        }
        break;

    case 'delete':
        $habitId = intval($input['id'] ?? 0);
        $db->prepare("UPDATE habits SET is_archived = 1 WHERE id = ? AND user_id = ?")->execute([$habitId, $userId]);
        jsonResponse(['success' => true, 'message' => 'Habit archived']);
        break;

    default:
        jsonResponse(['error' => 'Invalid habit action'], 400);
}
