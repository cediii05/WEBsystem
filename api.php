<?php
declare(strict_types=1);

require_once __DIR__ . '/db.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$secureCookie = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'secure' => $secureCookie,
    'httponly' => true,
    'samesite' => 'Lax',
]);
ini_set('session.use_strict_mode', '1');
session_start();

final class ApiException extends RuntimeException
{
    private $httpStatus;

    public function __construct(string $message, int $httpStatus)
    {
        parent::__construct($message);
        $this->httpStatus = $httpStatus;
    }

    public function httpStatus(): int
    {
        return $this->httpStatus;
    }
}

function respond($value, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function fail_api(string $message, int $status): void
{
    throw new ApiException($message, $status);
}

function request_method(): string
{
    return strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
}

function require_method(array $allowed): void
{
    if (!in_array(request_method(), $allowed, true)) {
        header('Allow: ' . implode(', ', $allowed));
        fail_api('Method not allowed.', 405);
    }
}

function input_data(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }

    $data = json_decode($raw, true);
    if (!is_array($data) || json_last_error() !== JSON_ERROR_NONE) {
        fail_api('Request body must be valid JSON.', 400);
    }

    return $data;
}

function text_value(array $data, string $key, int $maxLength, bool $required = true): string
{
    $value = $data[$key] ?? '';
    if (!is_string($value)) {
        fail_api('Invalid value for ' . $key . '.', 422);
    }

    $value = trim($value);
    if ($required && $value === '') {
        fail_api('The ' . $key . ' field is required.', 422);
    }
    if (strlen($value) > $maxLength) {
        fail_api('The ' . $key . ' field is too long.', 422);
    }

    return $value;
}

function json_value($value): string
{
    $encoded = json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($encoded === false) {
        fail_api('Unable to encode request data.', 422);
    }
    return $encoded;
}

function current_user(): array
{
    if (empty($_SESSION['user_id'])) {
        fail_api('Please sign in to continue.', 401);
    }

    $statement = db()->prepare(
        'SELECT id, full_name, student_id, email, course, year_level, role
         FROM users WHERE id = :id'
    );
    $statement->execute(['id' => (int) $_SESSION['user_id']]);
    $user = $statement->fetch();

    if (!$user) {
        $_SESSION = [];
        session_destroy();
        fail_api('Your session has expired. Please sign in again.', 401);
    }

    return $user;
}

function require_admin(): array
{
    $user = current_user();
    if ($user['role'] !== 'admin') {
        fail_api('Administrator access is required.', 403);
    }
    return $user;
}

function user_payload(array $user): array
{
    return [
        'id' => (int) $user['id'],
        'fullName' => $user['full_name'],
        'studentId' => $user['student_id'],
        'email' => $user['email'],
        'course' => $user['course'],
        'yearLevel' => $user['year_level'],
        'role' => $user['role'],
    ];
}

function valid_year_level(string $year): bool
{
    return in_array($year, ['1st Year', '2nd Year', '3rd Year', '4th Year'], true);
}

function category_values(string $type): array
{
    if ($type === 'career') {
        return ['development', 'design', 'data', 'networking'];
    }
    return ['web', 'programming', 'databases', 'networking', 'soft'];
}

function career_payload(array $row, bool $saved = false): array
{
    $skills = json_decode($row['skills_json'], true);
    return [
        'id' => (int) $row['id'],
        'name' => $row['name'],
        'category' => $row['category'],
        'description' => $row['description'],
        'match' => (int) $row['match_percent'],
        'skills' => is_array($skills) ? $skills : [],
        'strength' => $row['strength'],
        'saved' => $saved,
    ];
}

function resource_payload(array $row, bool $saved = false): array
{
    return [
        'id' => (int) $row['id'],
        'title' => $row['title'],
        'category' => $row['category'],
        'description' => $row['description'],
        'url' => $row['url'],
        'saved' => $saved,
    ];
}

function roadmap_payload(array $row): array
{
    return [
        'id' => (int) $row['id'],
        'week' => (int) $row['week'],
        'title' => $row['title'],
        'duration' => $row['duration'],
        'type' => $row['goal_type'],
        'completed' => (bool) $row['completed'],
    ];
}

function assessment_question_payload(array $row, bool $includeAnswer): array
{
    $options = json_decode($row['options_json'], true);
    $payload = [
        'id' => (int) $row['id'],
        'category' => $row['category'],
        'question' => $row['question_text'],
        'options' => is_array($options) ? $options : [],
    ];
    if ($includeAnswer) {
        $payload['correctOption'] = (int) $row['correct_option'];
    }
    return $payload;
}

