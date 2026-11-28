-- Users table
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    hashed_password VARCHAR(255) NOT NULL,
    is_admin BOOLEAN DEFAULT FALSE
);

-- Curriculum table
CREATE TABLE curriculum (
    id SERIAL PRIMARY KEY,
    subject VARCHAR(255) NOT NULL,
    module VARCHAR(255) NOT NULL,
    description TEXT,
    created_by INT REFERENCES users(id) ON DELETE SET NULL
);

-- Tutors table
CREATE TABLE tutors (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    qualifications TEXT,
    subjects TEXT,
    verified BOOLEAN DEFAULT FALSE
);

-- Students table
CREATE TABLE students (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    parent_id INT REFERENCES users(id) ON DELETE SET NULL,
    class_id INT,
    whitelist_status BOOLEAN DEFAULT TRUE
);

-- Parents table
CREATE TABLE parents (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    contact_info TEXT
);

-- Classes table
CREATE TABLE classes (
    id SERIAL PRIMARY KEY,
    tutor_id INT REFERENCES tutors(id) ON DELETE SET NULL,
    subject VARCHAR(255),
    schedule_start TIMESTAMP,
    schedule_end TIMESTAMP
);

-- Quizzes table
CREATE TABLE quizzes (
    id SERIAL PRIMARY KEY,
    class_id INT REFERENCES classes(id) ON DELETE CASCADE,
    curriculum_id INT REFERENCES curriculum(id) ON DELETE CASCADE,
    questions JSONB,
    max_score INT
);

-- Quiz results table
CREATE TABLE quiz_results (
    id SERIAL PRIMARY KEY,
    quiz_id INT REFERENCES quizzes(id) ON DELETE CASCADE,
    student_id INT REFERENCES students(id) ON DELETE CASCADE,
    score INT,
    date_taken TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Whitelist table
CREATE TABLE whitelist (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    entity_type VARCHAR(50),
    status BOOLEAN DEFAULT TRUE
);

-- Notifications table
CREATE TABLE notifications (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    message TEXT,
    type VARCHAR(50),
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Incidents table
CREATE TABLE incidents (
    id SERIAL PRIMARY KEY,
    reported_by INT REFERENCES users(id) ON DELETE SET NULL,
    description TEXT,
    status VARCHAR(50),
    resolution TEXT
);
