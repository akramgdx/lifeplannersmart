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
        $title = trim($input['title'] ?? 'Full Body Workout');
        $date = $input['scheduled_date'] ?? date('Y-m-d');
        $time = !empty($input['scheduled_time']) ? $input['scheduled_time'] : '17:00:00';
        $duration = intval($input['duration_minutes'] ?? 60);
        $notes = trim($input['notes'] ?? '');

        $stmt = $db->prepare("INSERT INTO gym_workouts (user_id, title, scheduled_date, scheduled_time, duration_minutes, notes) VALUES (?, ?, ?, ?, ?, ?)");
        $stmt->execute([$userId, $title, $date, $time, $duration, $notes]);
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
        $db->prepare("UPDATE gym_workouts SET status = 'completed' WHERE id = ? AND user_id = ?")->execute([$wId, $userId]);
        // Award XP
        $db->prepare("UPDATE users SET xp = xp + 35 WHERE id = ?")->execute([$userId]);
        jsonResponse(['success' => true, 'message' => 'Workout completed! +35 XP awarded']);
        break;

    case 'delete':
        $wId = intval($input['id'] ?? 0);
        $db->prepare("DELETE FROM gym_workouts WHERE id = ? AND user_id = ?")->execute([$wId, $userId]);
        jsonResponse(['success' => true, 'message' => 'Workout deleted']);
        break;

    default:
        jsonResponse(['error' => 'Invalid gym action'], 400);
}