function assessment_question_input(array $data): array
{
    $category = text_value($data, 'category', 60);
    $question = text_value($data, 'question', 500);
    $options = $data['options'] ?? null;
    $correctOption = filter_var($data['correctOption'] ?? null, FILTER_VALIDATE_INT);

    if (!is_array($options) || count($options) !== 4) {
        fail_api('Provide exactly four answer options.', 422);
    }
    foreach ($options as $option) {
        if (!is_string($option) || trim($option) === '' || strlen(trim($option)) > 200) {
            fail_api('Each answer option must be a non-empty string of at most 200 characters.', 422);
        }
    }
    if ($correctOption === false || $correctOption < 0 || $correctOption > 3) {
        fail_api('Choose the correct answer from the four options.', 422);
    }

    return [
        $category,
        $question,
        json_value(array_map('trim', $options)),
        $correctOption,
    ];
}

function admin_assessment_questions(): void
{
    require_admin();
    $method = request_method();

    if ($method === 'GET') {
        $rows = db()->query(
            'SELECT id, category, question_text, options_json, correct_option
             FROM assessment_questions ORDER BY sort_order, id'
        )->fetchAll();
        respond(['items' => array_map(static function (array $row): array {
            return assessment_question_payload($row, true);
        }, $rows)]);
    }

    if ($method === 'DELETE') {
        $id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
        if ($id === false || $id === null || $id < 1) {
            fail_api('A valid question ID is required.', 422);
        }
        $statement = db()->prepare('DELETE FROM assessment_questions WHERE id = :id');
        $statement->execute(['id' => $id]);
        if ($statement->rowCount() === 0) {
            fail_api('Question not found.', 404);
        }
        respond(['deleted' => true]);
    }

    if ($method !== 'POST' && $method !== 'PUT') {
        require_method(['GET', 'POST', 'PUT', 'DELETE']);
    }

    $data = input_data();
    [$category, $question, $options, $correctOption] = assessment_question_input($data);

    if ($method === 'POST') {
        $sortOrder = (int) db()->query(
            'SELECT COALESCE(MAX(sort_order), 0) + 1 FROM assessment_questions'
        )->fetchColumn();
        $statement = db()->prepare(
            'INSERT INTO assessment_questions
                (category, question_text, options_json, correct_option, sort_order)
             VALUES (:category, :question, :options, :correct_option, :sort_order)'
        );
        $statement->execute([
            'category' => $category,
            'question' => $question,
            'options' => $options,
            'correct_option' => $correctOption,
            'sort_order' => $sortOrder,
        ]);
        respond(['id' => (int) db()->lastInsertId()], 201);
    }

    $id = filter_var($data['id'] ?? null, FILTER_VALIDATE_INT);
    if ($id === false || $id === null || $id < 1) {
        fail_api('A valid question ID is required.', 422);
    }
    $statement = db()->prepare(
        'UPDATE assessment_questions
         SET category = :category, question_text = :question,
             options_json = :options, correct_option = :correct_option
         WHERE id = :id'
    );
    $statement->execute([
        'category' => $category,
        'question' => $question,
        'options' => $options,
        'correct_option' => $correctOption,
        'id' => $id,
    ]);
    if ($statement->rowCount() === 0) {
        $check = db()->prepare('SELECT id FROM assessment_questions WHERE id = :id');
        $check->execute(['id' => $id]);
        if (!$check->fetchColumn()) {
            fail_api('Question not found.', 404);
        }
    }
    respond(['updated' => true]);
}

function seed_roadmap_goals(int $userId): void
{
    $goals = [
        [1, 'Master JavaScript ES6 modules', '45 min', 'Tutorial'],
        [1, 'Build a responsive portfolio section', '2 hrs', 'Project'],
        [2, 'Learn unit testing fundamentals', '1.5 hrs', 'Course'],
        [2, 'Practice technical communication', '30 min', 'Exercise'],
    ];
    $statement = db()->prepare(
        'INSERT INTO roadmap_goals (user_id, week, title, duration, goal_type, completed)
         VALUES (:user_id, :week, :title, :duration, :goal_type, 0)'
    );
    foreach ($goals as [$week, $title, $duration, $type]) {
        $statement->execute([
            'user_id' => $userId,
            'week' => $week,
            'title' => $title,
            'duration' => $duration,
            'goal_type' => $type,
        ]);
    }
}

