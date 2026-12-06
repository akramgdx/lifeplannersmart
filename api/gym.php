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

switch ($action) {
    case 'list':
        $date = $_GET['date'] ?? '';
        $sql = "SELECT * FROM gym_workouts WHERE user_id = ?";
        $params = [$userId];

        if (!empty($date)) {
            $sql .= " AND scheduled_date = ?";
            $params[] = $date;
        }
        $sql .= " ORDER BY scheduled_date DESC, id DESC LIMIT 20";

        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        $workouts = $stmt->fetchAll();

        foreach ($workouts as &$w) {
            $exStmt = $db->prepare("SELECT * FROM gym_exercises WHERE workout_id = ? ORDER BY id ASC");
            $exStmt->execute([$w['id']]);
            $w['exercises'] = $exStmt->fetchAll();
        }

        jsonResponse(['success' => true, 'workouts' => $workouts]);
        break;

    case 'create':
        $title = trim($input['title'] ?? '');
        if (empty($title)) {
            jsonResponse(['success' => false, 'error' => 'Workout title is required'], 400);
        }
        $date = validateIsoDate($input['scheduled_date'] ?? date('Y-m-d'));
        $time = !empty($input['scheduled_time']) ? normalizeTimeStr($input['scheduled_time']) : '17:00:00';
        if ($date === false || !$date || $time === false) {
            jsonResponse(['success' => false, 'error' => 'Invalid workout date or time format'], 400);
        }
        $duration = max(10, min(300, intval($input['duration_minutes'] ?? 60)));
        $reminder = isset($input['reminder_minutes']) && $input['reminder_minutes'] !== '' && $input['reminder_minutes'] !== null ? intval($input['reminder_minutes']) : 15;
        $notes = trim($input['notes'] ?? '');

        $stmt = $db->prepare("INSERT INTO gym_workouts (user_id, title, scheduled_date, scheduled_time, duration_minutes, reminder_minutes, notes) VALUES (?, ?, ?, ?, ?, ?, ?)");
        $stmt->execute([$userId, $title, $date, $time, $duration, $reminder, $notes]);
        $workoutId = $db->lastInsertId();

        if (!empty($input['exercises']) && is_array($input['exercises'])) {
            $insEx = $db->prepare("INSERT INTO gym_exercises (workout_id, name, target_muscle, sets, reps, weight_kg, rest_seconds) VALUES (?, ?, ?, ?, ?, ?, ?)");
            foreach ($input['exercises'] as $ex) {
                $name = trim($ex['name'] ?? '');
                if (!empty($name)) {
                    $insEx->execute([
                        $workoutId,
                        $name,
                        $ex['target_muscle'] ?? 'General',
                        intval($ex['sets'] ?? 3),
                        intval($ex['reps'] ?? 10),
                        floatval($ex['weight_kg'] ?? 0),
                        intval($ex['rest_seconds'] ?? 60)
                    ]);
                }
            }
        }

        jsonResponse(['success' => true, 'id' => $workoutId, 'message' => 'Workout scheduled successfully']);
        break;

    case 'add_exercise':
        $wId = intval($input['workout_id'] ?? 0);
        $name = trim($input['name'] ?? '');
        if (empty($name)) {
            jsonResponse(['success' => false, 'error' => 'Exercise name is required'], 400);
        }
        $chk = $db->prepare("SELECT id FROM gym_workouts WHERE id = ? AND user_id = ?");
        $chk->execute([$wId, $userId]);
        if (!$chk->fetch()) {
            jsonResponse(['success' => false, 'error' => 'Workout not found'], 404);
        }
        $insEx = $db->prepare("INSERT INTO gym_exercises (workout_id, name, target_muscle, sets, reps, weight_kg, rest_seconds) VALUES (?, ?, ?, ?, ?, ?, ?)");
        $insEx->execute([
            $wId,
            $name,
            trim($input['target_muscle'] ?? 'General') ?: 'General',
            max(1, intval($input['sets'] ?? 3)),
            max(1, intval($input['reps'] ?? 10)),
            max(0, floatval($input['weight_kg'] ?? 0)),
            max(15, intval($input['rest_seconds'] ?? 60))
        ]);
        jsonResponse(['success' => true, 'id' => $db->lastInsertId(), 'message' => 'Exercise added']);
        break;

    case 'complete_exercise':
        $exId = intval($input['exercise_id'] ?? 0);
        $stmt = $db->prepare("SELECT e.id, e.is_completed FROM gym_exercises e JOIN gym_workouts w ON e.workout_id = w.id WHERE e.id = ? AND w.user_id = ?");
        $stmt->execute([$exId, $userId]);
        $ex = $stmt->fetch();
        if (!$ex) {
            jsonResponse(['success' => false, 'error' => 'Exercise not found'], 404);
        }

        $newVal = $ex['is_completed'] ? 0 : 1;
        $db->prepare("UPDATE gym_exercises SET is_completed = ? WHERE id = ?")->execute([$newVal, $exId]);
        jsonResponse(['success' => true, 'is_completed' => $newVal]);
        break;

    case 'complete_workout':
        $wId = intval($input['workout_id'] ?? 0);
        $chk = $db->prepare("SELECT status FROM gym_workouts WHERE id = ? AND user_id = ?");
        $chk->execute([$wId, $userId]);
        $row = $chk->fetch();
        if (!$row) {
            jsonResponse(['success' => false, 'error' => 'Workout not found'], 404);
        }
        $alreadyDone = ($row['status'] === 'completed');
        $db->prepare("UPDATE gym_workouts SET status = 'completed' WHERE id = ? AND user_id = ?")->execute([$wId, $userId]);
        clearEntityReminderDeliveries($db, $userId, 'gym', $wId);
        if (!$alreadyDone) {
            $db->prepare("UPDATE users SET xp = xp + 35, level = FLOOR((xp + 35) / 100) + 1 WHERE id = ?")->execute([$userId]);
            jsonResponse(['success' => true, 'message' => 'Workout completed! +35 XP awarded']);
        }
        jsonResponse(['success' => true, 'message' => 'Workout already completed']);
        break;

    case 'delete':
        $wId = intval($input['id'] ?? 0);
        clearEntityReminderDeliveries($db, $userId, 'gym', $wId);
        $db->prepare("DELETE FROM gym_workouts WHERE id = ? AND user_id = ?")->execute([$wId, $userId]);
        jsonResponse(['success' => true, 'message' => 'Workout deleted']);
        break;

    default:
        jsonResponse(['error' => 'Invalid gym action'], 400);
}
