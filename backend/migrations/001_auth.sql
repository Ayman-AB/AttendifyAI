USE student_attendance;

CREATE TABLE IF NOT EXISTS users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(100) UNIQUE NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('admin', 'professor', 'student') NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

TRUNCATE TABLE professors;

ALTER TABLE professors
    DROP COLUMN email,
    DROP COLUMN password_hash,
    DROP COLUMN is_active,
    ADD COLUMN user_id INT UNIQUE NOT NULL AFTER professor_id,
    ADD CONSTRAINT fk_professors_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE;

ALTER TABLE students
    ADD COLUMN user_id INT UNIQUE NULL AFTER student_id,
    ADD CONSTRAINT fk_students_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE SET NULL;


