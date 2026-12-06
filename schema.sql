-- ============================================================
-- Student Life Planner - MySQL Schema
-- Database: student_life_planner
-- ============================================================

CREATE DATABASE IF NOT EXISTS `student_life_planner` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `student_life_planner`;

-- Users Table
CREATE TABLE IF NOT EXISTS `users` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `name` VARCHAR(100) NOT NULL,
    `email` VARCHAR(191) UNIQUE NOT NULL,
    `password_hash` VARCHAR(255) NULL,
    `google_id` VARCHAR(100) NULL,
    `avatar` VARCHAR(255) NULL,
    `wilaya_id` INT DEFAULT 16,
    `wilaya_name` VARCHAR(100) DEFAULT 'Alger',
    `theme` VARCHAR(20) DEFAULT 'light',
    `language` VARCHAR(10) DEFAULT 'en',
    `accent_color` VARCHAR(30) DEFAULT 'ember',
    `ui_density` VARCHAR(20) DEFAULT 'comfortable',
    `reduced_motion` TINYINT(1) DEFAULT 0,
    `onboarding_done` TINYINT(1) DEFAULT 0,
    `pomodoro_work` INT DEFAULT 25,
    `pomodoro_short` INT DEFAULT 5,
    `pomodoro_long` INT DEFAULT 15,
    `alarm_enabled` TINYINT(1) DEFAULT 1,
    `alarm_sound` VARCHAR(30) DEFAULT 'marimba',
    `alarm_volume` INT DEFAULT 75,
    `xp` INT DEFAULT 150,
    `level` INT DEFAULT 1,
    `study_streak` INT DEFAULT 3,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tasks Table
CREATE TABLE IF NOT EXISTS `tasks` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL,
    `title` VARCHAR(255) NOT NULL,
    `description` TEXT NULL,
    `due_date` DATE NULL,
    `due_time` TIME NULL,
    `duration_minutes` INT DEFAULT 30,
    `priority` ENUM('critical', 'high', 'medium', 'low') DEFAULT 'medium',
    `category` VARCHAR(50) DEFAULT 'Academic',
    `tags` VARCHAR(255) NULL,
    `is_completed` TINYINT(1) DEFAULT 0,
    `completed_at` DATETIME NULL,
    `is_recurring` TINYINT(1) DEFAULT 0,
    `recurrence_rule` VARCHAR(50) NULL,
    `sort_order` INT DEFAULT 0,
    `reminder_minutes` INT NULL,
    `project_id` INT NULL,
    `is_archived` TINYINT(1) DEFAULT 0,
    `deleted_at` DATETIME NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX `idx_user_due` (`user_id`, `due_date`),
    FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Subtasks Table
CREATE TABLE IF NOT EXISTS `subtasks` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `task_id` INT NOT NULL,
    `title` VARCHAR(255) NOT NULL,
    `is_completed` TINYINT(1) DEFAULT 0,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`task_id`) REFERENCES `tasks`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Events Table
CREATE TABLE IF NOT EXISTS `events` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL,
    `title` VARCHAR(255) NOT NULL,
    `event_type` ENUM('class', 'exam', 'appointment', 'study', 'gym', 'other') DEFAULT 'class',
    `location` VARCHAR(255) NULL,
    `event_date` DATE NOT NULL,
    `start_time` TIME NOT NULL,
    `end_time` TIME NOT NULL,
    `reminder_minutes` INT DEFAULT 15,
    `is_recurring` TINYINT(1) DEFAULT 0,
    `notes` TEXT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX `idx_user_event_date` (`user_id`, `event_date`),
    FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Medications Table
CREATE TABLE IF NOT EXISTS `medications` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `dosage` VARCHAR(100) NOT NULL,
    `instructions` TEXT NULL,
    `scheduled_time` TIME NOT NULL,
    `frequency` VARCHAR(50) DEFAULT 'daily',
    `start_date` DATE NULL,
    `end_date` DATE NULL,
    `notes` TEXT NULL,
    `is_active` TINYINT(1) DEFAULT 1,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Medication Logs Table (Track individual doses)
CREATE TABLE IF NOT EXISTS `medication_logs` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `medication_id` INT NOT NULL,
    `user_id` INT NOT NULL,
    `scheduled_date` DATE NOT NULL,
    `scheduled_time` TIME NOT NULL,
    `status` ENUM('upcoming', 'due_now', 'taken', 'missed', 'skipped') DEFAULT 'upcoming',
    `recorded_at` DATETIME NULL,
    `notes` TEXT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY `unique_med_dose` (`medication_id`, `scheduled_date`, `scheduled_time`),
    FOREIGN KEY (`medication_id`) REFERENCES `medications`(`id`) ON DELETE CASCADE,
    FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Gym Workouts Table
