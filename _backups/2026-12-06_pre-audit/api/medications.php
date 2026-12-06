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
$nowTime = date('H:i:s');

switch ($action) {
    case 'list':
        // Retrieve user's medications
        $stmt = $db->prepare("SELECT * FROM medications WHERE user_id = ? AND is_active = 1 ORDER BY scheduled_time ASC");
        $stmt->execute([$userId]);
        $medications = $stmt->fetchAll();

        // Ensure dose log records exist for today
        foreach ($medications as &$med) {
            $logStmt = $db->prepare("SELECT * FROM medication_logs WHERE medication_id = ? AND scheduled_date = ?");
            $logStmt->execute([$med['id'], $today]);
            $log = $logStmt->fetch();

            if (!$log) {
                // Determine initial status based on current time
                $sched = $med['scheduled_time'];
                $status = 'upcoming';
                // If scheduled time was more than 1 hour ago and not recorded, mark as missed (pending user action)
                if (strtotime("$today $sched") < strtotime("$today $nowTime") - 3600) {
                    $status = 'missed';
                } elseif (abs(strtotime("$today $sched") - strtotime("$today $nowTime")) <= 1800) {
                    $status = 'due_now';
                }

                $insLog = $db->prepare("INSERT INTO medication_logs (medication_id, user_id, scheduled_date, scheduled_time, status) VALUES (?, ?, ?, ?, ?)");
                $insLog->execute([$med['id'], $userId, $today, $sched, $status]);

                $log = [
                    'id' => $db->lastInsertId(),
                    'medication_id' => $med['id'],
                    'user_id' => $userId,
                    'scheduled_date' => $today,
                    'scheduled_time' => $sched,
                    'status' => $status,
                    'recorded_at' => null,
                    'notes' => null
                ];
            } else {
                // If status is 'upcoming' but time has passed significantly without record, evaluate if it is missed
                if ($log['status'] === 'upcoming') {
                    $sched = $med['scheduled_time'];
                    if (strtotime("$today $sched") < strtotime("$today $nowTime") - 3600) {
                        $db->prepare("UPDATE medication_logs SET status = 'missed' WHERE id = ?")->execute([$log['id']]);
                        $log['status'] = 'missed';
                    } elseif (abs(strtotime("$today $sched") - strtotime("$today $nowTime")) <= 1800) {
                        $log['status'] = 'due_now';
                    }
                }
            }

            $med['today_log'] = $log;
        }

        // Recent dose history (last 7 days)
        $histStmt = $db->prepare("SELECT l.*, m.name as medication_name, m.dosage 
                                 FROM medication_logs l 
                                 JOIN medications m ON l.medication_id = m.id 
                                 WHERE l.user_id = ? 
                                 ORDER BY l.scheduled_date DESC, l.scheduled_time DESC 
                                 LIMIT 30");
        $histStmt->execute([$userId]);
        $history = $histStmt->fetchAll();

        jsonResponse([
            'success' => true,
            'medications' => $medications,
            'history' => $history,
            'safety_notice' => 'Medical Safety Policy: Never take a double dose to make up for a missed dose. If unsure, contact your physician or pharmacist.'
        ]);
        break;

    case 'create':
        $name = trim($input['name'] ?? '');
        $dosage = trim($input['dosage'] ?? '');
        $schedTime = $input['scheduled_time'] ?? '08:00:00';
        $instructions = trim($input['instructions'] ?? '');
        $frequency = $input['frequency'] ?? 'daily';
        $startDate = !empty($input['start_date']) ? $input['start_date'] : $today;
        $endDate = !empty($input['end_date']) ? $input['end_date'] : null;
        $notes = trim($input['notes'] ?? '');

        if (empty($name) || empty($dosage)) {
            jsonResponse(['success' => false, 'error' => 'Medication name and dosage are required.'], 400);
        }

        $stmt = $db->prepare("INSERT INTO medications (user_id, name, dosage, instructions, scheduled_time, frequency, start_date, end_date, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
        $stmt->execute([$userId, $name, $dosage, $instructions, $schedTime, $frequency, $startDate, $endDate, $notes]);
        $medId = $db->lastInsertId();

        // Create today's log entry
        $db->prepare("INSERT INTO medication_logs (medication_id, user_id, scheduled_date, scheduled_time, status) VALUES (?, ?, ?, ?, 'upcoming')")
           ->execute([$medId, $userId, $today, $schedTime]);

        // Create high-priority notification
        $db->prepare("INSERT INTO notifications (user_id, title, message, category, scheduled_for) VALUES (?, ?, ?, 'medication', ?)")
           ->execute([$userId, "Medication Added: $name", "Scheduled daily at " . substr($schedTime, 0, 5) . " ($dosage)", "$today $schedTime"]);

        jsonResponse(['success' => true, 'id' => $medId, 'message' => 'Medication scheduled successfully']);
        break;

    case 'update_status':
        // User explicitly marks dose status: taken, skipped, missed, upcoming
        $logId = intval($input['log_id'] ?? 0);
        $status = $input['status'] ?? '';
        $allowed = ['taken', 'skipped', 'missed', 'upcoming'];

        if (!in_array($status, $allowed)) {
            jsonResponse(['success' => false, 'error' => 'Invalid medication dose status.'], 400);
        }

        $stmt = $db->prepare("SELECT l.*, m.name FROM medication_logs l JOIN medications m ON l.medication_id = m.id WHERE l.id = ? AND l.user_id = ?");
        $stmt->execute([$logId, $userId]);
        $log = $stmt->fetch();
        if (!$log) {
            jsonResponse(['success' => false, 'error' => 'Dose log not found'], 404);
        }

        $recordedAt = in_array($status, ['taken', 'skipped']) ? date('Y-m-d H:i:s') : null;
        $notes = trim($input['notes'] ?? ($log['notes'] ?? ''));

        $upd = $db->prepare("UPDATE medication_logs SET status = ?, recorded_at = ?, notes = ? WHERE id = ?");
        $upd->execute([$status, $recordedAt, $notes, $logId]);

        // Award XP if taken on time
        if ($status === 'taken') {
            $db->prepare("UPDATE users SET xp = xp + 10 WHERE id = ?")->execute([$userId]);
        }

        jsonResponse([
            'success' => true,
            'status' => $status,
            'message' => "Medication status recorded as: " . ucfirst($status)
        ]);
        break;

    case 'delete':
        $id = intval($input['id'] ?? 0);
        $db->prepare("UPDATE medications SET is_active = 0 WHERE id = ? AND user_id = ?")->execute([$id, $userId]);
        jsonResponse(['success' => true, 'message' => 'Medication deactivated']);
        break;

    default:
        jsonResponse(['error' => 'Invalid medication action'], 400);
}
