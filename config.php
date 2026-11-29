<?php
declare(strict_types=1);

function app_config(): array
{
    $read = static function (string $name, string $default): string {
        $value = getenv($name);
        return $value === false ? $default : $value;
    };

    return [
        'db_host' => $read('SKILLCAREER_DB_HOST', '127.0.0.1'),
        'db_name' => $read('SKILLCAREER_DB_NAME', 'skillcareer'),
        'db_user' => $read('SKILLCAREER_DB_USER', 'root'),
        'db_password' => $read('SKILLCAREER_DB_PASSWORD', ''),
        'db_charset' => 'utf8mb4',
    ];
}
