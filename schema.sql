CREATE DATABASE IF NOT EXISTS skillcareer
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE skillcareer;

CREATE TABLE IF NOT EXISTS users (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    full_name VARCHAR(120) NOT NULL,
    student_id VARCHAR(40) NOT NULL,
    email VARCHAR(190) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    course VARCHAR(120) NOT NULL DEFAULT 'BS Information Technology',
    year_level VARCHAR(20) NOT NULL DEFAULT '1st Year',
    role ENUM('student', 'admin') NOT NULL DEFAULT 'student',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_users_student_id (student_id),
    UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS assessment_results (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id BIGINT UNSIGNED NOT NULL,
    score SMALLINT UNSIGNED NOT NULL,
    total_questions SMALLINT UNSIGNED NOT NULL,
    percentage TINYINT UNSIGNED NOT NULL,
    answers_json JSON NOT NULL,
    skills_json JSON NOT NULL,
    completed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_results_user_completed (user_id, completed_at),
    CONSTRAINT fk_results_user
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS assessment_questions (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    category VARCHAR(60) NOT NULL,
    question_text VARCHAR(500) NOT NULL,
    options_json JSON NOT NULL,
    correct_option TINYINT UNSIGNED NOT NULL,
    sort_order SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_assessment_questions_text (question_text)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS careers (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    name VARCHAR(120) NOT NULL,
    category VARCHAR(40) NOT NULL,
    description TEXT NOT NULL,
    match_percent TINYINT UNSIGNED NOT NULL DEFAULT 0,
    skills_json JSON NOT NULL,
    strength VARCHAR(120) NOT NULL DEFAULT '',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_careers_name (name)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS saved_careers (
    user_id BIGINT UNSIGNED NOT NULL,
    career_id BIGINT UNSIGNED NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, career_id),
    CONSTRAINT fk_saved_careers_user
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_saved_careers_career
        FOREIGN KEY (career_id) REFERENCES careers (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS resources (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    title VARCHAR(160) NOT NULL,
    category VARCHAR(40) NOT NULL,
    description TEXT NOT NULL,
    url VARCHAR(2048) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_resources_title (title)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS resource_bookmarks (
    user_id BIGINT UNSIGNED NOT NULL,
    resource_id BIGINT UNSIGNED NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, resource_id),
    CONSTRAINT fk_resource_bookmarks_user
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_resource_bookmarks_resource
        FOREIGN KEY (resource_id) REFERENCES resources (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS roadmap_goals (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id BIGINT UNSIGNED NOT NULL,
    week TINYINT UNSIGNED NOT NULL,
    title VARCHAR(180) NOT NULL,
    duration VARCHAR(40) NOT NULL,
    goal_type VARCHAR(40) NOT NULL,
    completed TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_roadmap_user (user_id),
    CONSTRAINT fk_roadmap_user
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

INSERT IGNORE INTO assessment_questions
    (category, question_text, options_json, correct_option, sort_order)
VALUES
    ('PROGRAMMING', 'Which data structure follows the Last In, First Out principle?',
     JSON_ARRAY('Queue', 'Stack', 'Linked list', 'Tree'), 1, 1),
    ('WEB DEVELOPMENT', 'Which HTML tag is used to create a hyperlink?',
     JSON_ARRAY('<link>', '<href>', '<a>', '<url>'), 2, 2),
    ('DATABASES', 'Which SQL command is used to retrieve data from a database?',
     JSON_ARRAY('INSERT', 'UPDATE', 'DELETE', 'SELECT'), 3, 3),
    ('NETWORKING', 'Which device is commonly used to connect multiple networks?',
     JSON_ARRAY('Router', 'Keyboard', 'Monitor', 'Printer'), 0, 4),
    ('SOFT SKILLS', 'What is the best way to handle disagreements during teamwork?',
     JSON_ARRAY('Ignore everyone', 'Listen and communicate respectfully', 'Blame other members', 'Avoid participating'), 1, 5);

INSERT IGNORE INTO careers
    (name, category, description, match_percent, skills_json, strength)
VALUES
    ('Front-end Developer', 'development',
     'Build accessible, engaging web experiences with modern JavaScript frameworks.',
     92, JSON_ARRAY('JavaScript', 'React', 'UI Design'), 'Testing'),
    ('UI/UX Designer', 'design',
     'Design intuitive digital products grounded in research and visual systems.',
     86, JSON_ARRAY('Figma', 'Research', 'Prototyping'), 'Analytics'),
    ('Data Analyst', 'data',
     'Translate complex data into clear insights that guide better decisions.',
     78, JSON_ARRAY('SQL', 'Python', 'Visualization'), 'Statistics'),
    ('Cloud Support Associate', 'networking',
     'Keep cloud systems reliable and help teams solve infrastructure issues.',
     72, JSON_ARRAY('Networking', 'Linux', 'Cloud'), 'AWS');

INSERT IGNORE INTO resources (title, category, description, url)
VALUES
    ('MDN Web Docs', 'web',
     'Trusted web platform documentation and learning material.',
     'https://developer.mozilla.org/'),
    ('freeCodeCamp', 'programming',
     'Free, self-paced programming courses and projects.',
     'https://www.freecodecamp.org/'),
    ('SQLBolt', 'databases',
     'Interactive lessons for learning SQL.',
     'https://sqlbolt.com/'),
    ('Cisco Skills for All', 'networking',
     'Free networking and cybersecurity courses.',
     'https://skillsforall.com/'),
    ('Google Technical Writing', 'soft',
     'Guides and courses for clear technical writing.',
     'https://developers.google.com/tech-writing');
