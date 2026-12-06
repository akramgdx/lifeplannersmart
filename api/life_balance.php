<?php
require_once __DIR__ . '/../config.php';

$user = requireAuth();
$userId = $user['id'];
$db = getDb();

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? ($_POST['action'] ?? 'get');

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
    case 'get':
        // Today's sleep log
        $stmt = $db->prepare("SELECT * FROM sleep_logs WHERE user_id = ? AND log_date = ?");
        $stmt->execute([$userId, $today]);
        $todaySleep = $stmt->fetch();

        // Recent sleep logs (last 7 days)
        $histStmt = $db->prepare("SELECT * FROM sleep_logs WHERE user_id = ? ORDER BY log_date DESC LIMIT 7");
        $histStmt->execute([$userId]);
        $sleepHistory = $histStmt->fetchAll();

        // Calculate Life Balance Score (0 - 100)
        // 1. Sleep: 7-8.5 hrs = 25 pts
        $sleepPts = 15;
        if ($todaySleep) {
            $h = floatval($todaySleep['hours_slept']);
            if ($h >= 7 && $h <= 9) $sleepPts = 25;
            elseif ($h >= 6) $sleepPts = 20;
            else $sleepPts = 10;
        }

        // 2. Study: >= 60 mins = 25 pts
        $stStudy = $db->prepare("SELECT COALESCE(SUM(duration_minutes), 0) FROM focus_sessions WHERE user_id = ? AND session_date = ?");
        $stStudy->execute([$userId, $today]);
        $studyMins = intval($stStudy->fetchColumn());
        $studyPts = min(25, intval(($studyMins / 60) * 25));

        // 3. Physical Activity / Gym: workout planned or completed = 25 pts
        $stGym = $db->prepare("SELECT COUNT(*) FROM gym_workouts WHERE user_id = ? AND scheduled_date = ?");
        $stGym->execute([$userId, $today]);
        $hasGym = (bool)$stGym->fetchColumn();
        $gymPts = $hasGym ? 25 : 15;

        // 4. Tasks & Health completion: >= 50% = 25 pts
        $stTotalTasks = $db->prepare("SELECT COUNT(*) FROM tasks WHERE user_id = ? AND deleted_at IS NULL AND (due_date = ? OR due_date IS NULL)");
        $stTotalTasks->execute([$userId, $today]);
        $totalTasks = intval($stTotalTasks->fetchColumn());

        $stDoneTasks = $db->prepare("SELECT COUNT(*) FROM tasks WHERE user_id = ? AND deleted_at IS NULL AND is_completed = 1 AND (due_date = ? OR DATE(completed_at) = ?)");
        $stDoneTasks->execute([$userId, $today, $today]);
        $doneTasks = intval($stDoneTasks->fetchColumn());
        $taskRatio = ($totalTasks > 0) ? ($doneTasks / $totalTasks) : 0.8;
        $taskPts = min(25, intval($taskRatio * 25));

        $balanceScore = min(100, $sleepPts + $studyPts + $gymPts + $taskPts);

        // Smart recommendations
        $recommendations = [];
        if ($sleepPts < 20) {
            $recommendations[] = "Your sleep was under 7 hours. Prioritize an early bedtime tonight to optimize memory retention.";
        }
        if ($studyMins < 45) {
            $recommendations[] = "You have completed {$studyMins}m of study today. Try a 25-minute Pomodoro session before evening.";
        }
        if (!$hasGym) {
            $recommendations[] = "No physical workout logged today. Consider a 20-minute walk or light stretching break.";
        }
        if (empty($recommendations)) {
            $recommendations[] = "Outstanding balance today! Maintain your current pace and prepare for tomorrow's schedule.";
        }

        jsonResponse([
            'success' => true,
            'today_sleep' => $todaySleep,
            'sleep_history' => $sleepHistory,
            'balance_score' => $balanceScore,
            'breakdown' => [
                'sleep' => $sleepPts,
                'study' => $studyPts,
                'activity' => $gymPts,
                'tasks' => $taskPts
            ],
            'recommendations' => $recommendations
        ]);
        break;

    case 'save_sleep':
        $hours = floatval($input['hours_slept'] ?? 7.5);
        $energy = intval($input['energy_level'] ?? 3);
        $notes = trim($input['notes'] ?? '');
        $date = !empty($input['log_date']) ? $input['log_date'] : $today;

        $stmt = $db->prepare("INSERT INTO sleep_logs (user_id, log_date, hours_slept, energy_level, notes) 
                             VALUES (?, ?, ?, ?, ?) 
                             ON DUPLICATE KEY UPDATE hours_slept = VALUES(hours_slept), energy_level = VALUES(energy_level), notes = VALUES(notes)");
        $stmt->execute([$userId, $date, $hours, $energy, $notes]);

        jsonResponse(['success' => true, 'message' => 'Sleep & energy log saved']);
        break;

    default:
        jsonResponse(['error' => 'Invalid life balance action'], 400);
}
