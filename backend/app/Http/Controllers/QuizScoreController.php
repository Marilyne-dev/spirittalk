<?php

namespace App\Http\Controllers;

use App\Models\QuizScore;
use App\Services\XpService;
use Illuminate\Http\Request;

class QuizScoreController extends Controller {
    public function index(Request $request) {
        return response()->json(
            $request->user()->quizScores()->orderBy('played_at', 'desc')->orderBy('created_at', 'desc')->get()
        );
    }

    public function store(Request $request) {
        $request->validate([
            'score' => 'required|integer',
            'total_questions' => 'required|integer',
            'theme' => 'nullable|string',
            'source' => 'nullable|string',
            'played_at' => 'required|date',
        ]);

        $user = $request->user();

        // Anti-triche : les points XP du quiz ne sont accordés qu'une seule
        // fois par jour et par compte. Les passages suivants sont enregistrés
        // dans l'historique mais ne rapportent plus de points.
        $alreadyCompletedToday = $user->quizScores()
            ->whereDate('played_at', now()->toDateString())
            ->exists();

        $score = $user->quizScores()->create($request->all());

        // 20 XP par bonne réponse, une seule fois par jour, via XpService
        // (journalisation + plafond global quotidien).
        $xpGained = 0;
        if (!$alreadyCompletedToday) {
            $xpGained = XpService::award($user, 'quiz', (int) $request->score * 20);
        }

        return response()->json([
            'message' => $alreadyCompletedToday
                ? 'Score enregistré. Les points du quiz sont déjà comptés pour aujourd\'hui.'
                : 'Score enregistré avec succès',
            'score' => $score,
            'xp_gained' => $xpGained,
            'already_completed_today' => $alreadyCompletedToday,
            'total_xp' => $user->refresh()->xp_points
        ]);
    }
}