CREATE TABLE IF NOT EXISTS `gym_workouts` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL,
    `title` VARCHAR(255) NOT NULL,
    `scheduled_date` DATE NOT NULL,
    `scheduled_time` TIME NULL,
    `duration_minutes` INT DEFAULT 60,
    `reminder_minutes` INT NULL DEFAULT 15,
    `status` ENUM('planned', 'completed', 'missed') DEFAULT 'planned',
    `notes` TEXT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Gym Exercises Table
CREATE TABLE IF NOT EXISTS `gym_exercises` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `workout_id` INT NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `target_muscle` VARCHAR(100) NULL,
    `sets` INT DEFAULT 3,
    `reps` INT DEFAULT 10,
    `weight_kg` DECIMAL(5,2) DEFAULT 0.00,
    `rest_seconds` INT DEFAULT 90,
    `is_completed` TINYINT(1) DEFAULT 0,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`workout_id`) REFERENCES `gym_workouts`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Focus Sessions Table
CREATE TABLE IF NOT EXISTS `focus_sessions` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL,
    `subject` VARCHAR(100) DEFAULT 'General Study',
    `duration_minutes` INT NOT NULL,
    `session_type` ENUM('pomodoro_25', 'pomodoro_50', 'custom') DEFAULT 'pomodoro_25',
    `xp_earned` INT DEFAULT 25,
    `notes` TEXT NULL,
    `session_date` DATE NOT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Habits Table
CREATE TABLE IF NOT EXISTS `habits` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL,
    `title` VARCHAR(255) NOT NULL,
    `icon` VARCHAR(50) DEFAULT 'sparkles',
    `target_frequency` VARCHAR(50) DEFAULT 'daily',
    `current_streak` INT DEFAULT 0,
    `best_streak` INT DEFAULT 0,
    `xp_per_completion` INT DEFAULT 10,
    `is_archived` TINYINT(1) DEFAULT 0,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Habit Logs Table
CREATE TABLE IF NOT EXISTS `habit_logs` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `habit_id` INT NOT NULL,
    `user_id` INT NOT NULL,
    `log_date` DATE NOT NULL,
    `completed` TINYINT(1) DEFAULT 1,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY `unique_habit_day` (`habit_id`, `log_date`),
    FOREIGN KEY (`habit_id`) REFERENCES `habits`(`id`) ON DELETE CASCADE,
    FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Sleep & Energy Logs Table
CREATE TABLE IF NOT EXISTS `sleep_logs` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL,
    `log_date` DATE NOT NULL,
    `hours_slept` DECIMAL(3,1) NOT NULL,
    `energy_level` INT NOT NULL DEFAULT 3,
    `notes` TEXT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY `unique_user_sleep_date` (`user_id`, `log_date`),
    FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Study Rooms Table
CREATE TABLE IF NOT EXISTS `study_rooms` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `title` VARCHAR(255) NOT NULL,
    `topic` VARCHAR(100) NOT NULL,
    `max_participants` INT DEFAULT 25,
    `active_count` INT DEFAULT 1,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Notifications Table
CREATE TABLE IF NOT EXISTS `notifications` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL,
    `title` VARCHAR(255) NOT NULL,
    `message` TEXT NOT NULL,
    `category` ENUM('medication', 'prayer', 'task', 'event', 'exam', 'gamification', 'general') DEFAULT 'general',
    `is_read` TINYINT(1) DEFAULT 0,
    `scheduled_for` DATETIME NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Projects Table (also auto-created at runtime by ensureSchemaUpgraded; safe to re-run)
CREATE TABLE IF NOT EXISTS `projects` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `color` VARCHAR(30) DEFAULT '#e34432',
    `icon` VARCHAR(40) DEFAULT 'folder',
    `description` VARCHAR(255) NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY `uniq_user_project` (`user_id`, `name`),
    FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Reminder Deliveries Table (persists fired / snoozed / dismissed reminders across refreshes)
CREATE TABLE IF NOT EXISTS `reminder_deliveries` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL,
    `entity_type` VARCHAR(30) NOT NULL,
    `entity_id` INT NOT NULL,
    `scheduled_for` DATETIME NOT NULL,
    `status` VARCHAR(20) DEFAULT 'fired',
    `snooze_until` DATETIME NULL,
    `fired_at` DATETIME NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY `uniq_user_reminder` (`user_id`, `entity_type`, `entity_id`, `scheduled_for`),
    INDEX `idx_user_status` (`user_id`, `status`),
    FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
