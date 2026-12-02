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
use Illuminate\Support\Facades\Route;

// Routes publiques
Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);

// Routes protégées par Sanctum (Authentification requise)
Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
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
});

Route::get('/test-final', function() { return 'ok'; });

// Proxy Bible API
Route::get('/bible', function (\Illuminate\Http\Request $request) {
    $book = $request->query('book');
    $chapter = $request->query('chapter');
    if (!$book || !$chapter) {
        return response()->json(['error' => 'book et chapter requis'], 400);
    }
    $url = 'https://bible-api.com/' . urlencode($book) . '+' . urlencode($chapter) . '?translation=lsg';
    $response = @file_get_contents($url);
    if ($response === false) {
        return response()->json(['error' => 'Bible API inaccessible'], 502);
    }
    return response($response, 200)->header('Content-Type', 'application/json');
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
    $opts = ['http' => ['method' => 'POST', 'header' => "Content-Type: application/json\r\nAuthorization: Bearer " . $apiKey . "\r\n", 'content' => $body]];
    $url = env('AI_CHAT_URL', 'https://api.groq.com/openai/v1/chat/completions');
    $result = @file_get_contents($url, false, stream_context_create($opts));
    if ($result === false) {
        return response()->json(['text' => 'Le service de sagesse est temporairement indisponible.'], 200);
    }
    $data = json_decode($result, true);
    $text = $data['choices'][0]['message']['content'] ?? 'Que la paix guide vos pas.';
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



// ── Ajoute ces lignes dans routes/api.php dans le groupe auth:sanctum ────

// Chorales
Route::get('/chorales', [App\Http\Controllers\ChoraleController::class, 'index']);
Route::post('/chorales', [App\Http\Controllers\ChoraleController::class, 'store']);
Route::get('/chorales/{id}', [App\Http\Controllers\ChoraleController::class, 'show']);

// Chansons d'une chorale
Route::get('/chorales/{choraleId}/chansons', [App\Http\Controllers\ChansonController::class, 'index']);
Route::post('/chansons', [App\Http\Controllers\ChansonController::class, 'store']);
Route::post('/chansons/{id}/download', [App\Http\Controllers\ChansonController::class, 'download']);
Route::post('/chansons/{id}/ecouter', [App\Http\Controllers\ChansonController::class, 'ecouter']);