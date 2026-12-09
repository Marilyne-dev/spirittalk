<?php

namespace App\Http\Controllers;

use App\Services\XpService;
use Illuminate\Http\Request;

/**
 * Présence quotidienne (« check-in ») : +50 XP, une seule fois par jour,
 * décidé côté serveur.
 *
 * Avant ce contrôleur, le check-in était purement local au navigateur
 * (état + date gardés dans localStorage, +50 XP crédités par le
 * frontend) : il suffisait d'effacer le stockage local pour regagner
 * les points. Désormais XpService journalise l'attribution dans
 * `xp_awards` et refuse tout second gain le même jour.
 */
class CheckInController extends Controller
{
    public function store(Request $request)
    {
        $user = $request->user();
        $xpGained = XpService::award($user, 'checkin', 50);

        return response()->json([
            'xp_gained' => $xpGained,
            'total_xp' => $user->refresh()->xp_points,
            'already_checked_in' => $xpGained === 0,
        ]);
    }
}
