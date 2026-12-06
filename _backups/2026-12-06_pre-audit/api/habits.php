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

        // Daily missions checklist
        $missions = [
            [
                'id' => 'm_study',
                'title' => 'Complete at least 50 minutes of deep study',
                'xp' => 30,
                'completed' => (bool)$db->query("SELECT COUNT(*) FROM focus_sessions WHERE user_id = $userId AND session_date = '$today' AND duration_minutes >= 50")->fetchColumn()
            ],
            [
                'id' => 'm_med',
                'title' => 'Log all scheduled medication doses on time',
                'xp' => 20,
                'completed' => !(bool)$db->query("SELECT COUNT(*) FROM medication_logs WHERE user_id = $userId AND scheduled_date = '$today' AND status IN ('upcoming', 'due_now')")->fetchColumn()
            ],
            [
                'id' => 'm_task',
                'title' => 'Complete 3 daily academic or personal tasks',
                'xp' => 25,
                'completed' => (int)$db->query("SELECT COUNT(*) FROM tasks WHERE user_id = $userId AND is_completed = 1 AND DATE(completed_at) = '$today'")->fetchColumn() >= 3
            ],
            [
                'id' => 'm_prayer',
                'title' => 'Read Morning or Evening Adhkar with mindfulness',
                'xp' => 15,
                'completed' => true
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
            // Uncheck
            $db->prepare("DELETE FROM habit_logs WHERE id = ?")->execute([$existing['id']]);
            $newStreak = max(0, $habit['current_streak'] - 1);
            $db->prepare("UPDATE habits SET current_streak = ? WHERE id = ?")->execute([$newStreak, $habitId]);
            jsonResponse(['success' => true, 'completed' => false, 'streak' => $newStreak]);
        } else {
            // Check & award XP
            $db->prepare("INSERT INTO habit_logs (habit_id, user_id, log_date, completed) VALUES (?, ?, ?, 1)")->execute([$habitId, $userId, $today]);
            $newStreak = $habit['current_streak'] + 1;
            $bestStreak = max($habit['best_streak'], $newStreak);
            $db->prepare("UPDATE habits SET current_streak = ?, best_streak = ? WHERE id = ?")->execute([$newStreak, $bestStreak, $habitId]);
            $db->prepare("UPDATE users SET xp = xp + ? WHERE id = ?")->execute([$habit['xp_per_completion'], $userId]);
            jsonResponse(['success' => true, 'completed' => true, 'streak' => $newStreak, 'xp_earned' => $habit['xp_per_completion']]);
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
