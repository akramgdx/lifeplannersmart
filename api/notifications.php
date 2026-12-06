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
        $nowStr = date('Y-m-d H:i:s');
        $stmt = $db->prepare("SELECT * FROM notifications WHERE user_id = ? AND (scheduled_for IS NULL OR scheduled_for <= ?) ORDER BY id DESC LIMIT 30");
        $stmt->execute([$userId, $nowStr]);
        $notifs = $stmt->fetchAll();

        $cntStmt = $db->prepare("SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = 0 AND (scheduled_for IS NULL OR scheduled_for <= ?)");
        $cntStmt->execute([$userId, $nowStr]);
        $unreadCount = intval($cntStmt->fetchColumn());

        jsonResponse([
            'success' => true,
            'notifications' => $notifs,
            'unread_count' => $unreadCount,
            'server_time' => $nowStr
        ]);
        break;

    case 'deliveries':
        ensureSchemaUpgraded($db);
        $since = date('Y-m-d H:i:s', strtotime('-7 days'));
        $stmt = $db->prepare("SELECT id, entity_type, entity_id, scheduled_for, status, snooze_until, fired_at FROM reminder_deliveries WHERE user_id = ? AND (scheduled_for >= ? OR status = 'snoozed') ORDER BY id DESC LIMIT 300");
        $stmt->execute([$userId, $since]);
        jsonResponse([
            'success' => true,
            'deliveries' => $stmt->fetchAll(),
            'server_time' => date('Y-m-d H:i:s')
        ]);
        break;

    case 'record_delivery':
        ensureSchemaUpgraded($db);
        $entityType = $input['entity_type'] ?? '';
        $entityId = intval($input['entity_id'] ?? 0);
        $scheduledFor = trim($input['scheduled_for'] ?? '');
        $status = in_array($input['status'] ?? '', ['fired', 'snoozed', 'dismissed']) ? $input['status'] : 'fired';
        $snoozeUntil = !empty($input['snooze_until']) ? trim($input['snooze_until']) : null;
        $firedAt = date('Y-m-d H:i:s');

        if (!in_array($entityType, ['task', 'event', 'medication', 'gym'], true) || $entityId <= 0 || empty($scheduledFor)) {
            jsonResponse(['success' => false, 'error' => 'Invalid reminder delivery payload'], 400);
        }

        $stmt = $db->prepare("INSERT INTO reminder_deliveries (user_id, entity_type, entity_id, scheduled_for, status, snooze_until, fired_at)
                              VALUES (?, ?, ?, ?, ?, ?, ?)
                              ON DUPLICATE KEY UPDATE status = VALUES(status), snooze_until = VALUES(snooze_until), fired_at = VALUES(fired_at)");
        $stmt->execute([$userId, $entityType, $entityId, $scheduledFor, $status, $snoozeUntil, $firedAt]);

        if (!empty($input['log_notification']) && !empty($input['title']) && !empty($input['message'])) {
            $catMap = ['task' => 'task', 'event' => 'event', 'medication' => 'medication', 'gym' => 'general'];
            $cat = $catMap[$entityType] ?? 'general';
            $nTitle = trim($input['title']);
            $nMsg = trim($input['message']);
            $dupCheck = $db->prepare("SELECT id FROM notifications WHERE user_id = ? AND title = ? AND scheduled_for = ? LIMIT 1");
            $dupCheck->execute([$userId, $nTitle, $scheduledFor]);
            if (!$dupCheck->fetch()) {
                $db->prepare("INSERT INTO notifications (user_id, title, message, category, scheduled_for) VALUES (?, ?, ?, ?, ?)")
                   ->execute([$userId, $nTitle, $nMsg, $cat, $scheduledFor]);
            }
        }

        jsonResponse(['success' => true]);
        break;

    case 'clear_entity':
        $entityType = $input['entity_type'] ?? '';
        $entityId = intval($input['entity_id'] ?? 0);
        if ($entityType && $entityId > 0) {
            clearEntityReminderDeliveries($db, $userId, $entityType, $entityId);
        }
        jsonResponse(['success' => true]);
        break;

    case 'mark_read':
        $id = intval($input['id'] ?? 0);
        if ($id > 0) {
            $db->prepare("UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?")->execute([$id, $userId]);
        } else {
            // Mark all read
            $db->prepare("UPDATE notifications SET is_read = 1 WHERE user_id = ?")->execute([$userId]);
        }
        jsonResponse(['success' => true]);
        break;

    case 'create':
        $title = trim($input['title'] ?? '');
        $message = trim($input['message'] ?? '');
        $category = in_array($input['category'] ?? '', ['medication', 'prayer', 'task', 'event', 'exam', 'gamification', 'general']) ? $input['category'] : 'general';

        if (!empty($title) && !empty($message)) {
            $stmt = $db->prepare("INSERT INTO notifications (user_id, title, message, category) VALUES (?, ?, ?, ?)");
            $stmt->execute([$userId, $title, $message, $category]);
            jsonResponse(['success' => true, 'id' => $db->lastInsertId()]);
        }
        jsonResponse(['success' => false, 'error' => 'Invalid notification data'], 400);
        break;

    default:
        jsonResponse(['error' => 'Invalid notification action'], 400);
}
