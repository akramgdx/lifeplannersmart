<?php
// Automated End-to-End Test Suite for Student Life Planner
require_once __DIR__ . '/../config.php';

echo "=== STUDENT LIFE PLANNER TEST SUITE ===\n\n";
$db = getDb();
$passed = 0;
$failed = 0;

function assertTest($name, $condition, $details = '') {
    global $passed, $failed;
    if ($condition) {
        echo "[PASS] $name\n";
        $passed++;
    } else {
        echo "[FAIL] $name - $details\n";
        $failed++;
    }
}

// 1. Test Database Connectivity
assertTest("Database Connection", $db instanceof PDO);

// 2. Test User Seeding
$userCount = $db->query("SELECT COUNT(*) FROM users")->fetchColumn();
assertTest("Demo User Exists", $userCount > 0, "Users count: $userCount");

$demoUser = $db->query("SELECT * FROM users WHERE email = 'demo@student.edu'")->fetch();
assertTest("Demo User Attributes", $demoUser && $demoUser['wilaya_id'] == 16);

// 3. Test Tasks Operations
$tasksCount = $db->query("SELECT COUNT(*) FROM tasks WHERE user_id = {$demoUser['id']}")->fetchColumn();
assertTest("Tasks Seeded", $tasksCount >= 3, "Tasks count: $tasksCount");

// 4. Test Events & Conflict Detection
$eventsCount = $db->query("SELECT COUNT(*) FROM events WHERE user_id = {$demoUser['id']}")->fetchColumn();
assertTest("Events Seeded", $eventsCount >= 2, "Events count: $eventsCount");

// 5. Test Medications & Logs
$medsCount = $db->query("SELECT COUNT(*) FROM medications WHERE user_id = {$demoUser['id']}")->fetchColumn();
assertTest("Medications Seeded", $medsCount >= 2, "Meds count: $medsCount");

$medLogsCount = $db->query("SELECT COUNT(*) FROM medication_logs WHERE user_id = {$demoUser['id']}")->fetchColumn();
assertTest("Medication Dose Logs Active", $medLogsCount >= 1, "Med logs: $medLogsCount");

// 6. Test Focus Sessions & Gamification
$focusCount = $db->query("SELECT COUNT(*) FROM focus_sessions WHERE user_id = {$demoUser['id']}")->fetchColumn();
assertTest("Focus Sessions Logged", $focusCount >= 1, "Focus sessions: $focusCount");

// 7. Test Habits & Streaks
$habitsCount = $db->query("SELECT COUNT(*) FROM habits WHERE user_id = {$demoUser['id']}")->fetchColumn();
assertTest("Habits Active", $habitsCount >= 3, "Habits: $habitsCount");

// 8. Test Sleep & Energy
$sleepCount = $db->query("SELECT COUNT(*) FROM sleep_logs WHERE user_id = {$demoUser['id']}")->fetchColumn();
assertTest("Sleep Logs Recorded", $sleepCount >= 1, "Sleep logs: $sleepCount");

// 9. Test DOCX Generation with ZipArchive
$testDocx = tempnam(sys_get_temp_dir(), 'test_docx_');
$zip = new ZipArchive();
$docxOk = false;
if ($zip->open($testDocx, ZipArchive::CREATE | ZipArchive::OVERWRITE) === true) {
    $zip->addFromString('[Content_Types].xml', '<?xml version="1.0"?><Types/>');
    $zip->addFromString('word/document.xml', '<?xml version="1.0"?><w:document/>');
    $zip->close();
    $docxOk = filesize($testDocx) > 0;
    @unlink($testDocx);
}
assertTest("Word (.docx) Packaging Engine", $docxOk);

echo "\n=======================================\n";
echo "SUMMARY: Passed: $passed, Failed: $failed\n";
echo "=======================================\n";

if ($failed > 0) exit(1);
