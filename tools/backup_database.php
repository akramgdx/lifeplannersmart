<?php
// CLI/browser-safe SQL dump of the Student Life Planner database (data + schema).
// Usage: php tools/backup_database.php  -> writes tools/backup_YYYYmmdd_HHMMSS.sql
if (PHP_SAPI !== 'cli') { http_response_code(403); exit("Run from the command line: php tools/backup_database.php\n"); }
require_once __DIR__ . '/../config.php';
$pdo = getDb();
$isSqlite = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'sqlite';
$tables = $isSqlite
  ? $pdo->query("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")->fetchAll(PDO::FETCH_COLUMN)
  : $pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN);
$out = "-- Student Life Planner backup " . date('c') . "\n";
foreach ($tables as $t) {
  $out .= "\n-- Table `$t`\n";
  foreach ($pdo->query("SELECT * FROM `$t`")->fetchAll(PDO::FETCH_ASSOC) as $row) {
    $vals = array_map(fn($v) => $v === null ? 'NULL' : $pdo->quote((string)$v), array_values($row));
    $out .= "INSERT INTO `$t` (`" . implode('`,`', array_keys($row)) . "`) VALUES (" . implode(',', $vals) . ");\n";
  }
}
$file = __DIR__ . '/backup_' . date('Ymd_His') . '.sql';
file_put_contents($file, $out);
echo "Backup written: $file (" . count($tables) . " tables)\n";
