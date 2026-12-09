<?php

namespace App\Http\Controllers;

use App\Models\ReadingPlan;
use App\Models\ReadingProgress;
use App\Services\XpService;
use Illuminate\Http\Request;

class ReadingPlanController extends Controller {
    public function index(Request $request) {
        $plans = ReadingPlan::all();
        $user = $request->user();

        // Ajoute l'état de progression de l'utilisateur pour chaque plan
        $plansWithProgress = $plans->map(function ($plan) use ($user) {
            $progress = ReadingProgress::where('user_id', $user->id)
                ->where('reading_plan_id', $plan->id)
                ->first();

            return [
                'id' => $plan->id,
                'title' => $plan->title,
                'description' => $plan->description,
                'theme' => $plan->theme,
                'duration_days' => $plan->duration_days,
                'cover_image' => $plan->cover_image,
                'source' => $plan->source,
                'progress' => $progress ? [
                    'current_day' => $progress->current_day,
                    'percentage' => $progress->percentage,
                    'completed' => (bool)$progress->completed
                ] : null
            ];
        });

        return response()->json($plansWithProgress);
    }

    /**
     * Avance la progression d'UN jour — décision entièrement côté serveur.
     *
     * Avant ce correctif, le client envoyait lui-même `current_day`,
     * `percentage` et `completed` : après un rechargement, l'état local
     * désynchronisé permettait de regagner +15 XP à chaque clic sur
     * « Marquer comme lu » (ferme d'XP du rapport v4). Désormais le
     * client ne dit que « avance ce plan » ; le serveur avance d'un seul
     * jour par jour calendaire, calcule le pourcentage et la complétion,
     * et attribue les XP via XpService (plafonds journaliers).
     */
    public function updateProgress(Request $request) {
        $request->validate([
            'reading_plan_id' => 'required|exists:reading_plans,id'
        ]);

        $user = $request->user();
        $plan = ReadingPlan::findOrFail($request->reading_plan_id);

        $progress = ReadingProgress::firstOrCreate(
            [
                'user_id' => $user->id,
                'reading_plan_id' => $plan->id
            ],
            [
                'current_day' => 0,
                'percentage' => 0,
                'completed' => false
            ]
        );

        $today = now()->toDateString();
        $xpGained = 0;
        $advanced = false;
        $alreadyAdvancedToday = false;

        if ((bool) $progress->completed) {
            // Plan déjà terminé : aucun avancement, aucun XP.
        } elseif ($progress->last_advanced_on === $today) {
            $alreadyAdvancedToday = true;
        } else {
            $wasCompleted = (bool) $progress->completed;
            $progress->current_day = min((int) $progress->current_day + 1, (int) $plan->duration_days);
            $progress->percentage = (int) round($progress->current_day / max(1, (int) $plan->duration_days) * 100);
            $progress->completed = $progress->current_day >= (int) $plan->duration_days;
            $progress->last_advanced_on = $today;
            $progress->save();
            $advanced = true;

            $xpGained += XpService::award($user, 'reading_day', 15);
            if ($progress->completed && !$wasCompleted) {
                $xpGained += XpService::award($user, 'reading_complete', 150);
            }
        }

        return response()->json([
            'success' => true,
            'progress' => $progress,
            'xp_gained' => $xpGained,
            'total_xp' => $user->refresh()->xp_points,
            'advanced' => $advanced,
            'already_advanced_today' => $alreadyAdvancedToday
        ]);
    }
}