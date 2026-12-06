<?php
require_once __DIR__ . '/../config.php';

$user = requireAuth();
$userId = $user['id'];
$db = getDb();

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? ($_POST['action'] ?? 'stats');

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
    case 'stats':
        // Today's study time
        $todayStmt = $db->prepare("SELECT COALESCE(SUM(duration_minutes), 0) as total_minutes, COUNT(*) as sessions_count FROM focus_sessions WHERE user_id = ? AND session_date = ?");
        $todayStmt->execute([$userId, $today]);
        $todayData = $todayStmt->fetch();

        // Last 7 days study time
        $weekStmt = $db->prepare("SELECT COALESCE(SUM(duration_minutes), 0) as total_minutes FROM focus_sessions WHERE user_id = ? AND session_date >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)");
        $weekStmt->execute([$userId]);
        $weekData = $weekStmt->fetch();

        // Recent sessions
        $recStmt = $db->prepare("SELECT * FROM focus_sessions WHERE user_id = ? ORDER BY id DESC LIMIT 10");
        $recStmt->execute([$userId]);
        $recent = $recStmt->fetchAll();

        // Daily breakdown for last 7 days (for chart)
        $chartStmt = $db->prepare("SELECT session_date, COALESCE(SUM(duration_minutes), 0) as minutes 
                                  FROM focus_sessions 
                                  WHERE user_id = ? AND session_date >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) 
                                  GROUP BY session_date 
                                  ORDER BY session_date ASC");
        $chartStmt->execute([$userId]);
        $dailyChart = $chartStmt->fetchAll();

        jsonResponse([
            'success' => true,
            'today_minutes' => intval($todayData['total_minutes']),
            'today_sessions' => intval($todayData['sessions_count']),
            'week_minutes' => intval($weekData['total_minutes']),
            'recent_sessions' => $recent,
            'daily_chart' => $dailyChart,
            'user' => [
                'xp' => $user['xp'],
                'level' => intval(floor($user['xp'] / 100)) + 1,
                'streak' => $user['study_streak']
            ]
        ]);
        break;

    case 'record_session':
        $subject = trim($input['subject'] ?? 'General Focus');
        $duration = intval($input['duration_minutes'] ?? 25);
        $type = $input['session_type'] ?? 'pomodoro_25';
        $notes = trim($input['notes'] ?? '');

        if ($duration < 1) {
            jsonResponse(['success' => false, 'error' => 'Duration must be at least 1 minute.'], 400);
        }

        // Calculate XP: 1 XP per minute of focus
        $xpEarned = max(10, $duration);

        $stmt = $db->prepare("INSERT INTO focus_sessions (user_id, subject, duration_minutes, session_type, xp_earned, notes, session_date) VALUES (?, ?, ?, ?, ?, ?, ?)");
        $stmt->execute([$userId, $subject, $duration, $type, $xpEarned, $notes, $today]);
        $sessId = $db->lastInsertId();

        // Update user XP & Level
        $db->prepare("UPDATE users SET xp = xp + ?, level = FLOOR((xp + ?) / 100) + 1 WHERE id = ?")->execute([$xpEarned, $xpEarned, $userId]);

        jsonResponse([
            'success' => true,
            'session_id' => $sessId,
            'xp_earned' => $xpEarned,
            'message' => "Session saved! You earned +$xpEarned XP."
        ]);
        break;

    case 'leaderboard':
        // Real authenticated users ranked by XP
        $stmt = $db->prepare("SELECT id, name, avatar, xp, level, study_streak,
                             (SELECT COALESCE(SUM(duration_minutes), 0) FROM focus_sessions WHERE user_id = users.id AND session_date >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)) as weekly_study_minutes
                             FROM users 
                             ORDER BY xp DESC, weekly_study_minutes DESC 
                             LIMIT 15");
        $stmt->execute();
        $rankings = $stmt->fetchAll();

        // Also fetch active study rooms
        $rooms = $db->query("SELECT * FROM study_rooms ORDER BY id ASC")->fetchAll();

        jsonResponse([
            'success' => true,
            'leaderboard' => $rankings,
            'current_user_id' => $userId,
            'study_rooms' => $rooms
        ]);
        break;

    case 'join_room':
        $roomId = intval($input['room_id'] ?? 0);
        $db->prepare("UPDATE study_rooms SET active_count = active_count + 1 WHERE id = ?")->execute([$roomId]);
        jsonResponse(['success' => true, 'message' => 'Joined study room']);
        break;

    case 'leave_room':
        $roomId = intval($input['room_id'] ?? 0);
        $db->prepare("UPDATE study_rooms SET active_count = GREATEST(1, active_count - 1) WHERE id = ?")->execute([$roomId]);
        jsonResponse(['success' => true, 'message' => 'Left study room']);
        break;

    default:
        jsonResponse(['error' => 'Invalid study action'], 400);
}
