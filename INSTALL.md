# Installation / Mise à jour — Student Life Planner (redesign "Ink & Ember")

Stack unchanged: PHP 8, MySQL, HTML, CSS, vanilla JS. **No database schema change is required** (a `projects` table is created automatically if missing, `CREATE TABLE IF NOT EXISTS`).

## Safe upgrade of `C:\xampp\htdocs\TODOLIST`
1. Stop nothing; just back up first:
   - Copy the whole folder `C:\xampp\htdocs\TODOLIST` to `TODOLIST_backup_before_redesign`.
   - Dump the DB: `C:\xampp\mysql\bin\mysqldump -u root student_life_planner > backup.sql` (use your actual DB name from `config.php`), or `php tools/backup_database.php`.
2. Copy the contents of this archive over `C:\xampp\htdocs\TODOLIST` (overwrite). If you customised `config.php` (DB credentials), **keep your own credentials** — merge them into the new `config.php` rather than replacing blindly.
3. Start Apache + MySQL in XAMPP, open `http://localhost/TODOLIST/`.
4. Hard-refresh (Ctrl+F5). If the old look persists: DevTools → Application → Service Workers → Unregister, then clear site data (cache name is now `slp-static-v3`, network-first).
5. Rollback: restore the backup folder (the original files are also kept in `_backups/2026-12-02_pre-redesign/`).

## Notes
- If MySQL is unreachable the app falls back to a local SQLite file (needs `pdo_sqlite`); with XAMPP MySQL running it uses MySQL as before.
- "Quick Demo" login creates the demo user and sample data idempotently without touching existing users.
- Tests: `php tests/test_suite.php`.
