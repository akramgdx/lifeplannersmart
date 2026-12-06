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
        $month = $_GET['month'] ?? ''; // e.g. 2026-10
        $type = $_GET['type'] ?? '';

        $sql = "SELECT * FROM events WHERE user_id = ?";
        $params = [$userId];

        if (!empty($date)) {
            $sql .= " AND event_date = ?";
            $params[] = $date;
        } elseif (!empty($month)) {
            $sql .= " AND event_date LIKE ?";
            $params[] = "$month%";
        }

        if (!empty($type)) {
            $sql .= " AND event_type = ?";
            $params[] = $type;
        }

        $sql .= " ORDER BY event_date ASC, start_time ASC";
        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        $events = $stmt->fetchAll();

        jsonResponse(['success' => true, 'events' => $events]);
        break;

    case 'create':
        $title = trim($input['title'] ?? '');
        $date = validateIsoDate($input['event_date'] ?? date('Y-m-d'));
        $startTime = normalizeTimeStr($input['start_time'] ?? '09:00:00');
        $endTime = normalizeTimeStr($input['end_time'] ?? '10:00:00');

        if (empty($title)) {
            jsonResponse(['success' => false, 'error' => 'Event title is required'], 400);
        }
        if ($date === false || !$date) {
            jsonResponse(['success' => false, 'error' => 'Invalid event date format. Use YYYY-MM-DD.'], 400);
        }
        if ($startTime === false || $endTime === false || !$startTime || !$endTime) {
            jsonResponse(['success' => false, 'error' => 'Invalid start or end time format.'], 400);
        }
        if ($endTime <= $startTime) {
            jsonResponse(['success' => false, 'error' => 'End time must be after start time.'], 400);
        }

        $type = in_array($input['event_type'] ?? '', ['class', 'exam', 'appointment', 'study', 'gym', 'other']) ? $input['event_type'] : 'class';
        $location = trim($input['location'] ?? '');
        $reminder = isset($input['reminder_minutes']) && $input['reminder_minutes'] !== '' && $input['reminder_minutes'] !== null ? intval($input['reminder_minutes']) : 15;
        $notes = trim($input['notes'] ?? '');

        $stmt = $db->prepare("INSERT INTO events (user_id, title, event_type, location, event_date, start_time, end_time, reminder_minutes, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
        $stmt->execute([$userId, $title, $type, $location, $date, $startTime, $endTime, $reminder, $notes]);

        jsonResponse(['success' => true, 'id' => $db->lastInsertId(), 'message' => 'Event created']);
        break;

    case 'update':
        $id = intval($input['id'] ?? 0);
        $stmt = $db->prepare("SELECT id FROM events WHERE id = ? AND user_id = ?");
        $stmt->execute([$id, $userId]);
        if (!$stmt->fetch()) {
            jsonResponse(['success' => false, 'error' => 'Event not found'], 404);
        }

        $title = trim($input['title'] ?? '');
        $type = in_array($input['event_type'] ?? '', ['class', 'exam', 'appointment', 'study', 'gym', 'other']) ? $input['event_type'] : 'class';
        $location = trim($input['location'] ?? '');
        $date = validateIsoDate($input['event_date'] ?? date('Y-m-d'));
        $startTime = normalizeTimeStr($input['start_time'] ?? '09:00:00');
        $endTime = normalizeTimeStr($input['end_time'] ?? '10:00:00');
        $reminder = isset($input['reminder_minutes']) && $input['reminder_minutes'] !== '' && $input['reminder_minutes'] !== null ? intval($input['reminder_minutes']) : 15;
        $notes = trim($input['notes'] ?? '');

        if (empty($title)) {
            jsonResponse(['success' => false, 'error' => 'Event title cannot be empty.'], 400);
        }
        if ($date === false || !$date) {
            jsonResponse(['success' => false, 'error' => 'Invalid event date format.'], 400);
        }
        if ($startTime === false || $endTime === false || !$startTime || !$endTime) {
            jsonResponse(['success' => false, 'error' => 'Invalid time format.'], 400);
        }
        if ($endTime <= $startTime) {
            jsonResponse(['success' => false, 'error' => 'End time must be after start time.'], 400);
        }

        $upd = $db->prepare("UPDATE events SET title = ?, event_type = ?, location = ?, event_date = ?, start_time = ?, end_time = ?, reminder_minutes = ?, notes = ? WHERE id = ? AND user_id = ?");
        $upd->execute([$title, $type, $location, $date, $startTime, $endTime, $reminder, $notes, $id, $userId]);
        clearEntityReminderDeliveries($db, $userId, 'event', $id);

        jsonResponse(['success' => true, 'message' => 'Event updated']);
        break;

    case 'delete':
        $id = intval($input['id'] ?? 0);
        clearEntityReminderDeliveries($db, $userId, 'event', $id);
        $db->prepare("DELETE FROM events WHERE id = ? AND user_id = ?")->execute([$id, $userId]);
        jsonResponse(['success' => true, 'message' => 'Event deleted']);
        break;

    case 'conflicts':
        $date = $_GET['date'] ?? date('Y-m-d');

        // Fetch events on this date
        $evStmt = $db->prepare("SELECT id, title, start_time, end_time, event_type FROM events WHERE user_id = ? AND event_date = ? ORDER BY start_time ASC");
        $evStmt->execute([$userId, $date]);
        $eventsList = $evStmt->fetchAll();

        // Fetch tasks scheduled for this date with due_time
        $taskStmt = $db->prepare("SELECT id, title, due_time, duration_minutes, priority FROM tasks WHERE user_id = ? AND due_date = ? AND due_time IS NOT NULL AND is_completed = 0 ORDER BY due_time ASC");
        $taskStmt->execute([$userId, $date]);
        $tasksList = $taskStmt->fetchAll();

        // Fetch gym workouts scheduled for this date
        $gymStmt = $db->prepare("SELECT id, title, scheduled_time, duration_minutes FROM gym_workouts WHERE user_id = ? AND scheduled_date = ? AND scheduled_time IS NOT NULL");
        $gymStmt->execute([$userId, $date]);
        $gymList = $gymStmt->fetchAll();

        // Detect overlapping intervals
        $items = [];
        foreach ($eventsList as $e) {
            $start = strtotime("$date {$e['start_time']}");
            $end = strtotime("$date {$e['end_time']}");
            $items[] = [
                'type' => 'event',
                'id' => $e['id'],
                'title' => $e['title'],
                'sub' => $e['event_type'],
                'start' => $start,
                'end' => $end,
                'time_str' => substr($e['start_time'], 0, 5) . ' - ' . substr($e['end_time'], 0, 5)
            ];
        }
        foreach ($tasksList as $t) {
            $start = strtotime("$date {$t['due_time']}");
            $dur = max(15, intval($t['duration_minutes']));
            $end = $start + ($dur * 60);
            $items[] = [
                'type' => 'task',
                'id' => $t['id'],
                'title' => $t['title'],
                'sub' => 'Priority: ' . $t['priority'],
                'start' => $start,
                'end' => $end,
                'time_str' => substr($t['due_time'], 0, 5) . ' (~' . $dur . 'm)'
            ];
        }
        foreach ($gymList as $g) {
            $start = strtotime("$date {$g['scheduled_time']}");
            $dur = max(30, intval($g['duration_minutes']));
            $end = $start + ($dur * 60);
            $items[] = [
                'type' => 'gym',
                'id' => $g['id'],
                'title' => $g['title'],
                'sub' => 'Workout session',
                'start' => $start,
                'end' => $end,
                'time_str' => substr($g['scheduled_time'], 0, 5) . ' (~' . $dur . 'm)'
            ];
        }

        // Compare pairs
        $conflicts = [];
        $count = count($items);
        for ($i = 0; $i < $count; $i++) {
            for ($j = $i + 1; $j < $count; $j++) {
                $a = $items[$i];
                $b = $items[$j];
                // Overlap condition: max(startA, startB) < min(endA, endB)
                if (max($a['start'], $b['start']) < min($a['end'], $b['end'])) {
                    $conflicts[] = [
                        'item_a' => $a,
                        'item_b' => $b,
                        'suggestion' => "Conflict between '{$a['title']}' and '{$b['title']}'. Consider rescheduling the task or study block without modifying mandatory classes or medications."
                    ];
                }
            }
        }

        jsonResponse(['success' => true, 'date' => $date, 'conflicts' => $conflicts]);
        break;

    default:
        jsonResponse(['error' => 'Invalid event action'], 400);
}
