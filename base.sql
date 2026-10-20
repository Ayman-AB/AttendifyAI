-- ========================================================
-- AttendifyAI - Schéma de Base de Données & Données de Test
-- ========================================================

CREATE DATABASE IF NOT EXISTS student_attendance;
USE student_attendance;

-- 1. Table des Étudiants
CREATE TABLE IF NOT EXISTS students (
    student_id INT AUTO_INCREMENT PRIMARY KEY,
    student_name VARCHAR(100) NOT NULL,
    class VARCHAR(50),
    email VARCHAR(100),
    face_embeddings LONGTEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Table des Professeurs
CREATE TABLE IF NOT EXISTS professors (
    professor_id INT AUTO_INCREMENT PRIMARY KEY,
    professor_name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    department VARCHAR(100),
    subject VARCHAR(100),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Table des Sessions de Cours
CREATE TABLE IF NOT EXISTS sessions (
    session_id INT AUTO_INCREMENT PRIMARY KEY,
    session_date DATE NOT NULL,
    course_name VARCHAR(100),
    class VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Table des Présences
CREATE TABLE IF NOT EXISTS attendance (
    attendance_id INT AUTO_INCREMENT PRIMARY KEY,
    session_id INT NOT NULL,
    student_id INT NOT NULL,
    status ENUM('present','absent') NOT NULL,
    checked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (session_id) REFERENCES sessions(session_id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE
);

-- ========================================================
-- DONNÉES DE TEST INITIALES
-- ========================================================

-- Compte Professeur de test (Email: prof@attendify.com / Mot de passe: prof123)
INSERT INTO professors (professor_name, email, password_hash, department, subject, is_active)
VALUES (
    'Dr. Yassir Rachid',
    'prof@attendify.com',
    'f88a48e79d78340d41223d5606fe196a:f820c27509e460dd2cd2505b0b18fd412d391bfe38dbdfc96d7890505a7bde32',
    'Informatique',
    'Intelligence Artificielle',
    TRUE
)
ON DUPLICATE KEY UPDATE professor_name = VALUES(professor_name);

-- Session de test
INSERT INTO sessions (session_date, course_name, class)
VALUES 
    (CURDATE(), 'Python & IA', 'GI-2A')
ON DUPLICATE KEY UPDATE course_name = VALUES(course_name);
