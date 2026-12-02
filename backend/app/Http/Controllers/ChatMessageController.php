<?php

namespace App\Http\Controllers;

use App\Models\ChatMessage;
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

        return response()->json($this->formatMessage($message), 201);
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
