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
        // Retrieve user's active medications within active date window
        $stmt = $db->prepare("SELECT * FROM medications WHERE user_id = ? AND is_active = 1 AND (start_date IS NULL OR start_date <= ?) AND (end_date IS NULL OR end_date >= ?) ORDER BY scheduled_time ASC");
        $stmt->execute([$userId, $today, $today]);
        $medications = $stmt->fetchAll();

        // Ensure dose log records exist for today
        foreach ($medications as &$med) {
            $logStmt = $db->prepare("SELECT * FROM medication_logs WHERE medication_id = ? AND scheduled_date = ? AND user_id = ?");
            $logStmt->execute([$med['id'], $today, $userId]);
            $log = $logStmt->fetch();

            $sched = $med['scheduled_time'];
            $schedTs = strtotime("$today $sched");
            $nowTs = strtotime("$today $nowTime");

            if (!$log) {
                $status = 'upcoming';
                if ($schedTs < $nowTs - 3600) {
                    $status = 'missed';
                } elseif (abs($schedTs - $nowTs) <= 1800) {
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
                if (in_array($log['status'], ['upcoming', 'due_now'], true)) {
                    $newStatus = $log['status'];
                    if ($schedTs < $nowTs - 3600) {
                        $newStatus = 'missed';
                    } elseif (abs($schedTs - $nowTs) <= 1800) {
                        $newStatus = 'due_now';
                    } else {
                        $newStatus = 'upcoming';
                    }
                    if ($newStatus !== $log['status']) {
                        $db->prepare("UPDATE medication_logs SET status = ? WHERE id = ? AND user_id = ?")->execute([$newStatus, $log['id'], $userId]);
                        $log['status'] = $newStatus;
                    }
                }
            }

            $med['today_log'] = $log;
        }

        // Recent dose history (last 30 entries)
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
        $schedTime = normalizeTimeStr($input['scheduled_time'] ?? '08:00:00');
        $instructions = trim($input['instructions'] ?? '');
        $frequency = trim($input['frequency'] ?? 'daily') ?: 'daily';
        $startDate = !empty($input['start_date']) ? validateIsoDate($input['start_date']) : $today;
        $endDate = !empty($input['end_date']) ? validateIsoDate($input['end_date']) : null;
        $notes = trim($input['notes'] ?? '');

        if (empty($name) || empty($dosage)) {
            jsonResponse(['success' => false, 'error' => 'Medication name and dosage are required.'], 400);
        }
        if ($schedTime === false || !$schedTime) {
            jsonResponse(['success' => false, 'error' => 'Invalid scheduled time format.'], 400);
        }
        if ($startDate === false || $endDate === false) {
            jsonResponse(['success' => false, 'error' => 'Invalid start or end date format.'], 400);
        }

        $stmt = $db->prepare("INSERT INTO medications (user_id, name, dosage, instructions, scheduled_time, frequency, start_date, end_date, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
        $stmt->execute([$userId, $name, $dosage, $instructions, $schedTime, $frequency, $startDate, $endDate, $notes]);
        $medId = $db->lastInsertId();

        // Create today's log entry with accurate initial status
        $schedTs = strtotime("$today $schedTime");
        $nowTs = strtotime("$today $nowTime");
        $initStatus = ($schedTs < $nowTs - 3600) ? 'missed' : (abs($schedTs - $nowTs) <= 1800 ? 'due_now' : 'upcoming');
        $db->prepare("INSERT INTO medication_logs (medication_id, user_id, scheduled_date, scheduled_time, status) VALUES (?, ?, ?, ?, ?)")
           ->execute([$medId, $userId, $today, $schedTime, $initStatus]);

        jsonResponse(['success' => true, 'id' => $medId, 'message' => 'Medication scheduled successfully']);
        break;

    case 'update':
        $id = intval($input['id'] ?? 0);
        $check = $db->prepare("SELECT * FROM medications WHERE id = ? AND user_id = ? AND is_active = 1");
        $check->execute([$id, $userId]);
        $existing = $check->fetch();
        if (!$existing) {
            jsonResponse(['success' => false, 'error' => 'Medication not found'], 404);
        }

        $name = trim($input['name'] ?? '');
        $dosage = trim($input['dosage'] ?? '');
        $schedTime = normalizeTimeStr($input['scheduled_time'] ?? $existing['scheduled_time']);
        $instructions = trim($input['instructions'] ?? '');
        $frequency = trim($input['frequency'] ?? ($existing['frequency'] ?: 'daily')) ?: 'daily';
        $startDate = !empty($input['start_date']) ? validateIsoDate($input['start_date']) : $existing['start_date'];
        $endDate = array_key_exists('end_date', $input) ? (!empty($input['end_date']) ? validateIsoDate($input['end_date']) : null) : $existing['end_date'];
        $notes = trim($input['notes'] ?? '');

        if (empty($name) || empty($dosage)) {
            jsonResponse(['success' => false, 'error' => 'Medication name and dosage are required.'], 400);
        }
        if ($schedTime === false || !$schedTime) {
            jsonResponse(['success' => false, 'error' => 'Invalid scheduled time format.'], 400);
        }
        if ($startDate === false || $endDate === false) {
            jsonResponse(['success' => false, 'error' => 'Invalid date format.'], 400);
        }

        $upd = $db->prepare("UPDATE medications SET name = ?, dosage = ?, instructions = ?, scheduled_time = ?, frequency = ?, start_date = ?, end_date = ?, notes = ? WHERE id = ? AND user_id = ?");
        $upd->execute([$name, $dosage, $instructions, $schedTime, $frequency, $startDate, $endDate, $notes, $id, $userId]);

        // Update today's pending log time & status if not yet taken/skipped
        $schedTs = strtotime("$today $schedTime");
        $nowTs = strtotime("$today $nowTime");
        $newStatus = ($schedTs < $nowTs - 3600) ? 'missed' : (abs($schedTs - $nowTs) <= 1800 ? 'due_now' : 'upcoming');
        $db->prepare("UPDATE medication_logs SET scheduled_time = ?, status = ? WHERE medication_id = ? AND user_id = ? AND scheduled_date = ? AND status NOT IN ('taken', 'skipped')")
           ->execute([$schedTime, $newStatus, $id, $userId, $today]);

        clearEntityReminderDeliveries($db, $userId, 'medication', $id);
        jsonResponse(['success' => true, 'message' => 'Medication updated successfully']);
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

        $upd = $db->prepare("UPDATE medication_logs SET status = ?, recorded_at = ?, notes = ? WHERE id = ? AND user_id = ?");
        $upd->execute([$status, $recordedAt, $notes, $logId, $userId]);

        // Award XP only when transitioning into 'taken' (prevents duplicate XP farming)
        if ($status === 'taken' && $log['status'] !== 'taken') {
            $db->prepare("UPDATE users SET xp = xp + 10, level = FLOOR((xp + 10) / 100) + 1 WHERE id = ?")->execute([$userId]);
        }

        jsonResponse([
            'success' => true,
            'status' => $status,
            'message' => "Medication status recorded as: " . ucfirst($status)
        ]);
        break;

    case 'delete':
        $id = intval($input['id'] ?? 0);
        clearEntityReminderDeliveries($db, $userId, 'medication', $id);
        $db->prepare("UPDATE medications SET is_active = 0 WHERE id = ? AND user_id = ?")->execute([$id, $userId]);
        jsonResponse(['success' => true, 'message' => 'Medication deactivated']);
        break;

    default:
        jsonResponse(['error' => 'Invalid medication action'], 400);
}
