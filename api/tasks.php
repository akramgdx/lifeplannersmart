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

function validateDateStr($dateStr) {
    if ($dateStr === null || $dateStr === '') return null;
    $d = DateTime::createFromFormat('Y-m-d', $dateStr);
    if (!$d || $d->format('Y-m-d') !== $dateStr) {
        return false;
    }
    return $dateStr;
}

switch ($action) {
    case 'list':
        $filter   = $_GET['filter'] ?? 'all';
        $search   = trim($_GET['search'] ?? '');
        $priority = $_GET['priority'] ?? '';
        $category = $_GET['category'] ?? '';
        $sort     = $_GET['sort'] ?? 'smart';

        $sql = "SELECT t.*, 
                (SELECT COUNT(*) FROM subtasks WHERE task_id = t.id) as subtasks_total,
                (SELECT COUNT(*) FROM subtasks WHERE task_id = t.id AND is_completed = 1) as subtasks_completed
                FROM tasks t WHERE t.user_id = ?";
        $params = [$userId];

        if ($filter === 'trash') {
            $sql .= " AND t.deleted_at IS NOT NULL";
        } else {
            $sql .= " AND t.deleted_at IS NULL";
            if ($filter === 'archived') {
                $sql .= " AND t.is_archived = 1";
            } else {
                $sql .= " AND t.is_archived = 0";
                if ($filter === 'today') {
                    $sql .= " AND t.due_date = CURDATE()";
                } elseif ($filter === 'upcoming') {
                    $sql .= " AND (t.due_date > CURDATE() OR (t.due_date IS NULL AND t.is_completed = 0))";
                } elseif ($filter === 'overdue') {
                    $sql .= " AND t.due_date < CURDATE() AND t.is_completed = 0";
                } elseif ($filter === 'completed') {
                    $sql .= " AND t.is_completed = 1";
                } elseif ($filter === 'pending') {
                    $sql .= " AND t.is_completed = 0";
                }
            }
        }

        if (!empty($priority)) {
            $sql .= " AND t.priority = ?";
            $params[] = $priority;
        }

        if (!empty($category)) {
            $sql .= " AND t.category = ?";
            $params[] = $category;
        }

        if (!empty($search)) {
            $sql .= " AND (t.title LIKE ? OR t.description LIKE ? OR t.tags LIKE ? OR t.category LIKE ?)";
            $params[] = "%$search%";
            $params[] = "%$search%";
            $params[] = "%$search%";
            $params[] = "%$search%";
        }

        switch ($sort) {
            case 'manual':
                $sql .= " ORDER BY t.is_completed ASC, t.sort_order ASC, t.id DESC";
                break;
            case 'due_date':
                $sql .= " ORDER BY t.is_completed ASC, (t.due_date IS NULL) ASC, t.due_date ASC, t.due_time ASC, t.id DESC";
                break;
            case 'priority':
                $sql .= " ORDER BY t.is_completed ASC, CASE t.priority WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 WHEN 'low' THEN 4 ELSE 5 END, t.due_date ASC, t.id DESC";
                break;
            case 'title':
                $sql .= " ORDER BY t.is_completed ASC, t.title ASC";
                break;
            case 'created':
                $sql .= " ORDER BY t.id DESC";
                break;
            case 'smart':
            default:
                $sql .= " ORDER BY t.is_completed ASC, t.sort_order ASC,
                         CASE t.priority
                             WHEN 'critical' THEN 1
                             WHEN 'high' THEN 2
                             WHEN 'medium' THEN 3
                             WHEN 'low' THEN 4
                             ELSE 5
                         END,
                         (t.due_date IS NULL) ASC, t.due_date ASC, t.due_time ASC, t.id DESC";
                break;
        }

        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        $tasks = $stmt->fetchAll();

        if (!empty($tasks)) {
            $taskIds = array_column($tasks, 'id');
            $inClause = implode(',', array_fill(0, count($taskIds), '?'));
            $subStmt = $db->prepare("SELECT * FROM subtasks WHERE task_id IN ($inClause) ORDER BY id ASC");
            $subStmt->execute($taskIds);
            $allSubtasks = $subStmt->fetchAll();

            $subtasksByTask = [];
            foreach ($allSubtasks as $s) {
                $subtasksByTask[$s['task_id']][] = $s;
            }

            foreach ($tasks as &$t) {
                $t['subtasks'] = $subtasksByTask[$t['id']] ?? [];
            }
        }

        jsonResponse(['success' => true, 'tasks' => $tasks]);
        break;

    case 'create':
        $title = trim($input['title'] ?? '');
        if (empty($title)) {
            jsonResponse(['success' => false, 'error' => 'Task title is required.'], 400);
        }

        $dueDate = validateDateStr($input['due_date'] ?? null);
        if ($dueDate === false) {
            jsonResponse(['success' => false, 'error' => 'Invalid due date format. Use YYYY-MM-DD.'], 400);
        }

        $desc = trim($input['description'] ?? '');
        $dueTime = !empty($input['due_time']) ? normalizeTimeStr($input['due_time']) : null;
        if ($dueTime === false) {
            jsonResponse(['success' => false, 'error' => 'Invalid due time format. Use HH:MM.'], 400);
        }
        $duration = max(5, min(600, intval($input['duration_minutes'] ?? 30)));
        $priority = in_array($input['priority'] ?? '', ['critical', 'high', 'medium', 'low']) ? $input['priority'] : 'medium';
        $category = trim($input['category'] ?? 'Academic') ?: 'Academic';
        $tags = trim($input['tags'] ?? '');
        $reminderMinutes = isset($input['reminder_minutes']) && $input['reminder_minutes'] !== '' && $input['reminder_minutes'] !== null ? intval($input['reminder_minutes']) : null;
        $allowedRules = ['daily', 'weekly', 'monthly'];
        $recurrenceRule = in_array($input['recurrence_rule'] ?? '', $allowedRules) ? $input['recurrence_rule'] : null;
        $isRecurring = (!empty($input['is_recurring']) && $recurrenceRule) ? 1 : 0;

        // Place new task at top or bottom cleanly
        $maxStmt = $db->prepare("SELECT COALESCE(MAX(sort_order), 0) FROM tasks WHERE user_id = ?");
        $maxStmt->execute([$userId]);
        $maxOrder = (int)$maxStmt->fetchColumn();

        $stmt = $db->prepare("INSERT INTO tasks (user_id, title, description, due_date, due_time, duration_minutes, priority, category, tags, reminder_minutes, is_recurring, recurrence_rule, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
        $stmt->execute([$userId, $title, $desc, $dueDate, $dueTime, $duration, $priority, $category, $tags, $reminderMinutes, $isRecurring, $recurrenceRule, $maxOrder + 1]);
        $taskId = $db->lastInsertId();

        if (!empty($input['subtasks']) && is_array($input['subtasks'])) {
            $subInsert = $db->prepare("INSERT INTO subtasks (task_id, title, is_completed) VALUES (?, ?, ?)");
            foreach ($input['subtasks'] as $st) {
                $stTitle = is_array($st) ? ($st['title'] ?? '') : $st;
                $stDone = is_array($st) && !empty($st['is_completed']) ? 1 : 0;
                if (!empty(trim($stTitle))) {
                    $subInsert->execute([$taskId, trim($stTitle), $stDone]);
                }
            }
        }

        // Auto-create project if user typed a new category
        $db->prepare("INSERT IGNORE INTO projects (user_id, name, color, icon) VALUES (?, ?, '#4f46e5', 'folder')")->execute([$userId, $category]);

        jsonResponse(['success' => true, 'task_id' => $taskId, 'message' => 'Task created successfully']);
        break;

    case 'update':
        $taskId = intval($input['id'] ?? 0);
        $stmt = $db->prepare("SELECT * FROM tasks WHERE id = ? AND user_id = ? AND deleted_at IS NULL");
        $stmt->execute([$taskId, $userId]);
        $existing = $stmt->fetch();
        if (!$existing) {
            jsonResponse(['success' => false, 'error' => 'Task not found'], 404);
        }

        $title = trim($input['title'] ?? '');
        if (empty($title)) {
            jsonResponse(['success' => false, 'error' => 'Task title cannot be empty.'], 400);
        }

        $dueDate = validateDateStr($input['due_date'] ?? null);
        if ($dueDate === false) {
            jsonResponse(['success' => false, 'error' => 'Invalid due date format.'], 400);
        }

        $desc = trim($input['description'] ?? '');
        $dueTime = !empty($input['due_time']) ? normalizeTimeStr($input['due_time']) : null;
        if ($dueTime === false) {
            jsonResponse(['success' => false, 'error' => 'Invalid due time format. Use HH:MM.'], 400);
        }
        $duration = max(5, min(600, intval($input['duration_minutes'] ?? 30)));
        $priority = in_array($input['priority'] ?? '', ['critical', 'high', 'medium', 'low']) ? $input['priority'] : 'medium';
        $category = trim($input['category'] ?? 'Academic') ?: 'Academic';
        $tags = trim($input['tags'] ?? '');
        $reminderMinutes = isset($input['reminder_minutes']) && $input['reminder_minutes'] !== '' && $input['reminder_minutes'] !== null ? intval($input['reminder_minutes']) : null;
        $allowedRules = ['daily', 'weekly', 'monthly'];
        $recurrenceRule = array_key_exists('recurrence_rule', $input)
            ? (in_array($input['recurrence_rule'], $allowedRules) ? $input['recurrence_rule'] : null)
            : $existing['recurrence_rule'];
        $isRecurring = array_key_exists('is_recurring', $input)
            ? ((!empty($input['is_recurring']) && $recurrenceRule) ? 1 : 0)
            : (int)$existing['is_recurring'];

        $upd = $db->prepare("UPDATE tasks SET title = ?, description = ?, due_date = ?, due_time = ?, duration_minutes = ?, priority = ?, category = ?, tags = ?, reminder_minutes = ?, is_recurring = ?, recurrence_rule = ? WHERE id = ? AND user_id = ?");
        $upd->execute([$title, $desc, $dueDate, $dueTime, $duration, $priority, $category, $tags, $reminderMinutes, $isRecurring, $recurrenceRule, $taskId, $userId]);

        clearEntityReminderDeliveries($db, $userId, 'task', $taskId);

        if (isset($input['subtasks']) && is_array($input['subtasks'])) {
            $db->prepare("DELETE FROM subtasks WHERE task_id = ?")->execute([$taskId]);
            $subInsert = $db->prepare("INSERT INTO subtasks (task_id, title, is_completed) VALUES (?, ?, ?)");
            foreach ($input['subtasks'] as $st) {
                $stTitle = is_array($st) ? ($st['title'] ?? '') : $st;
                $stDone = is_array($st) && !empty($st['is_completed']) ? 1 : 0;
                if (!empty(trim($stTitle))) {
                    $subInsert->execute([$taskId, trim($stTitle), $stDone]);
                }
            }
        }

        $db->prepare("INSERT IGNORE INTO projects (user_id, name, color, icon) VALUES (?, ?, '#4f46e5', 'folder')")->execute([$userId, $category]);

        jsonResponse(['success' => true, 'message' => 'Task updated successfully']);
        break;

    case 'toggle':
        $taskId = intval($input['id'] ?? 0);
        $stmt = $db->prepare("SELECT * FROM tasks WHERE id = ? AND user_id = ? AND deleted_at IS NULL");
        $stmt->execute([$taskId, $userId]);
        $curr = $stmt->fetch();
        if (!$curr) {
            jsonResponse(['success' => false, 'error' => 'Task not found'], 404);
        }

        $newVal = $curr['is_completed'] ? 0 : 1;
        $completedAt = $newVal ? date('Y-m-d H:i:s') : null;

        $upd = $db->prepare("UPDATE tasks SET is_completed = ?, completed_at = ? WHERE id = ? AND user_id = ?");
        $upd->execute([$newVal, $completedAt, $taskId, $userId]);

        $xpEarned = 0;
        $nextTaskId = null;
        if ($newVal === 1) {
            $xpEarned = 15;
            $db->prepare("UPDATE users SET xp = xp + 15, level = FLOOR((xp + 15) / 100) + 1 WHERE id = ?")->execute([$userId]);

            // If recurring task completed, spawn next scheduled occurrence automatically
            if (!empty($curr['is_recurring']) && !empty($curr['recurrence_rule'])) {
                $baseDate = $curr['due_date'] ?: date('Y-m-d');
                $nextDate = null;
                if ($curr['recurrence_rule'] === 'daily') $nextDate = date('Y-m-d', strtotime($baseDate . ' +1 day'));
                elseif ($curr['recurrence_rule'] === 'weekly') $nextDate = date('Y-m-d', strtotime($baseDate . ' +7 days'));
                elseif ($curr['recurrence_rule'] === 'monthly') $nextDate = date('Y-m-d', strtotime($baseDate . ' +1 month'));
                if ($nextDate) {
                    $dupCheck = $db->prepare("SELECT id FROM tasks WHERE user_id = ? AND title = ? AND due_date = ? AND deleted_at IS NULL AND is_completed = 0 LIMIT 1");
                    $dupCheck->execute([$userId, $curr['title'], $nextDate]);
                    if (!$dupCheck->fetch()) {
                        $insNext = $db->prepare("INSERT INTO tasks (user_id, title, description, due_date, due_time, duration_minutes, priority, category, tags, reminder_minutes, is_recurring, recurrence_rule, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)");
                        $insNext->execute([
                            $userId, $curr['title'], $curr['description'], $nextDate, $curr['due_time'],
                            $curr['duration_minutes'], $curr['priority'], $curr['category'], $curr['tags'],
                            $curr['reminder_minutes'], $curr['recurrence_rule'], intval($curr['sort_order'])
                        ]);
                        $nextTaskId = $db->lastInsertId();
                    }
                }
            }
        }

        $uStats = $db->prepare("SELECT xp, level FROM users WHERE id = ?");
        $uStats->execute([$userId]);
        $stats = $uStats->fetch();

        jsonResponse([
            'success' => true,
            'is_completed' => $newVal,
            'xp_earned' => $xpEarned,
            'next_task_id' => $nextTaskId,
            'xp' => (int)$stats['xp'],
            'level' => (int)$stats['level']
        ]);
        break;

    case 'duplicate':
        $taskId = intval($input['id'] ?? 0);
        $stmt = $db->prepare("SELECT * FROM tasks WHERE id = ? AND user_id = ? AND deleted_at IS NULL");
        $stmt->execute([$taskId, $userId]);
        $orig = $stmt->fetch();
        if (!$orig) {
            jsonResponse(['success' => false, 'error' => 'Task not found'], 404);
        }

        $newTitle = $orig['title'] . ' (Copy)';
        $ins = $db->prepare("INSERT INTO tasks (user_id, title, description, due_date, due_time, duration_minutes, priority, category, tags, reminder_minutes, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
        $ins->execute([
            $userId,
            $newTitle,
            $orig['description'],
            $orig['due_date'],
            $orig['due_time'],
            $orig['duration_minutes'],
            $orig['priority'],
            $orig['category'],
            $orig['tags'],
            $orig['reminder_minutes'],
            intval($orig['sort_order']) + 1
        ]);
        $newId = $db->lastInsertId();

        $subStmt = $db->prepare("SELECT title FROM subtasks WHERE task_id = ? ORDER BY id ASC");
        $subStmt->execute([$taskId]);
        $subInsert = $db->prepare("INSERT INTO subtasks (task_id, title, is_completed) VALUES (?, ?, 0)");
        foreach ($subStmt->fetchAll() as $sub) {
            $subInsert->execute([$newId, $sub['title']]);
        }

        jsonResponse(['success' => true, 'task_id' => $newId, 'message' => 'Task duplicated']);
        break;

    case 'delete':
        $taskId = intval($input['id'] ?? 0);
        $permanent = !empty($input['permanent']);
        clearEntityReminderDeliveries($db, $userId, 'task', $taskId);
        if ($permanent) {
            $db->prepare("DELETE FROM tasks WHERE id = ? AND user_id = ?")->execute([$taskId, $userId]);
            jsonResponse(['success' => true, 'message' => 'Task permanently deleted']);
        } else {
            $db->prepare("UPDATE tasks SET deleted_at = NOW() WHERE id = ? AND user_id = ?")->execute([$taskId, $userId]);
            jsonResponse(['success' => true, 'task_id' => $taskId, 'message' => 'Task moved to trash (Undo available)']);
        }
        break;

    case 'restore':
        $taskId = intval($input['id'] ?? 0);
        $db->prepare("UPDATE tasks SET deleted_at = NULL WHERE id = ? AND user_id = ?")->execute([$taskId, $userId]);
        jsonResponse(['success' => true, 'message' => 'Task restored']);
        break;

    case 'reorder':
        $orderedIds = $input['ordered_ids'] ?? [];
        if (!is_array($orderedIds) || empty($orderedIds)) {
            jsonResponse(['success' => false, 'error' => 'ordered_ids array required'], 400);
        }
        $upd = $db->prepare("UPDATE tasks SET sort_order = ? WHERE id = ? AND user_id = ?");
        foreach ($orderedIds as $idx => $tid) {
            $upd->execute([$idx + 1, intval($tid), $userId]);
        }
        jsonResponse(['success' => true, 'message' => 'Order updated']);
        break;

    case 'bulk':
        $ids = array_map('intval', $input['ids'] ?? []);
        $bulkAction = $input['bulk_action'] ?? '';
        if (empty($ids)) {
            jsonResponse(['success' => false, 'error' => 'No tasks selected'], 400);
        }
        $placeholders = implode(',', array_fill(0, count($ids), '?'));
        $params = array_merge($ids, [$userId]);

        if ($bulkAction === 'complete') {
            $stmt = $db->prepare("UPDATE tasks SET is_completed = 1, completed_at = NOW() WHERE id IN ($placeholders) AND user_id = ?");
            $stmt->execute($params);
            $xpGain = count($ids) * 15;
            $db->prepare("UPDATE users SET xp = xp + ?, level = FLOOR((xp + ?) / 100) + 1 WHERE id = ?")->execute([$xpGain, $xpGain, $userId]);
        } elseif ($bulkAction === 'uncomplete') {
            $stmt = $db->prepare("UPDATE tasks SET is_completed = 0, completed_at = NULL WHERE id IN ($placeholders) AND user_id = ?");
            $stmt->execute($params);
        } elseif ($bulkAction === 'delete') {
            $stmt = $db->prepare("UPDATE tasks SET deleted_at = NOW() WHERE id IN ($placeholders) AND user_id = ?");
            $stmt->execute($params);
        } elseif ($bulkAction === 'restore') {
            $stmt = $db->prepare("UPDATE tasks SET deleted_at = NULL WHERE id IN ($placeholders) AND user_id = ?");
            $stmt->execute($params);
        } elseif ($bulkAction === 'priority') {
            $prio = in_array($input['value'] ?? '', ['critical', 'high', 'medium', 'low']) ? $input['value'] : 'medium';
            $stmt = $db->prepare("UPDATE tasks SET priority = ? WHERE id IN ($placeholders) AND user_id = ?");
            $stmt->execute(array_merge([$prio], $params));
        } elseif ($bulkAction === 'category') {
            $cat = trim($input['value'] ?? 'Academic') ?: 'Academic';
            $stmt = $db->prepare("UPDATE tasks SET category = ? WHERE id IN ($placeholders) AND user_id = ?");
            $stmt->execute(array_merge([$cat], $params));
        } else {
            jsonResponse(['success' => false, 'error' => 'Invalid bulk action'], 400);
        }

        jsonResponse(['success' => true, 'affected' => count($ids), 'message' => 'Bulk update complete']);
        break;

    case 'subtask_toggle':
        $subId = intval($input['subtask_id'] ?? 0);
        $stmt = $db->prepare("SELECT s.id, s.is_completed FROM subtasks s JOIN tasks t ON s.task_id = t.id WHERE s.id = ? AND t.user_id = ?");
        $stmt->execute([$subId, $userId]);
        $sub = $stmt->fetch();
        if (!$sub) {
            jsonResponse(['success' => false, 'error' => 'Subtask not found'], 404);
        }

        $newVal = $sub['is_completed'] ? 0 : 1;
        $db->prepare("UPDATE subtasks SET is_completed = ? WHERE id = ?")->execute([$newVal, $subId]);
        jsonResponse(['success' => true, 'is_completed' => $newVal]);
        break;

    case 'subtask_add':
        $taskId = intval($input['task_id'] ?? 0);
        $title = trim($input['title'] ?? '');
        if (empty($title)) {
            jsonResponse(['success' => false, 'error' => 'Subtask title is required'], 400);
        }
        $check = $db->prepare("SELECT id FROM tasks WHERE id = ? AND user_id = ?");
        $check->execute([$taskId, $userId]);
        if (!$check->fetch()) {
            jsonResponse(['success' => false, 'error' => 'Task not found'], 404);
        }

        $ins = $db->prepare("INSERT INTO subtasks (task_id, title) VALUES (?, ?)");
        $ins->execute([$taskId, $title]);
        jsonResponse(['success' => true, 'id' => $db->lastInsertId(), 'title' => $title, 'is_completed' => 0]);
        break;

    case 'subtask_delete':
        $subId = intval($input['subtask_id'] ?? 0);
        $stmt = $db->prepare("SELECT s.id FROM subtasks s JOIN tasks t ON s.task_id = t.id WHERE s.id = ? AND t.user_id = ?");
        $stmt->execute([$subId, $userId]);
        if (!$stmt->fetch()) {
            jsonResponse(['success' => false, 'error' => 'Subtask not found'], 404);
        }
        $db->prepare("DELETE FROM subtasks WHERE id = ?")->execute([$subId]);
        jsonResponse(['success' => true]);
        break;

    case 'projects_list':
        ensureUserProjects($db, $userId);
        $stmt = $db->prepare("SELECT p.*, 
            (SELECT COUNT(*) FROM tasks t WHERE t.user_id = p.user_id AND t.category = p.name AND t.deleted_at IS NULL) as total_tasks,
            (SELECT COUNT(*) FROM tasks t WHERE t.user_id = p.user_id AND t.category = p.name AND t.is_completed = 1 AND t.deleted_at IS NULL) as completed_tasks
            FROM projects p WHERE p.user_id = ? ORDER BY p.id ASC");
        $stmt->execute([$userId]);
        jsonResponse(['success' => true, 'projects' => $stmt->fetchAll()]);
        break;

    case 'project_create':
        $name = trim($input['name'] ?? '');
        if (empty($name)) {
            jsonResponse(['success' => false, 'error' => 'Project name is required'], 400);
        }
        $color = trim($input['color'] ?? '#4f46e5');
        $icon = trim($input['icon'] ?? 'folder');
        $desc = trim($input['description'] ?? '');

        $stmt = $db->prepare("INSERT INTO projects (user_id, name, color, icon, description) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE color = VALUES(color), icon = VALUES(icon), description = VALUES(description)");
        $stmt->execute([$userId, $name, $color, $icon, $desc]);
        jsonResponse(['success' => true, 'id' => $db->lastInsertId(), 'message' => 'Project saved']);
        break;

    case 'project_delete':
        $id = intval($input['id'] ?? 0);
        $db->prepare("DELETE FROM projects WHERE id = ? AND user_id = ?")->execute([$id, $userId]);
        jsonResponse(['success' => true, 'message' => 'Project deleted']);
        break;

    default:
        jsonResponse(['error' => 'Invalid task action'], 400);
}
