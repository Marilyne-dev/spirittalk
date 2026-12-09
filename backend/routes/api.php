<?php
use App\Http\Controllers\AuthController;
use App\Http\Controllers\FavoriteVerseController;
use App\Http\Controllers\UserNoteController;
use App\Http\Controllers\InspirationController;
use App\Http\Controllers\ReadingPlanController;
use App\Http\Controllers\FriendshipController;
use App\Http\Controllers\DirectMessageController;
use App\Http\Controllers\QuizScoreController;
use App\Http\Controllers\ChatMessageController;
use App\Http\Controllers\CheckInController;
use App\Http\Controllers\SocialAuthController;
use Illuminate\Support\Facades\Route;

// Routes publiques
Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);

// Mot de passe oublié / réinitialisation (jeton envoyé par e-mail)
Route::post('/password/forgot', [AuthController::class, 'forgotPassword']);
Route::post('/password/reset', [AuthController::class, 'resetPassword']);

// Formulaire de contact public (page d'accueil)
Route::post('/contact', [\App\Http\Controllers\ContactController::class, 'store']);

// Connexion sociale (Google / Facebook) — flux OAuth côté serveur :
// le navigateur part vers le fournisseur, revient sur le callback,
// puis est redirigé vers le site avec un jeton de session.
Route::get('/auth/{provider}/redirect', [SocialAuthController::class, 'redirect']);
Route::get('/auth/{provider}/callback', [SocialAuthController::class, 'callback']);

// Routes protégées par Sanctum (Authentification requise)
Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::post('/user/change-password', [AuthController::class, 'changePassword']);
    Route::get('/user', [AuthController::class, 'profile']);
    Route::post('/user/update', [AuthController::class, 'updateProfile']);
    Route::get('/users', [AuthController::class, 'users']);
    
    // Notes de Réflexion (Journal)
    Route::apiResource('user-notes', UserNoteController::class);
    
    // Versets Favoris (Bookmarks)
    Route::apiResource('favorite-verses', FavoriteVerseController::class);
    
    // Fil Communautaire (Inspirations)
    Route::get('/inspirations', [InspirationController::class, 'index']);
    Route::post('/inspirations', [InspirationController::class, 'store']);
    Route::post('/inspirations/{id}/like', [InspirationController::class, 'like']);
    Route::post('/inspirations/{id}/comments', [InspirationController::class, 'comment']);

    // Relations, invitations et messages privés
    Route::get('/friendships', [FriendshipController::class, 'index']);
    Route::post('/friendships', [FriendshipController::class, 'store']);
    Route::post('/friendships/{id}/accept', [FriendshipController::class, 'accept']);
    Route::delete('/friendships/{id}', [FriendshipController::class, 'destroy']);
    Route::get('/direct-messages', [DirectMessageController::class, 'index']);
    Route::post('/direct-messages', [DirectMessageController::class, 'store']);
    Route::post('/direct-messages/typing', [DirectMessageController::class, 'typing']);
    Route::post('/direct-messages/call-signal', [DirectMessageController::class, 'callSignal']);
    Route::post('/direct-messages/mark-read/{senderId}', [DirectMessageController::class, 'markRead']);
    Route::get('/direct-messages/unread-counts', [DirectMessageController::class, 'unreadCounts']);

    // Scores de quiz (historique de l'utilisateur connecté)
    Route::get('/quiz-scores', [QuizScoreController::class, 'index']);
    Route::post('/quiz-scores', [QuizScoreController::class, 'store']);

    // Historique du chat IA « Sagesse Divine » (persisté côté serveur)
    Route::get('/chat-messages', [ChatMessageController::class, 'index']);
    Route::post('/chat-messages', [ChatMessageController::class, 'store']);

    // Plans de Lecture & Progression
    Route::get('/reading-plans', [ReadingPlanController::class, 'index']);
    Route::post('/reading-progress', [ReadingPlanController::class, 'updateProgress']);

    // Présence quotidienne (+50 XP une fois par jour, côté serveur)
    Route::post('/check-in', [CheckInController::class, 'store']);
});

Route::get('/test-final', function() { return 'ok'; });

