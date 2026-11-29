# SkillCareer setup

## Requirements

- PHP 8.0 or later with PDO MySQL enabled
- MySQL 5.7.8+ or MariaDB 10.2.7+
- Apache or another PHP-capable web server

## Database

### XAMPP setup

1. Copy the project folder to `C:\xampp\htdocs\WEBsystem`.
2. In the XAMPP Control Panel, start **Apache** and **MySQL**.
3. Open `http://localhost/phpmyadmin`, choose **Import**, select this project's
   `schema.sql`, and run the import. It creates the `skillcareer` database and
   seeds the initial career and resource records.
4. Open `http://localhost/WEBsystem/Login.html`.

The default connector settings match a standard local XAMPP installation:
host `127.0.0.1`, database `skillcareer`, user `root`, and an empty password.
If you set a MySQL root password, configure the database environment variables
below for Apache before starting it.

If `skillcareer` was created before the assessment-question feature was added,
import the updated `schema.sql` again. It creates the question table and adds
the default questions without dropping existing users or assessment results.

To confirm PHP is executing the API, visit
`http://localhost/WEBsystem/api.php?action=me`. A JSON sign-in-required error
is expected when logged out. An HTML error or HTTP 405 means Apache is not
executing this project's `api.php`, or you opened the site through another
server such as VS Code Live Server.

### Other MySQL installation

You can also create the schema and seed the starter career and resource records
from the MySQL command line:

```powershell
cmd.exe /c "mysql -u root -p < schema.sql"
```

By default, the PHP connector uses `127.0.0.1`, database `skillcareer`, user
`root`, and an empty password. Configure other credentials with server
environment variables; do not put production credentials in source files:

- `SKILLCAREER_DB_HOST`
- `SKILLCAREER_DB_NAME`
- `SKILLCAREER_DB_USER`
- `SKILLCAREER_DB_PASSWORD`

## Run with PHP's development server

From this directory, configure those variables in the same terminal when
needed, then start PHP's development server. In PowerShell, for example:

```powershell
$env:SKILLCAREER_DB_HOST = "127.0.0.1"
$env:SKILLCAREER_DB_NAME = "skillcareer"
$env:SKILLCAREER_DB_USER = "root"
$env:SKILLCAREER_DB_PASSWORD = "your-local-database-password"
php -S 127.0.0.1:8000
```

Open `http://127.0.0.1:8000/Login.html`. Do not open the HTML files directly
with `file://` or use VS Code Live Server; serve the pages and API through the
same PHP server and port.

For Apache, serve this directory through the web root, enable PHP and PDO
MySQL, and configure the database environment variables in the Apache service
environment before starting it.

## Create the first administrator

With XAMPP, open PowerShell and run the CLI setup script (adjust the folder
path if your XAMPP installation is elsewhere):

```powershell
& "C:\xampp\php\php.exe" "C:\xampp\htdocs\WEBsystem\create_admin.php"
```

Enter the admin email, full name, ID, and a password of at least 12 characters
when prompted. Then open `http://localhost/WEBsystem/Login.html` and sign in
with those credentials. Admin accounts are redirected to the Admin console;
you can also visit `http://localhost/WEBsystem/Admin.html` after signing in.

If you already registered your own account as a student, you can promote it in
phpMyAdmin: select the `skillcareer` database, open the **SQL** tab, and run
the following with your account's email:

```sql
UPDATE users SET role = 'admin' WHERE email = 'you@example.com';
```

Only promote an account you control. Student registration is available from
the login page and accepts any valid email address.
