<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/db.php';

function prompt(string $label): string
{
    fwrite(STDOUT, $label);
    $value = fgets(STDIN);
    return $value === false ? '' : rtrim($value, "\r\n");
}

$email = trim(prompt('Admin email: '));
$name = trim(prompt('Admin full name: '));
$studentId = trim(prompt('Admin ID: '));
$password = prompt('Admin password (at least 12 characters): ');

if (!filter_var($email, FILTER_VALIDATE_EMAIL) || $name === '' || $studentId === '') {
    fwrite(STDERR, "A valid email, name, and ID are required.\n");
    exit(1);
}

if (strlen($password) < 12) {
    fwrite(STDERR, "The admin password must contain at least 12 characters.\n");
    exit(1);
}

$statement = db()->prepare(
    'INSERT INTO users (full_name, student_id, email, password_hash, role)
     VALUES (:full_name, :student_id, :email, :password_hash, \'admin\')'
);

try {
    $statement->execute([
        'full_name' => $name,
        'student_id' => $studentId,
        'email' => strtolower($email),
        'password_hash' => password_hash($password, PASSWORD_DEFAULT),
    ]);
} catch (PDOException $error) {
    fwrite(STDERR, "Unable to create the administrator. Check for an existing email or ID and verify the database connection.\n");
    exit(1);
}

fwrite(STDOUT, "Administrator account created.\n");