// Proxy Bible — texte français via bolls.life (Bible du Semeur, BDS).
// bible-api.com ne propose aucune traduction française (translation=lsg
// y renvoie 404) ; bolls.life sert le texte français complet, livre par livre.
Route::get('/bible', function (\Illuminate\Http\Request $request) {
    $book = $request->query('book');
    $chapter = (int) $request->query('chapter');
    if (!$book || !$chapter) {
        return response()->json(['error' => 'book et chapter requis'], 400);
    }
    // Identifiants du frontend (ordre canonique) → numéro de livre bolls.life
    $bookNumbers = [
        'genesis' => 1, 'exodus' => 2, 'leviticus' => 3, 'numbers' => 4, 'deuteronomy' => 5,
        'joshua' => 6, 'judges' => 7, 'ruth' => 8, '1samuel' => 9, '2samuel' => 10,
        '1kings' => 11, '2kings' => 12, '1chronicles' => 13, '2chronicles' => 14, 'ezra' => 15,
        'nehemiah' => 16, 'esther' => 17, 'job' => 18, 'psalms' => 19, 'proverbs' => 20,
        'ecclesiastes' => 21, 'songofsongs' => 22, 'isaiah' => 23, 'jeremiah' => 24, 'lamentations' => 25,
        'ezekiel' => 26, 'daniel' => 27, 'hosea' => 28, 'joel' => 29, 'amos' => 30,
        'obadiah' => 31, 'jonah' => 32, 'micah' => 33, 'nahum' => 34, 'habakkuk' => 35,
        'zephaniah' => 36, 'haggai' => 37, 'zechariah' => 38, 'malachi' => 39, 'matthew' => 40,
        'mark' => 41, 'luke' => 42, 'john' => 43, 'acts' => 44, 'romans' => 45,
        '1corinthians' => 46, '2corinthians' => 47, 'galatians' => 48, 'ephesians' => 49, 'philippians' => 50,
        'colossians' => 51, '1thessalonians' => 52, '2thessalonians' => 53, '1timothy' => 54, '2timothy' => 55,
        'titus' => 56, 'philemon' => 57, 'hebrews' => 58, 'james' => 59, '1peter' => 60,
        '2peter' => 61, '1john' => 62, '2john' => 63, '3john' => 64, 'jude' => 65,
        'revelation' => 66,
    ];
    $bookNames = [
        'genesis' => 'Genèse', 'exodus' => 'Exode', 'leviticus' => 'Lévitique', 'numbers' => 'Nombres',
        'deuteronomy' => 'Deutéronome', 'joshua' => 'Josué', 'judges' => 'Juges', 'ruth' => 'Ruth',
        '1samuel' => '1 Samuel', '2samuel' => '2 Samuel', '1kings' => '1 Rois', '2kings' => '2 Rois',
        '1chronicles' => '1 Chroniques', '2chronicles' => '2 Chroniques', 'ezra' => 'Esdras', 'nehemiah' => 'Néhémie',
        'esther' => 'Esther', 'job' => 'Job', 'psalms' => 'Psaumes', 'proverbs' => 'Proverbes',
        'ecclesiastes' => 'Ecclésiaste', 'songofsongs' => 'Cantique des Cantiques', 'isaiah' => 'Ésaïe', 'jeremiah' => 'Jérémie',
        'lamentations' => 'Lamentations', 'ezekiel' => 'Ézéchiel', 'daniel' => 'Daniel', 'hosea' => 'Osée',
        'joel' => 'Joël', 'amos' => 'Amos', 'obadiah' => 'Abdias', 'jonah' => 'Jonas',
        'micah' => 'Michée', 'nahum' => 'Nahum', 'habakkuk' => 'Habacuc', 'zephaniah' => 'Sophonie',
        'haggai' => 'Aggée', 'zechariah' => 'Zacharie', 'malachi' => 'Malachie', 'matthew' => 'Matthieu',
        'mark' => 'Marc', 'luke' => 'Luc', 'john' => 'Jean', 'acts' => 'Actes',
        'romans' => 'Romains', '1corinthians' => '1 Corinthiens', '2corinthians' => '2 Corinthiens', 'galatians' => 'Galates',
        'ephesians' => 'Éphésiens', 'philippians' => 'Philippiens', 'colossians' => 'Colossiens', '1thessalonians' => '1 Thessaloniciens',
        '2thessalonians' => '2 Thessaloniciens', '1timothy' => '1 Timothée', '2timothy' => '2 Timothée', 'titus' => 'Tite',
        'philemon' => 'Philémon', 'hebrews' => 'Hébreux', 'james' => 'Jacques', '1peter' => '1 Pierre',
        '2peter' => '2 Pierre', '1john' => '1 Jean', '2john' => '2 Jean', '3john' => '3 Jean',
        'jude' => 'Jude', 'revelation' => 'Apocalypse',
    ];
    if (!isset($bookNumbers[$book])) {
        return response()->json(['error' => 'Livre inconnu'], 400);
    }
    $url = 'https://bolls.life/get-text/BDS/' . $bookNumbers[$book] . '/' . $chapter . '/';
    $ctx = stream_context_create(['http' => ['header' => "User-Agent: SpiritTalk/1.0\r\n", 'timeout' => 20]]);
    $response = @file_get_contents($url, false, $ctx);
    if ($response === false) {
        return response()->json(['error' => 'Bible API inaccessible'], 502);
    }
    $rows = json_decode($response, true);
    if (!is_array($rows) || count($rows) === 0) {
        return response()->json(['error' => 'Chapitre introuvable'], 404);
    }
    $verses = [];
    $fullText = '';
    foreach ($rows as $row) {
        $text = trim(html_entity_decode(strip_tags($row['text'] ?? ''), ENT_QUOTES, 'UTF-8'));
        $verses[] = ['verse' => (int) ($row['verse'] ?? 0), 'text' => $text, 'chapter' => $chapter];
        $fullText .= $text . ' ';
    }
    return response()->json([
        'reference' => ($bookNames[$book] ?? ucfirst($book)) . ' ' . $chapter,
        'text' => trim($fullText),
        'translation_name' => 'Bible du Semeur (BDS)',
        'verses' => $verses,
    ]);
});

