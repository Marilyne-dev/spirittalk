<?php

namespace App\Http\Controllers;

use App\Models\ChatMessage;
use App\Services\XpService;
use Illuminate\Http\Request;

class ChatMessageController extends Controller {
    // Historique du chat IA « Sagesse Divine » de l'utilisateur connecté,
    // dans l'ordre chronologique, au format attendu par le frontend.
    public function index(Request $request) {
        $messages = $request->user()->chatMessages()
            ->orderBy('created_at')
            ->limit(500)
            ->get();

        return response()->json(
            $messages->map(fn (ChatMessage $m) => $this->formatMessage($m))->values()
        );
    }

    public function store(Request $request) {
        $fields = $request->validate([
            'role' => 'required|string|in:user,model',
            'text' => 'required|string',
            'scripture_quote' => 'nullable|array',
            'scripture_quote.text' => 'nullable|string',
            'scripture_quote.reference' => 'nullable|string',
            'scripture_quote.source' => 'nullable|string',
        ]);

        $message = $request->user()->chatMessages()->create([
            'role' => $fields['role'],
            'text' => $fields['text'],
            'scripture_quote' => $fields['scripture_quote'] ?? null,
        ]);

        // XP côté serveur UNIQUEMENT : +15 par question posée au guide,
        // plafonné par XpService (3 questions rémunérées par jour, plafond
        // global quotidien). Avant ce correctif, le serveur n'attribuait
        // rien et le frontend se créditait lui-même +15 à chaque réponse —
        // une ferme d'XP illimitée (rapport v4).
        $xpGained = 0;
        if ($fields['role'] === 'user') {
            $xpGained = XpService::award($request->user(), 'ai_question', 15);
        }

        $payload = $this->formatMessage($message);
        $payload['xp_gained'] = $xpGained;
        $payload['total_xp'] = $request->user()->refresh()->xp_points;

        return response()->json($payload, 201);
    }

    private function formatMessage(ChatMessage $message): array {
        return [
            'id' => (string) $message->id,
            'role' => $message->role,
            'text' => $message->text,
            'timestamp' => $message->created_at?->format('H:i') ?? now()->format('H:i'),
            'scriptureQuote' => $message->scripture_quote,
        ];
    }
}
