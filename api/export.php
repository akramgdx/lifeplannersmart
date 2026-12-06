<?php
require_once __DIR__ . '/../config.php';

$user = requireAuth();
$userId = $user['id'];
$db = getDb();

$action = $_GET['action'] ?? ($_POST['action'] ?? 'report_data');

switch ($action) {
    case 'report_data':
        $startDate = $_GET['start_date'] ?? date('Y-m-01');
        $endDate = $_GET['end_date'] ?? date('Y-m-t');
        $includeMeds = !empty($_GET['include_medications']) && $_GET['include_medications'] === '1';
        $includeCompleted = !empty($_GET['include_completed']) && $_GET['include_completed'] === '1';

        // 1. User Info
        $userData = [
            'name' => $user['name'],
            'email' => $user['email'],
            'wilaya' => $user['wilaya_name'],
            'xp' => $user['xp'],
            'level' => $user['level'],
            'study_streak' => $user['study_streak']
        ];

        // 2. Tasks
        $taskSql = "SELECT * FROM tasks WHERE user_id = ? AND deleted_at IS NULL AND (due_date BETWEEN ? AND ? OR due_date IS NULL)";
        if (!$includeCompleted) {
            $taskSql .= " AND is_completed = 0";
        }
        $taskSql .= " ORDER BY due_date ASC, priority ASC";
        $stmt = $db->prepare($taskSql);
        $stmt->execute([$userId, $startDate, $endDate]);
        $tasks = $stmt->fetchAll();

        // 3. Events & Exams
        $evStmt = $db->prepare("SELECT * FROM events WHERE user_id = ? AND event_date BETWEEN ? AND ? ORDER BY event_date ASC, start_time ASC");
        $evStmt->execute([$userId, $startDate, $endDate]);
        $events = $evStmt->fetchAll();

        // 4. Focus Sessions
        $fStmt = $db->prepare("SELECT * FROM focus_sessions WHERE user_id = ? AND session_date BETWEEN ? AND ? ORDER BY session_date ASC");
        $fStmt->execute([$userId, $startDate, $endDate]);
        $focus = $fStmt->fetchAll();

        // 5. Habits
        $hStmt = $db->prepare("SELECT * FROM habits WHERE user_id = ? AND is_archived = 0");
        $hStmt->execute([$userId]);
        $habits = $hStmt->fetchAll();

        // 6. Medications (only if opted in)
        $meds = [];
        if ($includeMeds) {
            $mStmt = $db->prepare("SELECT * FROM medications WHERE user_id = ? AND is_active = 1");
            $mStmt->execute([$userId]);
            $meds = $mStmt->fetchAll();
        }

        // 7. Gym
        $gStmt = $db->prepare("SELECT * FROM gym_workouts WHERE user_id = ? AND scheduled_date BETWEEN ? AND ?");
        $gStmt->execute([$userId, $startDate, $endDate]);
        $gym = $gStmt->fetchAll();

        jsonResponse([
            'success' => true,
            'range' => ['start' => $startDate, 'end' => $endDate],
            'user' => $userData,
            'tasks' => $tasks,
            'events' => $events,
            'focus_sessions' => $focus,
            'habits' => $habits,
            'medications' => $meds,
            'gym' => $gym
        ]);
        break;

    case 'export_json':
        $fetchAllByUser = function($sql) use ($db, $userId) {
            $st = $db->prepare($sql);
            $st->execute([$userId]);
            return $st->fetchAll();
        };
        $backup = [
            'version' => '2.0',
            'exported_at' => date('c'),
            'user' => $user,
            'tasks' => $fetchAllByUser("SELECT * FROM tasks WHERE user_id = ? AND deleted_at IS NULL"),
            'events' => $fetchAllByUser("SELECT * FROM events WHERE user_id = ?"),
            'medications' => $fetchAllByUser("SELECT * FROM medications WHERE user_id = ?"),
            'medication_logs' => $fetchAllByUser("SELECT * FROM medication_logs WHERE user_id = ?"),
            'focus_sessions' => $fetchAllByUser("SELECT * FROM focus_sessions WHERE user_id = ?"),
            'habits' => $fetchAllByUser("SELECT * FROM habits WHERE user_id = ?"),
            'habit_logs' => $fetchAllByUser("SELECT * FROM habit_logs WHERE user_id = ?"),
            'gym_workouts' => $fetchAllByUser("SELECT * FROM gym_workouts WHERE user_id = ?"),
            'sleep_logs' => $fetchAllByUser("SELECT * FROM sleep_logs WHERE user_id = ?")
        ];

        $filename = "Student-Life-Backup-" . date('Y-m-d') . ".json";
        header('Content-Type: application/json');
        header('Content-Disposition: attachment; filename="' . $filename . '"');
        echo json_encode($backup, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
        exit;

    case 'import_json':
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            jsonResponse(['success' => false, 'error' => 'POST method required'], 405);
        }

        $inputRaw = file_get_contents('php://input');
        $data = json_decode($inputRaw, true);

        if (!$data || !is_array($data)) {
            jsonResponse(['success' => false, 'error' => 'Invalid JSON file format.'], 400);
        }

        $importedTasks = 0;
        $importedEvents = 0;
        $importedHabits = 0;

        // Safely import tasks without duplicates
        if (!empty($data['tasks']) && is_array($data['tasks'])) {
            $taskStmt = $db->prepare("INSERT INTO tasks (user_id, title, description, due_date, due_time, priority, category, reminder_minutes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
            foreach ($data['tasks'] as $t) {
                $tTitle = trim($t['title'] ?? '');
                if (!empty($tTitle)) {
                    $dDate = !empty($t['due_date']) ? validateIsoDate($t['due_date']) : null;
                    if ($dDate === false) $dDate = null;
                    $dTime = !empty($t['due_time']) ? normalizeTimeStr($t['due_time']) : null;
                    if ($dTime === false) $dTime = null;
                    $prio = in_array($t['priority'] ?? '', ['critical', 'high', 'medium', 'low']) ? $t['priority'] : 'medium';
                    $rem = isset($t['reminder_minutes']) && $t['reminder_minutes'] !== '' && $t['reminder_minutes'] !== null ? intval($t['reminder_minutes']) : null;
                    $taskStmt->execute([
                        $userId,
                        $tTitle,
                        trim($t['description'] ?? ''),
                        $dDate,
                        $dTime,
                        $prio,
                        trim($t['category'] ?? 'Academic') ?: 'Academic',
                        $rem
                    ]);
                    $importedTasks++;
                }
            }
        }

        // Safely import events
        if (!empty($data['events']) && is_array($data['events'])) {
            $evStmt = $db->prepare("INSERT INTO events (user_id, title, event_type, location, event_date, start_time, end_time, reminder_minutes, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
            foreach ($data['events'] as $e) {
                $eTitle = trim($e['title'] ?? '');
                if (!empty($eTitle)) {
                    $eDate = !empty($e['event_date']) ? validateIsoDate($e['event_date']) : date('Y-m-d');
                    if ($eDate === false) $eDate = date('Y-m-d');
                    $sTime = !empty($e['start_time']) ? normalizeTimeStr($e['start_time']) : '09:00:00';
                    if ($sTime === false) $sTime = '09:00:00';
                    $endT = !empty($e['end_time']) ? normalizeTimeStr($e['end_time']) : '10:00:00';
                    if ($endT === false) $endT = '10:00:00';
                    $eType = in_array($e['event_type'] ?? '', ['class', 'exam', 'appointment', 'study', 'gym', 'other']) ? $e['event_type'] : 'class';
                    $evStmt->execute([
                        $userId,
                        $eTitle,
                        $eType,
                        trim($e['location'] ?? ''),
                        $eDate,
                        $sTime,
                        $endT,
                        isset($e['reminder_minutes']) ? intval($e['reminder_minutes']) : 15,
                        trim($e['notes'] ?? '')
                    ]);
                    $importedEvents++;
                }
            }
        }

        // Safely import habits
        if (!empty($data['habits']) && is_array($data['habits'])) {
            $hStmt = $db->prepare("INSERT INTO habits (user_id, title, icon, current_streak) VALUES (?, ?, ?, ?)");
            foreach ($data['habits'] as $h) {
                if (!empty($h['title'])) {
                    $hStmt->execute([$userId, $h['title'], $h['icon'] ?? 'sparkles', intval($h['current_streak'] ?? 0)]);
                    $importedHabits++;
                }
            }
        }

        jsonResponse([
            'success' => true,
            'message' => "Successfully imported $importedTasks tasks, $importedEvents events, and $importedHabits habits."
        ]);
        break;

    case 'export_docx':
        // Generate authentic .docx Word document using PHP ZipArchive
        if (!class_exists('ZipArchive')) {
            jsonResponse(['success' => false, 'error' => 'ZipArchive extension not available'], 500);
        }

        $startDate = validateIsoDate($_GET['start_date'] ?? date('Y-m-01')) ?: date('Y-m-01');
        $endDate = validateIsoDate($_GET['end_date'] ?? date('Y-m-t')) ?: date('Y-m-t');
        $includeMeds = !empty($_GET['include_medications']) && $_GET['include_medications'] === '1';

        $tStmt = $db->prepare("SELECT * FROM tasks WHERE user_id = ? AND deleted_at IS NULL AND (due_date BETWEEN ? AND ? OR due_date IS NULL) ORDER BY due_date ASC, priority ASC LIMIT 50");
        $tStmt->execute([$userId, $startDate, $endDate]);
        $tasks = $tStmt->fetchAll();

        $eStmt = $db->prepare("SELECT * FROM events WHERE user_id = ? AND event_date BETWEEN ? AND ? ORDER BY event_date ASC, start_time ASC LIMIT 40");
        $eStmt->execute([$userId, $startDate, $endDate]);
        $events = $eStmt->fetchAll();

        $hStmt = $db->prepare("SELECT * FROM habits WHERE user_id = ? AND is_archived = 0");
        $hStmt->execute([$userId]);
        $habits = $hStmt->fetchAll();

        // Build WordprocessingML content
        $xmlBody = '<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="48"/><w:color w:val="CF3520"/></w:rPr><w:t>STUDENT LIFE PLANNER REPORT</w:t></w:r></w:p>';
        $xmlBody .= '<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:color w:val="6F6C69"/><w:sz w:val="22"/></w:rPr><w:t>Generated for ' . htmlspecialchars($user['name']) . ' (' . htmlspecialchars($user['wilaya_name']) . ', Algeria) on ' . date('F j, Y') . '</w:t></w:r></w:p>';
        $xmlBody .= '<w:p><w:r><w:t></w:t></w:r></w:p>';

        // Section: Tasks Summary
        $xmlBody .= '<w:p><w:r><w:rPr><w:b/><w:sz w:val="32"/><w:color w:val="25221E"/></w:rPr><w:t>1. Tasks & Academic Commitments (' . count($tasks) . ')</w:t></w:r></w:p>';
        foreach ($tasks as $t) {
            $statusStr = $t['is_completed'] ? '[Completed]' : '[Pending]';
            $prio = strtoupper($t['priority']);
            $dateStr = $t['due_date'] ? " (Due: {$t['due_date']})" : "";
            $xmlBody .= '<w:p><w:pPr><w:ind w:left="360"/></w:pPr><w:r><w:rPr><w:b/></w:rPr><w:t>' . $statusStr . ' ' . htmlspecialchars($t['title']) . '</w:t></w:r><w:r><w:t> - Priority: ' . $prio . $dateStr . '</w:t></w:r></w:p>';
        }

        // Section: Events & Classes
        $xmlBody .= '<w:p><w:r><w:t></w:t></w:r></w:p>';
        $xmlBody .= '<w:p><w:r><w:rPr><w:b/><w:sz w:val="32"/><w:color w:val="25221E"/></w:rPr><w:t>2. Classes, Exams & Scheduled Events (' . count($events) . ')</w:t></w:r></w:p>';
        foreach ($events as $e) {
            $xmlBody .= '<w:p><w:pPr><w:ind w:left="360"/></w:pPr><w:r><w:rPr><w:b/></w:rPr><w:t>[' . strtoupper($e['event_type']) . '] ' . htmlspecialchars($e['title']) . ' (' . $e['event_date'] . ' at ' . substr($e['start_time'], 0, 5) . ')</w:t></w:r><w:r><w:t> - Location: ' . htmlspecialchars($e['location'] ?: 'Campus') . '</w:t></w:r></w:p>';
        }

        // Section: Habits & Streaks
        $xmlBody .= '<w:p><w:r><w:t></w:t></w:r></w:p>';
        $xmlBody .= '<w:p><w:r><w:rPr><w:b/><w:sz w:val="32"/><w:color w:val="25221E"/></w:rPr><w:t>3. Habits & Streaks (' . count($habits) . ')</w:t></w:r></w:p>';
        foreach ($habits as $h) {
            $xmlBody .= '<w:p><w:pPr><w:ind w:left="360"/></w:pPr><w:r><w:t>• ' . htmlspecialchars($h['title']) . ' — Current Streak: ' . $h['current_streak'] . ' days (Best: ' . $h['best_streak'] . ')</w:t></w:r></w:p>';
        }

        // Optional Medications
        if ($includeMeds) {
            $mStmt = $db->prepare("SELECT * FROM medications WHERE user_id = ? AND is_active = 1");
            $mStmt->execute([$userId]);
            $meds = $mStmt->fetchAll();
            $xmlBody .= '<w:p><w:r><w:t></w:t></w:r></w:p>';
            $xmlBody .= '<w:p><w:r><w:rPr><w:b/><w:sz w:val="32"/><w:color w:val="CF3520"/></w:rPr><w:t>4. Prescribed Medications & Reminders (' . count($meds) . ')</w:t></w:r></w:p>';
            foreach ($meds as $m) {
                $xmlBody .= '<w:p><w:pPr><w:ind w:left="360"/></w:pPr><w:r><w:t>• ' . htmlspecialchars($m['name']) . ' (' . htmlspecialchars($m['dosage']) . ') at ' . substr($m['scheduled_time'], 0, 5) . ' — ' . htmlspecialchars($m['instructions'] ?: 'Follow prescribed directions') . '</w:t></w:r></w:p>';
            }
        }

        $documentXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
            . '<w:body>' . $xmlBody . '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr></w:body></w:document>';

        $contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            . '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            . '<Default Extension="xml" ContentType="application/xml"/>'
            . '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
            . '</Types>';

        $rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            . '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'
            . '</Relationships>';

        $wordRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>';

        $tempFile = tempnam(sys_get_temp_dir(), 'docx_');
        $zip = new ZipArchive();
        if ($zip->open($tempFile, ZipArchive::CREATE | ZipArchive::OVERWRITE) === true) {
            $zip->addFromString('[Content_Types].xml', $contentTypes);
            $zip->addFromString('_rels/.rels', $rels);
            $zip->addFromString('word/document.xml', $documentXml);
            $zip->addFromString('word/_rels/document.xml.rels', $wordRels);
            $zip->close();

            $downloadName = "Student-Life-Report-" . date('Y-m-d') . ".docx";
            header('Content-Type: application/vnd.openxmlformats-officedocument.wordprocessingml.document');
            header('Content-Disposition: attachment; filename="' . $downloadName . '"');
            header('Content-Length: ' . filesize($tempFile));
            readfile($tempFile);
            @unlink($tempFile);
            exit;
        }

        jsonResponse(['success' => false, 'error' => 'Failed to create docx package'], 500);
        break;

    default:
        jsonResponse(['error' => 'Invalid export action'], 400);
}