// Proxy Gemini AI
Route::post('/gemini/chat', function (\Illuminate\Http\Request $request) {
    $userMessage = $request->input('userMessage');
    $messages = $request->input('messages', []);
    if (!$userMessage) {
        return response()->json(['error' => 'userMessage requis'], 400);
    }
    $apiKey = env('GROQ_API_KEY');
    if (!$apiKey) {
        return response()->json(['text' => '[Sagesse Divine] La paix soit avec vous.'], 200);
    }
    $formattedMessages = [['role' => 'system', 'content' => "Tu es 'Sagesse Divine', un guide spirituel bienveillant sur SpiritTalk. Réponds en français avec amour et sérénité. Cite toujours un verset de la Bible ou du Coran avec sa référence précise. Reste œcuménique."]];
    foreach ($messages as $m) {
        $formattedMessages[] = ['role' => ($m['role'] ?? 'user') === 'user' ? 'user' : 'assistant', 'content' => $m['text'] ?? ''];
    }
    $formattedMessages[] = ['role' => 'user', 'content' => $userMessage];
    // Fournisseur IA configurable (format OpenAI) : URL et modèle via l'environnement,
    // clé toujours lue dans GROQ_API_KEY (nom de la variable sur Render).
    $body = json_encode(['model' => env('AI_CHAT_MODEL', 'llama-3.3-70b-versatile'), 'messages' => $formattedMessages]);
    $opts = ['http' => ['method' => 'POST', 'header' => "Content-Type: application/json\r\nAuthorization: Bearer " . $apiKey . "\r\n", 'content' => $body, 'ignore_errors' => true, 'timeout' => 30]];
    $url = env('AI_CHAT_URL', 'https://api.groq.com/openai/v1/chat/completions');
    $result = @file_get_contents($url, false, stream_context_create($opts));
    $statusLine = $http_response_header[0] ?? 'aucune réponse HTTP';
    if ($result === false) {
        error_log('[SpiritTalk chat IA] échec transport vers ' . $url . ' — ' . $statusLine);
        return response()->json(['text' => 'Le service de sagesse est temporairement indisponible.'], 200);
    }
    $data = json_decode($result, true);
    if (!isset($data['choices'][0]['message']['content'])) {
        // Journaliser la vraie erreur du fournisseur (sans la clé) pour diagnostic.
        error_log('[SpiritTalk chat IA] réponse sans contenu — ' . $statusLine . ' — ' . substr((string) $result, 0, 300));
        return response()->json(['text' => 'Le service de sagesse est temporairement indisponible.'], 200);
    }
    $text = $data['choices'][0]['message']['content'];
    $refRegex = '/(Psaumes?|Matthieu|Coran|Sourate|Jean|Corinthiens|Philippiens|Proverbes|Galates|Al-[A-Za-z]+)\s+\d+:\d+/i';
    preg_match($refRegex, $text, $match);
    $scriptureQuote = null;
    if (!empty($match[0])) {
        $ref = $match[0];
        $isCoran = stripos($ref, 'coran') !== false || stripos($ref, 'sourate') !== false || stripos($ref, 'al-') !== false;
        $scriptureQuote = ['text' => 'Réflexion guidée par cette Écriture sainte.', 'reference' => $ref, 'source' => $isCoran ? 'Coran' : 'Bible'];
    }
    return response()->json(['text' => $text, 'scriptureQuote' => $scriptureQuote]);
});

