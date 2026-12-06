<?php
require_once __DIR__ . '/../config.php';

$action = $_GET['action'] ?? ($_POST['action'] ?? '');
$method = $_SERVER['REQUEST_METHOD'];

// Handle JSON input
$input = [];
if ($method === 'POST') {
    $raw = file_get_contents('php://input');
    if (!empty($raw)) {
        $input = json_decode($raw, true) ?? [];
    }
    // Also merge $_POST
    $input = array_merge($_POST, $input);
    if (empty($action) && isset($input['action'])) {
        $action = $input['action'];
    }
}

$db = getDb();
ensureSchemaUpgraded($db);

switch ($action) {
    case 'me':
        $user = getCurrentUser();
        if ($user) {
            jsonResponse(['success' => true, 'user' => $user]);
        } else {
            jsonResponse(['success' => false, 'user' => null]);
        }
        break;

    case 'login':
        $email = trim($input['email'] ?? '');
        $password = $input['password'] ?? '';

        if (empty($email) || empty($password)) {
            jsonResponse(['success' => false, 'error' => 'Email and password are required.'], 400);
        }

        $stmt = $db->prepare("SELECT * FROM users WHERE email = ?");
        $stmt->execute([$email]);
        $user = $stmt->fetch();

        if ($user && password_verify($password, (string)($user['password_hash'] ?? ''))) {
            session_regenerate_id(true);
            $_SESSION['user_id'] = $user['id'];
            $fresh = getCurrentUser();
            jsonResponse(['success' => true, 'user' => $fresh]);
        } else {
            jsonResponse(['success' => false, 'error' => 'Invalid email or password.'], 401);
        }
        break;

    case 'register':
        $name = trim($input['name'] ?? '');
        $email = trim($input['email'] ?? '');
        $password = $input['password'] ?? '';
        $wilayaId = intval($input['wilaya_id'] ?? 16);
        $wilayaName = trim($input['wilaya_name'] ?? 'Alger');

        if (empty($name) || empty($email) || empty($password)) {
            jsonResponse(['success' => false, 'error' => 'All fields are required.'], 400);
        }

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            jsonResponse(['success' => false, 'error' => 'Please enter a valid email address.'], 400);
        }

        if (strlen($password) < 6) {
            jsonResponse(['success' => false, 'error' => 'Password must be at least 6 characters.'], 400);
        }

        // Check duplicate
        $stmt = $db->prepare("SELECT id FROM users WHERE email = ?");
        $stmt->execute([$email]);
        if ($stmt->fetch()) {
            jsonResponse(['success' => false, 'error' => 'An account with this email already exists.'], 400);
        }

        $passHash = password_hash($password, PASSWORD_BCRYPT);
        $insert = $db->prepare("INSERT INTO users (name, email, password_hash, wilaya_id, wilaya_name) VALUES (?, ?, ?, ?, ?)");
        $insert->execute([$name, $email, $passHash, $wilayaId, $wilayaName]);
        $userId = $db->lastInsertId();

        session_regenerate_id(true);
        $_SESSION['user_id'] = $userId;

        // Seed some starter tasks for the new user
        $today = date('Y-m-d');
        $db->prepare("INSERT INTO tasks (user_id, title, due_date, due_time, priority, category, reminder_minutes) VALUES (?, ?, ?, ?, ?, ?, ?)")
           ->execute([$userId, 'Welcome to Student Life Planner! Complete your setup', $today, '12:00', 'high', 'Academic', 0]);
        $db->prepare("INSERT INTO habits (user_id, title, icon, current_streak) VALUES (?, ?, ?, ?)")
           ->execute([$userId, 'Drink 2L Water Daily', 'droplet', 1]);

        $user = getCurrentUser();
        jsonResponse(['success' => true, 'user' => $user]);
        break;

    case 'quick_demo':
        // Sign in immediately as demo user
        $stmt = $db->prepare("SELECT * FROM users WHERE email = ?");
        $stmt->execute(['demo@student.edu']);
        $user = $stmt->fetch();
        if (!$user) {
            seedDemoData();
            $stmt->execute(['demo@student.edu']);
            $user = $stmt->fetch();
        }
        if (!$user) {
            jsonResponse(['success' => false, 'error' => 'Demo account could not be created.'], 500);
        }
        session_regenerate_id(true);
        $_SESSION['user_id'] = $user['id'];
        $fresh = getCurrentUser();
        jsonResponse(['success' => true, 'user' => $fresh]);
        break;

    case 'logout':
        $_SESSION = [];
        if (ini_get("session.use_cookies")) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', time() - 42000,
                $params["path"], $params["domain"],
                $params["secure"], $params["httponly"]
            );
        }
        session_destroy();
        jsonResponse(['success' => true]);
        break;

    case 'profile':
        $user = requireAuth();
        $name = trim($input['name'] ?? $user['name']);
        if (empty($name)) {
            jsonResponse(['success' => false, 'error' => 'Display name cannot be empty.'], 400);
        }
        $wilayaId = intval($input['wilaya_id'] ?? $user['wilaya_id']);
        $wilayaName = trim($input['wilaya_name'] ?? $user['wilaya_name']);
        $theme = in_array($input['theme'] ?? '', ['light', 'dark', 'system']) ? $input['theme'] : $user['theme'];
        $lang = in_array($input['language'] ?? '', ['en', 'ar', 'fr']) ? $input['language'] : $user['language'];
        $allowedAccents = ['ember', 'indigo', 'emerald', 'cobalt', 'amber', 'violet'];
        $accent = in_array($input['accent_color'] ?? '', $allowedAccents) ? $input['accent_color'] : ($user['accent_color'] ?? 'ember');
        $density = in_array($input['ui_density'] ?? '', ['comfortable', 'compact']) ? $input['ui_density'] : ($user['ui_density'] ?? 'comfortable');
        $reducedMotion = isset($input['reduced_motion']) ? (int)(bool)$input['reduced_motion'] : intval($user['reduced_motion'] ?? 0);
        $onboardingDone = isset($input['onboarding_done']) ? (int)(bool)$input['onboarding_done'] : intval($user['onboarding_done'] ?? 0);
        $pWork = max(5, min(90, intval($input['pomodoro_work'] ?? ($user['pomodoro_work'] ?? 25))));
        $pShort = max(1, min(30, intval($input['pomodoro_short'] ?? ($user['pomodoro_short'] ?? 5))));
        $pLong = max(5, min(45, intval($input['pomodoro_long'] ?? ($user['pomodoro_long'] ?? 15))));
        $alarmEnabled = isset($input['alarm_enabled']) ? (int)(bool)$input['alarm_enabled'] : intval($user['alarm_enabled'] ?? 1);
        $allowedSounds = ['marimba', 'horizon', 'bell', 'pulse'];
        $alarmSound = in_array($input['alarm_sound'] ?? '', $allowedSounds) ? $input['alarm_sound'] : ($user['alarm_sound'] ?? 'marimba');
        $alarmVol = max(0, min(100, intval($input['alarm_volume'] ?? ($user['alarm_volume'] ?? 75))));

        $stmt = $db->prepare("UPDATE users SET name = ?, wilaya_id = ?, wilaya_name = ?, theme = ?, language = ?, accent_color = ?, ui_density = ?, reduced_motion = ?, onboarding_done = ?, pomodoro_work = ?, pomodoro_short = ?, pomodoro_long = ?, alarm_enabled = ?, alarm_sound = ?, alarm_volume = ? WHERE id = ?");
        $stmt->execute([$name, $wilayaId, $wilayaName, $theme, $lang, $accent, $density, $reducedMotion, $onboardingDone, $pWork, $pShort, $pLong, $alarmEnabled, $alarmSound, $alarmVol, $user['id']]);

        $updated = getCurrentUser();
        jsonResponse(['success' => true, 'user' => $updated]);
        break;

    case 'google_auth':
        if (empty(GOOGLE_CLIENT_ID)) {
            jsonResponse([
                'success' => false,
                'configured' => false,
                'error' => 'Google Client ID is not configured yet in .env. Please configure GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.'
            ]);
        }
        $state = bin2hex(random_bytes(16));
        $_SESSION['oauth_state'] = $state;
        $params = http_build_query([
            'client_id' => GOOGLE_CLIENT_ID,
            'redirect_uri' => GOOGLE_REDIRECT_URI,
            'response_type' => 'code',
            'scope' => 'openid email profile',
            'access_type' => 'online',
            'state' => $state
        ]);
        $url = "https://accounts.google.com/o/oauth2/v2/auth?" . $params;
        jsonResponse(['success' => true, 'configured' => true, 'auth_url' => $url]);
        break;

    case 'google_callback':
        $code = $_GET['code'] ?? '';
        $state = $_GET['state'] ?? '';
        if (empty($code) || empty(GOOGLE_CLIENT_ID) || empty(GOOGLE_CLIENT_SECRET)) {
            header('Location: ../index.php?error=oauth_unconfigured');
            exit;
        }
        if (empty($_SESSION['oauth_state']) || !hash_equals($_SESSION['oauth_state'], $state)) {
            header('Location: ../index.php?error=oauth_state_invalid');
            exit;
        }
        unset($_SESSION['oauth_state']);

        // Exchange code for access token
        $ch = curl_init('https://oauth2.googleapis.com/token');
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_POST, true);
        curl_setopt($ch, CURLOPT_POSTFIELDS, http_build_query([
            'code' => $code,
            'client_id' => GOOGLE_CLIENT_ID,
            'client_secret' => GOOGLE_CLIENT_SECRET,
            'redirect_uri' => GOOGLE_REDIRECT_URI,
            'grant_type' => 'authorization_code'
        ]));
        $tokenRes = curl_exec($ch);
        curl_close($ch);
        $tokenData = json_decode($tokenRes, true);

        if (!empty($tokenData['access_token'])) {
            $ui = curl_init('https://www.googleapis.com/oauth2/v2/userinfo');
            curl_setopt($ui, CURLOPT_RETURNTRANSFER, true);
            curl_setopt($ui, CURLOPT_HTTPHEADER, ['Authorization: Bearer ' . $tokenData['access_token']]);
            $userData = json_decode(curl_exec($ui), true);
            curl_close($ui);

            if (!empty($userData['email'])) {
                $email = $userData['email'];
                $name = $userData['name'] ?? 'Google User';
                $googleId = $userData['id'] ?? '';
                $avatar = $userData['picture'] ?? '';

                // Find or create
                $stmt = $db->prepare("SELECT * FROM users WHERE email = ?");
                $stmt->execute([$email]);
                $existing = $stmt->fetch();

                if ($existing) {
                    $db->prepare("UPDATE users SET google_id = ?, avatar = ? WHERE id = ?")->execute([$googleId, $avatar, $existing['id']]);
                    session_regenerate_id(true);
                    $_SESSION['user_id'] = $existing['id'];
                } else {
                    $db->prepare("INSERT INTO users (name, email, google_id, avatar, wilaya_id, wilaya_name) VALUES (?, ?, ?, ?, 16, 'Alger')")
                       ->execute([$name, $email, $googleId, $avatar]);
                    session_regenerate_id(true);
                    $_SESSION['user_id'] = $db->lastInsertId();
                }
                header('Location: ../index.php?login=google_success');
                exit;
            }
        }
        header('Location: ../index.php?error=oauth_failed');
        exit;

    default:
        jsonResponse(['error' => 'Invalid auth action'], 400);
}
