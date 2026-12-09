<?php

namespace App\Http\Controllers;

use App\Models\Inspiration;
use App\Services\XpService;
use Illuminate\Http\Request;
use Pusher\Pusher;

class InspirationController extends Controller {

    private function pusher(): Pusher {
        return new Pusher(
            env('PUSHER_APP_KEY'),
            env('PUSHER_APP_SECRET'),
            env('PUSHER_APP_ID'),
            [
                'cluster' => env('PUSHER_APP_CLUSTER', 'eu'),
                'useTLS' => true,
            ]
        );
    }

    public function index() {
        $inspirations = Inspiration::with(['user', 'comments.user'])
            ->where('is_public', true)
            ->orderBy('created_at', 'desc')
            ->get();

        return response()->json($inspirations);
    }

    public function store(Request $request) {
        // Le texte n'est plus exigé à lui tout seul : une publication
        // composée uniquement d'une photo (ou d'une vidéo) est valide.
        // Avant ce correctif, « content => required » rejetait en 422
        // toute photo publiée sans texte, et le client avalait l'erreur —
        // la publication disparaissait au rechargement. On exige donc au
        // moins UN élément : texte, image ou vidéo.
        $validated = $request->validate([
            'content' => 'nullable|string',
            'verse_reference' => 'nullable|string',
            'verse_text' => 'nullable|string',
            'source' => 'nullable|string',
            'images' => 'nullable|array',
            'images.*' => 'string|max:2000000',
            'video_url' => 'nullable|string',
            'is_public' => 'boolean'
        ]);

        $hasText = isset($validated['content']) && trim($validated['content']) !== '';
        $hasImages = !empty($validated['images']);
        $hasVideo = !empty($validated['video_url']);
        if (!$hasText && !$hasImages && !$hasVideo) {
            throw \Illuminate\Validation\ValidationException::withMessages([
                'content' => 'Écrivez un texte ou ajoutez une photo pour publier.',
            ]);
        }

        $inspiration = $request->user()->inspirations()->create([
            'content' => $validated['content'] ?? '',
            'verse_reference' => $validated['verse_reference'] ?? null,
            'verse_text' => $validated['verse_text'] ?? null,
            'source' => $validated['source'] ?? null,
            'images' => $validated['images'] ?? null,
            'video_url' => $validated['video_url'] ?? null,
            'is_public' => $validated['is_public'] ?? true,
        ]);
        $inspiration->load(['user', 'comments.user']);

        // +30 XP pour une publication, via XpService (plafonds journaliers).
        $user = $request->user();
        XpService::award($user, 'post', 30);

        // ── Diffusion temps réel du nouveau post ─────────────────────────
        try {
            $this->pusher()->trigger('spirittalk-community', 'new-post', [
                'id' => (string) $inspiration->id,
                'name' => $inspiration->user->name ?? 'Anonyme',
                'username' => $inspiration->user->username ?? 'user',
                'avatar' => $inspiration->user->avatar ?? null,
                'content' => $inspiration->content,
                'religion' => $inspiration->user->religion ?? 'Mixte',
                'likes' => 0,
                'time' => $inspiration->created_at->translatedFormat('d M Y'),
                'images' => $inspiration->images,
                'videoUrl' => $inspiration->video_url,
                'verse_reference' => $inspiration->verse_reference,
                'verse_text' => $inspiration->verse_text,
            ]);
        } catch (\Exception $e) {
            \Log::warning('Pusher broadcast (new-post) failed: ' . $e->getMessage());
        }

        return response()->json($inspiration, 201);
    }

    public function like($id) {
        $inspiration = Inspiration::findOrFail($id);
        $inspiration->increment('likes');

        // ── Diffusion temps réel du like ──────────────────────────────────
        try {
            $this->pusher()->trigger('spirittalk-community', 'post-liked', [
                'postId' => (string) $inspiration->id,
                'likes' => $inspiration->likes,
            ]);
        } catch (\Exception $e) {
            \Log::warning('Pusher broadcast (post-liked) failed: ' . $e->getMessage());
        }

        return response()->json([
            'id' => $inspiration->id,
            'likes' => $inspiration->likes
        ]);
    }

    public function comment(Request $request, $id) {
        $fields = $request->validate([
            'content' => 'required|string',
        ]);

        $inspiration = Inspiration::findOrFail($id);
        $comment = $inspiration->comments()->create([
            'user_id' => $request->user()->id,
            'content' => $fields['content'],
        ]);
        $comment->load('user');

        // ── Diffusion temps réel du commentaire ───────────────────────────
        try {
            $this->pusher()->trigger('spirittalk-community', 'post-commented', [
                'postId' => (string) $inspiration->id,
                'comment' => [
                    'id' => (string) $comment->id,
                    'authorName' => $comment->user->name ?? 'Anonyme',
                    'authorAvatar' => $comment->user->avatar ?? null,
                    'content' => $comment->content,
                    'time' => "À l'instant",
                ],
            ]);
        } catch (\Exception $e) {
            \Log::warning('Pusher broadcast (post-commented) failed: ' . $e->getMessage());
        }

        return response()->json($comment, 201);
    }
}