function save_career(array $user, array $data): void
{
    $name = text_value($data, 'name', 120);
    $saved = filter_var($data['saved'] ?? null, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
    if ($saved === null) {
        fail_api('The saved field must be true or false.', 422);
    }

    $lookup = db()->prepare('SELECT id FROM careers WHERE name = :name');
    $lookup->execute(['name' => $name]);
    $careerId = $lookup->fetchColumn();
    if ($careerId === false) {
        fail_api('Career not found.', 404);
    }

    if ($saved) {
        $statement = db()->prepare(
            'INSERT IGNORE INTO saved_careers (user_id, career_id) VALUES (:user_id, :career_id)'
        );
        $statement->execute(['user_id' => $user['id'], 'career_id' => $careerId]);
    } else {
        $statement = db()->prepare(
            'DELETE FROM saved_careers WHERE user_id = :user_id AND career_id = :career_id'
        );
        $statement->execute(['user_id' => $user['id'], 'career_id' => $careerId]);
    }

    respond(['saved' => $saved]);
}

function save_resource_bookmark(array $user, array $data): void
{
    $title = text_value($data, 'title', 160);
    $saved = filter_var($data['saved'] ?? null, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
    if ($saved === null) {
        fail_api('The saved field must be true or false.', 422);
    }

    $lookup = db()->prepare('SELECT id FROM resources WHERE title = :title');
    $lookup->execute(['title' => $title]);
    $resourceId = $lookup->fetchColumn();
    if ($resourceId === false) {
        fail_api('Resource not found.', 404);
    }

    if ($saved) {
        $statement = db()->prepare(
            'INSERT IGNORE INTO resource_bookmarks (user_id, resource_id)
             VALUES (:user_id, :resource_id)'
        );
        $statement->execute(['user_id' => $user['id'], 'resource_id' => $resourceId]);
    } else {
        $statement = db()->prepare(
            'DELETE FROM resource_bookmarks WHERE user_id = :user_id AND resource_id = :resource_id'
        );
        $statement->execute(['user_id' => $user['id'], 'resource_id' => $resourceId]);
    }

    respond(['saved' => $saved]);
}

function career_input(array $data): array
{
    $name = text_value($data, 'name', 120);
    $category = text_value($data, 'category', 40);
    $description = text_value($data, 'description', 3000);
    $strength = text_value($data, 'strength', 120, false);
    $match = filter_var($data['match'] ?? null, FILTER_VALIDATE_INT);
    $skills = $data['skills'] ?? null;

    if (!in_array($category, category_values('career'), true)) {
        fail_api('Choose a valid career category.', 422);
    }
    if ($match === false || $match < 0 || $match > 100) {
        fail_api('Match score must be between 0 and 100.', 422);
    }
    if (!is_array($skills) || count($skills) > 20) {
        fail_api('Provide a list of up to 20 skills.', 422);
    }

    $cleanSkills = [];
    foreach ($skills as $skill) {
        if (!is_string($skill) || trim($skill) === '' || strlen(trim($skill)) > 80) {
            fail_api('Each skill must be a non-empty string of at most 80 characters.', 422);
        }
        $cleanSkills[] = trim($skill);
    }

    return [$name, $category, $description, (int) $match, json_value($cleanSkills), $strength];
}

function resource_input(array $data): array
{
    $title = text_value($data, 'title', 160);
    $category = text_value($data, 'category', 40);
    $description = text_value($data, 'description', 3000);
    $url = text_value($data, 'url', 2048);
    $parts = parse_url($url);

    if (!in_array($category, category_values('resource'), true)) {
        fail_api('Choose a valid resource category.', 422);
    }
    if (
        !filter_var($url, FILTER_VALIDATE_URL) ||
        !is_array($parts) ||
        !in_array(strtolower($parts['scheme'] ?? ''), ['http', 'https'], true)
    ) {
        fail_api('Resource URL must use HTTP or HTTPS.', 422);
    }

    return [$title, $category, $description, $url];
}

function admin_content(string $table, string $kind): void
{
    require_admin();
    $method = request_method();

    if ($method === 'GET') {
        $rows = db()->query('SELECT * FROM ' . $table . ' ORDER BY id DESC')->fetchAll();
        $items = [];
        foreach ($rows as $row) {
            $items[] = $kind === 'career' ? career_payload($row) : resource_payload($row);
        }
        respond(['items' => $items]);
    }

    if ($method === 'DELETE') {
        $id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
        if ($id === false || $id === null || $id < 1) {
            fail_api('A valid item ID is required.', 422);
        }
        $statement = db()->prepare('DELETE FROM ' . $table . ' WHERE id = :id');
        $statement->execute(['id' => $id]);
        if ($statement->rowCount() === 0) {
            fail_api('Item not found.', 404);
        }
        respond(['deleted' => true]);
    }

    if ($method !== 'POST' && $method !== 'PUT') {
        require_method(['GET', 'POST', 'PUT', 'DELETE']);
    }

    $data = input_data();
    $id = null;
    if ($method === 'PUT') {
        $id = filter_var($data['id'] ?? null, FILTER_VALIDATE_INT);
        if ($id === false || $id === null || $id < 1) {
            fail_api('A valid item ID is required.', 422);
        }
    }

    if ($kind === 'career') {
        [$name, $category, $description, $match, $skills, $strength] = career_input($data);
        if ($method === 'POST') {
            $statement = db()->prepare(
                'INSERT INTO careers (name, category, description, match_percent, skills_json, strength)
                 VALUES (:name, :category, :description, :match_percent, :skills_json, :strength)'
            );
            $statement->execute(compact('name', 'category', 'description') + [
                'match_percent' => $match,
                'skills_json' => $skills,
                'strength' => $strength,
            ]);
            respond(['id' => (int) db()->lastInsertId()], 201);
        }
        $statement = db()->prepare(
            'UPDATE careers SET name = :name, category = :category, description = :description,
             match_percent = :match_percent, skills_json = :skills_json, strength = :strength
             WHERE id = :id'
        );
        $statement->execute(compact('name', 'category', 'description') + [
            'match_percent' => $match,
            'skills_json' => $skills,
            'strength' => $strength,
            'id' => $id,
        ]);
    } else {
        [$title, $category, $description, $url] = resource_input($data);
        if ($method === 'POST') {
            $statement = db()->prepare(
                'INSERT INTO resources (title, category, description, url)
                 VALUES (:title, :category, :description, :url)'
            );
            $statement->execute(compact('title', 'category', 'description', 'url'));
            respond(['id' => (int) db()->lastInsertId()], 201);
        }
        $statement = db()->prepare(
            'UPDATE resources SET title = :title, category = :category,
             description = :description, url = :url WHERE id = :id'
        );
        $statement->execute(compact('title', 'category', 'description', 'url') + ['id' => $id]);
    }

    if ($statement->rowCount() === 0) {
        $check = db()->prepare('SELECT id FROM ' . $table . ' WHERE id = :id');
        $check->execute(['id' => $id]);
        if (!$check->fetchColumn()) {
            fail_api('Item not found.', 404);
        }
    }

    respond(['updated' => true]);
}

function admin_overview(): void
{
    require_admin();
    $pdo = db();

    $students = (int) $pdo->query("SELECT COUNT(*) FROM users WHERE role = 'student'")->fetchColumn();
    $assessments = (int) $pdo->query('SELECT COUNT(*) FROM assessment_results')->fetchColumn();
    $average = $pdo->query('SELECT AVG(percentage) FROM assessment_results')->fetchColumn();
    $roadmaps = (int) $pdo->query(
        'SELECT COUNT(DISTINCT user_id) FROM roadmap_goals WHERE completed = 0'
    )->fetchColumn();

    $monthRows = $pdo->query(
        "SELECT DATE_FORMAT(completed_at, '%Y-%m') AS month_key, AVG(percentage) AS average
         FROM assessment_results
         WHERE completed_at >= DATE_SUB(CURDATE(), INTERVAL 5 MONTH)
         GROUP BY DATE_FORMAT(completed_at, '%Y-%m')"
    )->fetchAll();
    $monthly = [];
    foreach ($monthRows as $row) {
        $monthly[$row['month_key']] = round((float) $row['average']);
    }

    $trend = [];
    $month = new DateTimeImmutable('first day of this month');
    for ($offset = 5; $offset >= 0; $offset--) {
        $item = $month->modify('-' . $offset . ' months');
        $key = $item->format('Y-m');
        $trend[] = [
            'label' => $item->format('M'),
            'average' => $monthly[$key] ?? 0,
        ];
    }

    $skillRows = $pdo->query('SELECT skills_json FROM assessment_results')->fetchAll();
    $skillTotals = [];
    foreach ($skillRows as $row) {
        $skills = json_decode($row['skills_json'], true);
        if (!is_array($skills)) {
            continue;
        }
        foreach ($skills as $skill) {
            if (!isset($skill['name'], $skill['score']) || !is_numeric($skill['score'])) {
                continue;
            }
            $name = (string) $skill['name'];
            if (!isset($skillTotals[$name])) {
                $skillTotals[$name] = ['sum' => 0, 'count' => 0];
            }
            $skillTotals[$name]['sum'] += (float) $skill['score'];
            $skillTotals[$name]['count']++;
        }
    }
    $gaps = [];
    foreach ($skillTotals as $name => $values) {
        $gaps[] = [
            'name' => $name,
            'average' => (int) round($values['sum'] / $values['count']),
        ];
    }
    usort($gaps, static function (array $left, array $right): int {
        return $left['average'] <=> $right['average'];
    });

    respond([
        'students' => $students,
        'assessments' => $assessments,
        'averageReadiness' => $average === false || $average === null ? 0 : (int) round((float) $average),
        'activeRoadmaps' => $roadmaps,
        'trend' => $trend,
        'skillGaps' => array_slice($gaps, 0, 4),
    ]);
}

$action = trim((string) ($_GET['action'] ?? ''));
$method = request_method();

try {
    if ($method !== 'GET' && $method !== 'HEAD' && $method !== 'OPTIONS') {
        if (($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') !== 'XMLHttpRequest') {
            fail_api('Request must be sent from the application.', 400);
        }
    }

    switch ($action) {
        case 'register':
            require_method(['POST']);
            $data = input_data();
            $name = text_value($data, 'fullName', 120);
            $studentId = text_value($data, 'studentId', 40);
            $email = strtolower(text_value($data, 'email', 190));
            $password = $data['password'] ?? '';
            $course = text_value($data, 'course', 120);
            $year = text_value($data, 'yearLevel', 20);
            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
                fail_api('Enter a valid email address.', 422);
            }
            if (!is_string($password) || strlen($password) < 8) {
                fail_api('Password must contain at least 8 characters.', 422);
            }
            if (!valid_year_level($year)) {
                fail_api('Choose a valid year level.', 422);
            }
            if (($data['termsAccepted'] ?? false) !== true) {
                fail_api('Accept the Terms and Privacy Notice to register.', 422);
            }
            $pdo = db();
            $pdo->beginTransaction();
            $statement = $pdo->prepare(
                'INSERT INTO users (full_name, student_id, email, password_hash, course, year_level)
                 VALUES (:full_name, :student_id, :email, :password_hash, :course, :year_level)'
            );
            $statement->execute([
                'full_name' => $name,
                'student_id' => $studentId,
                'email' => $email,
                'password_hash' => password_hash($password, PASSWORD_DEFAULT),
                'course' => $course,
                'year_level' => $year,
            ]);
            $userId = (int) $pdo->lastInsertId();
            seed_roadmap_goals($userId);
            $pdo->commit();
            session_regenerate_id(true);
            $_SESSION['user_id'] = $userId;
            respond(['user' => user_payload(current_user())], 201);

        case 'login':
            require_method(['POST']);
            $data = input_data();
            $identifier = text_value($data, 'identifier', 190);
            $password = $data['password'] ?? '';
            if (!is_string($password) || $password === '') {
                fail_api('Enter your password.', 422);
            }
            $statement = db()->prepare(
                'SELECT id, full_name, student_id, email, password_hash, course, year_level, role
                 FROM users WHERE email = :email OR student_id = :student_id LIMIT 1'
            );
            $statement->execute(['email' => strtolower($identifier), 'student_id' => $identifier]);
            $user = $statement->fetch();
            if (!$user || !password_verify($password, $user['password_hash'])) {
                fail_api('Email/username or password is incorrect.', 401);
            }
            session_regenerate_id(true);
            $_SESSION['user_id'] = (int) $user['id'];
            respond(['user' => user_payload($user)]);

        case 'logout':
            require_method(['POST']);
            $_SESSION = [];
            if (ini_get('session.use_cookies')) {
                $params = session_get_cookie_params();
                setcookie(session_name(), '', time() - 42000, [
                    'path' => $params['path'],
                    'domain' => $params['domain'],
                    'secure' => $params['secure'],
                    'httponly' => $params['httponly'],
                    'samesite' => 'Lax',
                ]);
            }
            session_destroy();
            respond(['loggedOut' => true]);

        case 'me':
            require_method(['GET']);
            respond(['user' => user_payload(current_user())]);

        case 'profile':
            $user = current_user();
            if ($method === 'GET') {
                respond(['user' => user_payload($user)]);
            }
            require_method(['PUT']);
            $data = input_data();
            $name = text_value($data, 'fullName', 120);
            $email = strtolower(text_value($data, 'email', 190));
            $year = text_value($data, 'yearLevel', 20);
            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
                fail_api('Enter a valid email address.', 422);
            }
            if (!valid_year_level($year)) {
                fail_api('Choose a valid year level.', 422);
            }
            $statement = db()->prepare(
                'UPDATE users SET full_name = :full_name, email = :email, year_level = :year_level
                 WHERE id = :id'
            );
            $statement->execute([
                'full_name' => $name,
                'email' => $email,
                'year_level' => $year,
                'id' => $user['id'],
            ]);
            $statement = db()->prepare(
                'SELECT id, full_name, student_id, email, course, year_level, role FROM users WHERE id = :id'
            );
            $statement->execute(['id' => $user['id']]);
            respond(['user' => user_payload($statement->fetch())]);

        case 'change-password':
            require_method(['POST']);
            $user = current_user();
            $data = input_data();
            $currentPassword = $data['currentPassword'] ?? '';
            $newPassword = $data['newPassword'] ?? '';
            if (!is_string($currentPassword) || $currentPassword === '') {
                fail_api('Enter your current password.', 422);
            }
            if (!is_string($newPassword) || strlen($newPassword) < 8) {
                fail_api('New password must contain at least 8 characters.', 422);
            }
            $statement = db()->prepare('SELECT password_hash FROM users WHERE id = :id');
            $statement->execute(['id' => $user['id']]);
            $passwordHash = $statement->fetchColumn();
            if (!is_string($passwordHash) || !password_verify($currentPassword, $passwordHash)) {
                fail_api('Current password is incorrect.', 422);
            }
            if (password_verify($newPassword, $passwordHash)) {
                fail_api('New password must be different from the current password.', 422);
            }
            $statement = db()->prepare('UPDATE users SET password_hash = :password_hash WHERE id = :id');
            $statement->execute([
                'password_hash' => password_hash($newPassword, PASSWORD_DEFAULT),
                'id' => $user['id'],
            ]);
            respond(['updated' => true]);

        case 'assessment-questions':
            require_method(['GET']);
            current_user();
            $rows = db()->query(
                'SELECT id, category, question_text, options_json
                 FROM assessment_questions ORDER BY sort_order, id'
            )->fetchAll();
            respond(['items' => array_map(static function (array $row): array {
                return assessment_question_payload($row, false);
            }, $rows)]);

        case 'assessment':
            require_method(['POST']);
            $user = current_user();
            $data = input_data();
            $submittedAnswers = $data['answers'] ?? null;
            $questions = db()->query(
                'SELECT id, category, correct_option
                 FROM assessment_questions ORDER BY sort_order, id'
            )->fetchAll();
            if (!$questions) {
                fail_api('The assessment has no questions yet.', 422);
            }
            if (!is_array($submittedAnswers) || count($submittedAnswers) !== count($questions)) {
                fail_api('Answer every current assessment question before submitting.', 422);
            }

            $answersById = [];
            foreach ($submittedAnswers as $item) {
                if (!is_array($item)) {
                    fail_api('Assessment answers have an invalid format.', 422);
                }
                $questionId = filter_var($item['questionId'] ?? null, FILTER_VALIDATE_INT);
                $answer = filter_var($item['answer'] ?? null, FILTER_VALIDATE_INT);
                if (
                    $questionId === false || $questionId === null || $questionId < 1 ||
                    $answer === false || $answer === null || $answer < 0 || $answer > 3 ||
                    isset($answersById[$questionId])
                ) {
                    fail_api('Assessment answers have an invalid format.', 422);
                }
                $answersById[$questionId] = $answer;
            }

            $score = 0;
            $total = count($questions);
            $storedAnswers = [];
            $categoryTotals = [];
            foreach ($questions as $question) {
                $questionId = (int) $question['id'];
                if (!array_key_exists($questionId, $answersById)) {
                    fail_api('Answer every current assessment question before submitting.', 422);
                }
                $answer = $answersById[$questionId];
                $category = $question['category'];
                if (!isset($categoryTotals[$category])) {
                    $categoryTotals[$category] = ['correct' => 0, 'total' => 0];
                }
                $categoryTotals[$category]['total']++;
                if ($answer === (int) $question['correct_option']) {
                    $score++;
                    $categoryTotals[$category]['correct']++;
                }
                $storedAnswers[] = ['questionId' => $questionId, 'answer' => $answer];
            }

            $skills = [];
            foreach ($categoryTotals as $category => $totals) {
                $skills[] = [
                    'name' => ucwords(strtolower($category)),
                    'score' => (int) round(($totals['correct'] / $totals['total']) * 100),
                ];
            }
            $percentage = (int) round(($score / $total) * 100);
            $statement = db()->prepare(
                'INSERT INTO assessment_results
                    (user_id, score, total_questions, percentage, answers_json, skills_json)
                 VALUES (:user_id, :score, :total_questions, :percentage, :answers_json, :skills_json)'
            );
            $statement->execute([
                'user_id' => $user['id'],
                'score' => $score,
                'total_questions' => $total,
                'percentage' => $percentage,
                'answers_json' => json_value($storedAnswers),
                'skills_json' => json_value($skills),
            ]);
            respond([
                'id' => (int) db()->lastInsertId(),
                'score' => $score,
                'totalQuestions' => $total,
                'percentage' => $percentage,
            ], 201);

        case 'results':
            require_method(['GET']);
            $user = current_user();
            $statement = db()->prepare(
                'SELECT id, score, total_questions, percentage, answers_json, skills_json, completed_at
                 FROM assessment_results WHERE user_id = :user_id
                 ORDER BY completed_at DESC, id DESC LIMIT 1'
            );
            $statement->execute(['user_id' => $user['id']]);
            $row = $statement->fetch();
            if (!$row) {
                respond(['result' => null, 'attempts' => 0]);
            }
            $count = db()->prepare('SELECT COUNT(*) FROM assessment_results WHERE user_id = :user_id');
            $count->execute(['user_id' => $user['id']]);
            respond(['result' => [
                'id' => (int) $row['id'],
                'score' => (int) $row['score'],
                'totalQuestions' => (int) $row['total_questions'],
                'percentage' => (int) $row['percentage'],
                'answers' => json_decode($row['answers_json'], true),
                'skills' => json_decode($row['skills_json'], true),
                'completedAt' => $row['completed_at'],
            ], 'attempts' => (int) $count->fetchColumn()]);

        case 'assessment-history':
            require_method(['GET']);
            $user = current_user();
            $statement = db()->prepare(
                'SELECT id, score, total_questions, percentage, completed_at
                 FROM assessment_results WHERE user_id = :user_id
                 ORDER BY completed_at DESC, id DESC LIMIT 20'
            );
            $statement->execute(['user_id' => $user['id']]);
            $items = array_map(static function (array $row): array {
                return [
                    'id' => (int) $row['id'],
                    'score' => (int) $row['score'],
                    'totalQuestions' => (int) $row['total_questions'],
                    'percentage' => (int) $row['percentage'],
                    'completedAt' => $row['completed_at'],
                ];
            }, $statement->fetchAll());
            respond(['items' => $items]);

        case 'roadmap':
            $user = current_user();
            if ($method === 'GET') {
                $count = db()->prepare('SELECT COUNT(*) FROM roadmap_goals WHERE user_id = :user_id');
                $count->execute(['user_id' => $user['id']]);
                if ((int) $count->fetchColumn() === 0) {
                    seed_roadmap_goals((int) $user['id']);
                }
                $statement = db()->prepare(
                    'SELECT id, week, title, duration, goal_type, completed
                     FROM roadmap_goals WHERE user_id = :user_id ORDER BY week, id'
                );
                $statement->execute(['user_id' => $user['id']]);
                $items = array_map('roadmap_payload', $statement->fetchAll());
                respond(['items' => $items]);
            }
            $data = input_data();
            if ($method === 'POST') {
                $title = text_value($data, 'title', 180);
                $duration = text_value($data, 'duration', 40);
                $type = text_value($data, 'type', 40);
                $week = filter_var($data['week'] ?? null, FILTER_VALIDATE_INT);
                if ($week === false || $week < 1 || $week > 52) {
                    fail_api('Week must be between 1 and 52.', 422);
                }
                $statement = db()->prepare(
                    'INSERT INTO roadmap_goals (user_id, week, title, duration, goal_type)
                     VALUES (:user_id, :week, :title, :duration, :goal_type)'
                );
                $statement->execute([
                    'user_id' => $user['id'],
                    'week' => $week,
                    'title' => $title,
                    'duration' => $duration,
                    'goal_type' => $type,
                ]);
                respond(['id' => (int) db()->lastInsertId()], 201);
            }
            if ($method === 'PUT') {
                $id = filter_var($data['id'] ?? null, FILTER_VALIDATE_INT);
                $completed = filter_var($data['completed'] ?? null, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
                if ($id === false || $id === null || $id < 1 || $completed === null) {
                    fail_api('A valid goal ID and completion state are required.', 422);
                }
                $statement = db()->prepare(
                    'UPDATE roadmap_goals SET completed = :completed
                     WHERE id = :id AND user_id = :user_id'
                );
                $statement->execute([
                    'completed' => $completed ? 1 : 0,
                    'id' => $id,
                    'user_id' => $user['id'],
                ]);
                if ($statement->rowCount() === 0) {
                    $check = db()->prepare('SELECT id FROM roadmap_goals WHERE id = :id AND user_id = :user_id');
                    $check->execute(['id' => $id, 'user_id' => $user['id']]);
                    if (!$check->fetchColumn()) {
                        fail_api('Goal not found.', 404);
                    }
                }
                respond(['updated' => true]);
            }
            if ($method === 'DELETE') {
                $id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
                if ($id === false || $id === null || $id < 1) {
                    fail_api('A valid goal ID is required.', 422);
                }
                $statement = db()->prepare(
                    'DELETE FROM roadmap_goals WHERE id = :id AND user_id = :user_id'
                );
                $statement->execute(['id' => $id, 'user_id' => $user['id']]);
                if ($statement->rowCount() === 0) {
                    fail_api('Goal not found.', 404);
                }
                respond(['deleted' => true]);
            }
            require_method(['GET', 'POST', 'PUT', 'DELETE']);
            break;

        case 'roadmap-reset':
            require_method(['POST']);
            $user = current_user();
            $pdo = db();
            $pdo->beginTransaction();
            $statement = $pdo->prepare('DELETE FROM roadmap_goals WHERE user_id = :user_id');
            $statement->execute(['user_id' => $user['id']]);
            seed_roadmap_goals((int) $user['id']);
            $pdo->commit();
            respond(['reset' => true]);

        case 'careers':
            require_method(['GET']);
            $user = current_user();
            $statement = db()->prepare(
                'SELECT c.*, (s.career_id IS NOT NULL) AS saved
                 FROM careers c
                 LEFT JOIN saved_careers s ON s.career_id = c.id AND s.user_id = :user_id
                 ORDER BY c.name'
            );
            $statement->execute(['user_id' => $user['id']]);
            $items = [];
            foreach ($statement->fetchAll() as $row) {
                $items[] = career_payload($row, (bool) $row['saved']);
            }
            respond(['items' => $items]);

        case 'career-save':
            require_method(['POST']);
            save_career(current_user(), input_data());

        case 'resources':
            require_method(['GET']);
            $user = current_user();
            $statement = db()->prepare(
                'SELECT r.*, (b.resource_id IS NOT NULL) AS saved
                 FROM resources r
                 LEFT JOIN resource_bookmarks b ON b.resource_id = r.id AND b.user_id = :user_id
                 ORDER BY r.title'
            );
            $statement->execute(['user_id' => $user['id']]);
            $items = [];
            foreach ($statement->fetchAll() as $row) {
                $items[] = resource_payload($row, (bool) $row['saved']);
            }
            respond(['items' => $items]);

        case 'resource-bookmark':
            require_method(['POST']);
            save_resource_bookmark(current_user(), input_data());

        case 'admin-overview':
            require_method(['GET']);
            admin_overview();

        case 'admin-students':
            require_method(['GET']);
            require_admin();
            $rows = db()->query(
                "SELECT u.id, u.full_name, u.student_id, u.email, u.course, u.year_level,
                        u.created_at, COUNT(a.id) AS assessment_count,
                        MAX(a.percentage) AS best_score
                 FROM users u
                 LEFT JOIN assessment_results a ON a.user_id = u.id
                 WHERE u.role = 'student'
                 GROUP BY u.id
                 ORDER BY u.created_at DESC"
            )->fetchAll();
            $items = [];
            foreach ($rows as $row) {
                $items[] = [
                    'id' => (int) $row['id'],
                    'fullName' => $row['full_name'],
                    'studentId' => $row['student_id'],
                    'email' => $row['email'],
                    'course' => $row['course'],
                    'yearLevel' => $row['year_level'],
                    'assessmentCount' => (int) $row['assessment_count'],
                    'bestScore' => $row['best_score'] === null ? null : (int) $row['best_score'],
                    'createdAt' => $row['created_at'],
                ];
            }
            respond(['items' => $items]);

        case 'admin-assessments':
            require_method(['GET']);
            require_admin();
            $rows = db()->query(
                'SELECT a.id, a.score, a.total_questions, a.percentage, a.completed_at,
                        u.full_name, u.student_id
                 FROM assessment_results a
                 INNER JOIN users u ON u.id = a.user_id
                 ORDER BY a.completed_at DESC, a.id DESC'
            )->fetchAll();
            respond(['items' => array_map(static function (array $row): array {
                return [
                    'id' => (int) $row['id'],
                    'studentName' => $row['full_name'],
                    'studentId' => $row['student_id'],
                    'score' => (int) $row['score'],
                    'totalQuestions' => (int) $row['total_questions'],
                    'percentage' => (int) $row['percentage'],
                    'completedAt' => $row['completed_at'],
                ];
            }, $rows)]);

        case 'admin-assessment-questions':
            admin_assessment_questions();

        case 'admin-careers':
            admin_content('careers', 'career');

        case 'admin-resources':
            admin_content('resources', 'resource');

        default:
            fail_api('Unknown API action.', 404);
    }
} catch (ApiException $error) {
    respond(['error' => $error->getMessage()], $error->httpStatus());
} catch (PDOException $error) {
    error_log('SkillCareer database error: ' . $error->getMessage());
    if ($error->getCode() === '23000') {
        respond(['error' => 'A unique value such as an email, ID, title, or question is already in use.'], 409);
    }
    respond(['error' => 'Database request failed. Check the PHP database configuration and schema.'], 500);
} catch (Throwable $error) {
    error_log('SkillCareer API error: ' . $error->getMessage());
    respond(['error' => 'The server could not complete this request.'], 500);
}
