-- ========================================================
-- AttendifyAI - Schéma de Base de Données & Données de Test
-- ========================================================

CREATE DATABASE IF NOT EXISTS student_attendance;
USE student_attendance;

CREATE TABLE IF NOT EXISTS app_migrations (
    migration_key VARCHAR(100) PRIMARY KEY,
    applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 0. Table des Utilisateurs
CREATE TABLE IF NOT EXISTS users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(100) UNIQUE NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('admin', 'professor', 'student') NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 1. Table des Étudiants
CREATE TABLE IF NOT EXISTS students (
    student_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNIQUE,
    student_name VARCHAR(100) NOT NULL,
    class VARCHAR(50),
    email VARCHAR(100),
    face_embeddings LONGTEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE SET NULL,
    INDEX idx_students_class (class)
);

-- 2. Table des Professeurs
CREATE TABLE IF NOT EXISTS professors (
    professor_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNIQUE NOT NULL,
    professor_name VARCHAR(100) NOT NULL,
    department VARCHAR(100),
    subject VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

-- 3. Tables de Gestion des Classes
CREATE TABLE IF NOT EXISTS classes (
    class_id INT AUTO_INCREMENT PRIMARY KEY,
    class_name VARCHAR(255) NOT NULL,
    class_code VARCHAR(32) NOT NULL UNIQUE,
    filiere_code VARCHAR(16) NOT NULL,
    filiere_name VARCHAR(255) NOT NULL,
    year VARCHAR(8) NOT NULL,
    academic_term VARCHAR(32) NOT NULL DEFAULT '',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS class_students (
    class_id INT NOT NULL,
    student_id INT NOT NULL UNIQUE,
    PRIMARY KEY (class_id, student_id),
    FOREIGN KEY (class_id) REFERENCES classes(class_id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS class_professors (
    class_id INT NOT NULL,
    professor_id INT NOT NULL,
    PRIMARY KEY (class_id, professor_id),
    FOREIGN KEY (class_id) REFERENCES classes(class_id) ON DELETE CASCADE,
    FOREIGN KEY (professor_id) REFERENCES professors(professor_id) ON DELETE CASCADE
);

-- 4. Table des Sessions de Cours
CREATE TABLE IF NOT EXISTS sessions (
    session_id INT AUTO_INCREMENT PRIMARY KEY,
    session_date DATE NOT NULL,
    course_name VARCHAR(100) NOT NULL,
    class VARCHAR(50) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_session (session_date, course_name, class),
    INDEX idx_sessions_class (class)
);

-- 5. Table des Présences
CREATE TABLE IF NOT EXISTS attendance (
    attendance_id INT AUTO_INCREMENT PRIMARY KEY,
    session_id INT NOT NULL,
    student_id INT NOT NULL,
    status ENUM('present','absent') NOT NULL,
    manually_set BOOLEAN NOT NULL DEFAULT FALSE,
    checked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (session_id) REFERENCES sessions(session_id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE,
    UNIQUE KEY uq_attendance (session_id, student_id)
);

-- 6. Table des justifications d'absence
CREATE TABLE IF NOT EXISTS justifications (
    justification_id INT AUTO_INCREMENT PRIMARY KEY,
    attendance_id INT NOT NULL UNIQUE,
    student_id INT NOT NULL,
    reason VARCHAR(40) NOT NULL,
    explanation TEXT NOT NULL,
    evidence LONGBLOB NULL,
    evidence_filename VARCHAR(255) NULL,
    evidence_content_type VARCHAR(100) NULL,
    status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
    admin_response TEXT NULL,
    submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    reviewed_at TIMESTAMP NULL,
    reviewed_by INT NULL,
    FOREIGN KEY (attendance_id) REFERENCES attendance(attendance_id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE,
    FOREIGN KEY (reviewed_by) REFERENCES users(user_id) ON DELETE SET NULL
);

-- 7. Table des Notifications
CREATE TABLE IF NOT EXISTS notifications (
    notification_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    type VARCHAR(40) NOT NULL,
    title VARCHAR(150) NOT NULL,
    message VARCHAR(500) NOT NULL,
    link VARCHAR(255) NULL,
    entity_type VARCHAR(30) NULL,
    entity_id INT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    read_at TIMESTAMP NULL DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    UNIQUE KEY uq_notif_event (user_id, type, entity_type, entity_id),
    INDEX idx_notif_user (user_id, is_read, created_at)
);

-- ========================================================
-- DONNÉES DE TEST INITIALES
-- ========================================================

-- Compte Professeur de test (prof@attendify.com / prof123)
INSERT INTO users (email, full_name, password_hash, role)
VALUES (
    'prof@attendify.com',
    'Dr. Yassir Rachid',
    '$2b$12$GOy4ocyEAAW6M46qERakpetwFTGbBwP9SV4VXCSl9UU.kQIN3cnv.',
    'professor'
)
ON DUPLICATE KEY UPDATE full_name = VALUES(full_name);

INSERT INTO professors (user_id, professor_name, department, subject)
SELECT user_id, 'Dr. Yassir Rachid', 'Informatique', 'Intelligence Artificielle'
FROM users WHERE email = 'prof@attendify.com'
ON DUPLICATE KEY UPDATE professor_name = VALUES(professor_name);
