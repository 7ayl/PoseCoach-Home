CREATE DATABASE IF NOT EXISTS posecoach CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE posecoach;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('user','admin') NOT NULL DEFAULT 'user',
  height_cm INT NULL,
  weight_kg DECIMAL(5,2) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS exercises (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(50) NOT NULL UNIQUE,
  description TEXT,
  duration_target INT DEFAULT 10,
  rep_target INT DEFAULT 12,
  enabled TINYINT(1) DEFAULT 1,
  thresholds JSON NULL
);

CREATE TABLE IF NOT EXISTS training_records (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  exercise_id BIGINT UNSIGNED NULL,
  duration_seconds INT NOT NULL DEFAULT 0,
  reps INT NOT NULL DEFAULT 0,
  quality_score DECIMAL(5,2) NOT NULL DEFAULT 0,
  feedback_summary VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE SET NULL,
  INDEX idx_records_user_date (user_id, created_at)
);

CREATE TABLE IF NOT EXISTS check_ins (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  check_in_date DATE NOT NULL,
  points INT NOT NULL DEFAULT 1,
  UNIQUE KEY uk_user_date (user_id, check_in_date),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS user_preferences (
  user_id BIGINT UNSIGNED PRIMARY KEY,
  camera_enabled TINYINT(1) DEFAULT 1,
  reminder_enabled TINYINT(1) DEFAULT 1,
  theme VARCHAR(20) DEFAULT 'light',
  face_mask_enabled TINYINT(1) NOT NULL DEFAULT 0,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