// Version anglaise (NET Bible) — route séparée : elle ne doit PAS écraser
// la route /bible française (Louis Segond) déclarée plus haut.
Route::get('/bible/en', function (\Illuminate\Http\Request $request) {
    $book = $request->query('book');
    $chapter = $request->query('chapter');
    if (!$book || !$chapter) {
        return response()->json(['error' => 'book et chapter requis'], 400);
    }
    $url = 'https://labs.bible.org/api/?passage=' . urlencode($book) . '+' . urlencode($chapter) . '&type=json&formatting=plain';
    $result = @file_get_contents($url);
    if ($result === false) {
        return response()->json(['error' => 'Bible API inaccessible'], 502);
    }
    $verses = json_decode($result, true);
    $text = '';
    foreach ($verses as $v) {
        $text .= $v['verse'] . '. ' . $v['text'] . ' ';
    }
    return response()->json([
        'reference' => ucfirst($book) . ' ' . $chapter,
        'text' => trim($text),
        'translation_name' => 'NET Bible (English)',
        'verses' => $verses
    ]);
});

// Liste complète des 114 sourates (métadonnées alquran.cloud)
Route::get('/quran/surahs', function () {
    $result = @file_get_contents('https://api.alquran.cloud/v1/surah');
    if ($result === false) {
        return response()->json(['error' => 'Coran API inaccessible'], 502);
    }
    return response($result, 200)->header('Content-Type', 'application/json');
});

Route::get('/quran', function (\Illuminate\Http\Request $request) {
    $surah = $request->query('surah');
    $ayah = $request->query('ayah');
    if (!$surah) {
        return response()->json(['error' => 'surah requis'], 400);
    }
    $url = $ayah
        ? 'https://api.alquran.cloud/v1/ayah/' . $surah . ':' . $ayah . '/fr.hamidullah'
        : 'https://api.alquran.cloud/v1/surah/' . $surah . '/fr.hamidullah';
    $result = @file_get_contents($url);
    if ($result === false) {
        return response()->json(['error' => 'Coran API inaccessible'], 502);
    }
    return response($result, 200)->header('Content-Type', 'application/json');
});
Route::post('/upload-audio', [App\Http\Controllers\UploadController::class, 'audio']);
Route::post('/upload/video', [App\Http\Controllers\UploadController::class, 'video'])->middleware('auth:sanctum');



// ── Chorales et chansons ─────────────────────────────────────────────────
// Ces routes DOIVENT être dans le groupe auth:sanctum : les contrôleurs
// utilisent auth()->id() (auteur du chant, propriétaire de la chorale).
// Placées hors du groupe, la création échouait en erreur 500 (user_id null)
// et l'ajout d'un chant semblait « échouer en silence » (rapport v4).
Route::middleware('auth:sanctum')->group(function () {
    // Chorales
    Route::get('/chorales', [App\Http\Controllers\ChoraleController::class, 'index']);
    Route::post('/chorales', [App\Http\Controllers\ChoraleController::class, 'store']);
    Route::get('/chorales/{id}', [App\Http\Controllers\ChoraleController::class, 'show']);

    // Chansons d'une chorale
    Route::get('/chorales/{choraleId}/chansons', [App\Http\Controllers\ChansonController::class, 'index']);
    Route::post('/chansons', [App\Http\Controllers\ChansonController::class, 'store']);
    Route::post('/chansons/{id}/download', [App\Http\Controllers\ChansonController::class, 'download']);
    Route::post('/chansons/{id}/ecouter', [App\Http\Controllers\ChansonController::class, 'ecouter']);
});
// ── Paiements FedaPay — déblocage « Premium » à 200 FCFA (sandbox par défaut) ──
// Le webhook est public (appelé par les serveurs FedaPay) ; le déblocage n'est
// accordé qu'après revérification du statut réel via l'API FedaPay.
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/payments/status', [\App\Http\Controllers\PaymentController::class, 'status']);
    Route::post('/payments/fedapay/checkout', [\App\Http\Controllers\PaymentController::class, 'checkout']);
});
Route::post('/payments/fedapay/webhook', [\App\Http\Controllers\PaymentController::class, 'webhook']);
