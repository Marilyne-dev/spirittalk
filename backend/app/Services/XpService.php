<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * Attribution des points XP — SOURCE UNIQUE côté serveur.
 *
 * Avant ce service, chaque contrôleur incrémentait `xp_points` librement
 * et, pire, le frontend s'attribuait lui-même des points (ex. +15 par
 * question posée à l'IA, crédités dans le navigateur sans aucun contrôle
 * serveur — « ferme d'XP » signalée par le rapport de test v4).
 *
 * Règles appliquées ici, pour TOUTES les actions :
 *  - un plafond par action et par jour (ex. questions à l'IA : 3 × 15 XP) ;
 *  - un plafond global de 500 XP par jour et par compte ;
 *  - chaque attribution est journalisée dans la table `xp_awards`, ce qui
 *    rend les plafonds vérifiables et l'historique auditable.
 *
 * La méthode renvoie le nombre de points RÉELLEMENT accordés (0 si le
 * plafond est atteint) ; les contrôleurs renvoient ensuite `xp_gained` et
 * `total_xp` au frontend, qui n'a plus jamais à inventer de points.
 */
class XpService
{
    public const DAILY_GLOBAL_CAP = 500;

    /** Nombre maximal d'attributions par action et par jour. */
    private const ACTION_DAILY_LIMITS = [
        'ai_question' => 3,      // 3 × 15 XP de questions au guide IA
        'checkin' => 1,          // présence quotidienne : 1 × 50 XP
        'reading_day' => 3,      // 3 plans × 15 XP de lecture par jour
        'note' => 3,             // 3 × 25 XP de notes du journal
        'favorite' => 5,         // 5 × 15 XP de versets favoris
        'post' => 5,             // 5 × 30 XP de publications
        'quiz' => 1,             // le quiz est déjà limité à 1 fois/jour
        // 'reading_complete' (+150) : pas de limite d'action — un plan ne
        // se termine qu'une fois ; le plafond global s'applique.
    ];

    public static function award(User $user, string $action, int $amount): int
    {
        if ($amount <= 0) {
            return 0;
        }

        $today = now()->toDateString();

        if (isset(self::ACTION_DAILY_LIMITS[$action])) {
            $countToday = DB::table('xp_awards')
                ->where('user_id', $user->id)
                ->where('action', $action)
                ->where('awarded_on', $today)
                ->count();
            if ($countToday >= self::ACTION_DAILY_LIMITS[$action]) {
                return 0;
            }
        }

        $totalToday = (int) DB::table('xp_awards')
            ->where('user_id', $user->id)
            ->where('awarded_on', $today)
            ->sum('amount');

        $remaining = self::DAILY_GLOBAL_CAP - $totalToday;
        if ($remaining <= 0) {
            return 0;
        }

        $granted = min($amount, $remaining);

        DB::table('xp_awards')->insert([
            'user_id' => $user->id,
            'action' => $action,
            'amount' => $granted,
            'awarded_on' => $today,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $user->increment('xp_points', $granted);
        self::updateLevel($user->refresh());

        return $granted;
    }

    /** Seuils de niveau — mêmes valeurs que celles déjà utilisées dans l'app. */
    private static function updateLevel(User $user): void
    {
        $level = match (true) {
            $user->xp_points >= 2000 => 'Sage Illuminé',
            $user->xp_points >= 1000 => 'Pèlerin Averti',
            $user->xp_points >= 400 => 'Chercheur de Vérité',
            default => $user->level,
        };

        if ($level !== $user->level) {
            $user->level = $level;
            $user->save();
        }
    }
}
