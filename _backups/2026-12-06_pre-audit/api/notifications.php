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
        $stmt = $db->prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 30");
        $stmt->execute([$userId]);
        $notifs = $stmt->fetchAll();

        $unreadCount = intval($db->query("SELECT COUNT(*) FROM notifications WHERE user_id = $userId AND is_read = 0")->fetchColumn());

        jsonResponse([
            'success' => true,
            'notifications' => $notifs,
            'unread_count' => $unreadCount
        ]);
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
