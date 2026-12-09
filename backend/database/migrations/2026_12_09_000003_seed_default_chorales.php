<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

/**
 * Transforme les 12 chorales catholiques « pré-enregistrées » en vraies
 * lignes de base de données.
 *
 * Avant cela, ces chorales n'existaient que comme constantes dans le
 * frontend (ids « seed_0 », « seed_1 »…) : impossible d'y charger des
 * chants, et l'ajout d'un chant y échouait toujours (l'identifiant ne
 * correspondait à aucune chorale réelle). Le rapport de test v4 les
 * signalait comme « sections vides » (« Hanyé », « Chorale des
 * Enfants »). Une fois ces lignes créées, le frontend les reçoit du
 * serveur et masque ses copies locales de même nom.
 *
 * Idempotent : une chorale déjà présente (même nom) n'est pas recréée.
 * Sans aucun utilisateur en base, l'amorçage est simplement sauté.
 */
return new class extends Migration {
    public function up(): void
    {
        if (!Schema::hasTable('chorales') || !Schema::hasTable('users')) {
            return;
        }

        $ownerId = DB::table('users')->orderBy('id')->value('id');
        if (!$ownerId) {
            return;
        }

        // nom => [type, langue, categorie, description] — mêmes libellés
        // que les anciennes constantes du frontend.
        $seeds = [
            'Hanyé' => ['chorale', 'langue', 'adulte', 'Chorale en langue Hanyé'],
            'Sexweyon' => ['chorale', 'langue', 'adulte', 'Chorale en langue Sexweyon'],
            'Adjogan' => ['chorale', 'langue', 'adulte', 'Chorale en langue Adjogan'],
            'Arigbo' => ['chorale', 'langue', 'adulte', 'Chorale en langue Arigbo'],
            'Cécilienne' => ['chorale', 'langue', 'adulte', 'Chorale Cécilienne'],
            'Aluwasio' => ['chorale', 'langue', 'adulte', 'Chorale Aluwasio'],
            'Chorale des Jeunes' => ['chorale', 'langue', 'adulte', 'Chorale des Jeunes en langue'],
            'MADEB' => ['mouvement', 'mixte', 'jeunesse', 'Mouvement MADEB'],
            'Chorale des Enfants' => ['chorale', 'mixte', 'enfant', 'Chorale des Enfants'],
            'Maman Chérie' => ['chorale', 'mixte', 'jeunesse', 'Maman Chérie'],
            'Sainte Face' => ['groupe_priere', 'mixte', 'adulte', 'Groupe de prière Sainte Face'],
            'Saint Michel' => ['groupe_priere', 'mixte', 'adulte', 'Groupe de prière Saint Michel'],
        ];

        foreach ($seeds as $nom => [$type, $langue, $categorie, $description]) {
            $exists = DB::table('chorales')->where('nom', $nom)->exists();
            if ($exists) {
                continue;
            }

            DB::table('chorales')->insert([
                'user_id' => $ownerId,
                'nom' => $nom,
                'slug' => Str::slug($nom) . '-preenregistree',
                'courant' => 'catholique',
                'type' => $type,
                'langue' => $langue,
                'categorie' => $categorie,
                'logo_url' => '',
                'description' => $description,
                'ville' => 'Bénin',
                'pays' => 'Bénin',
                'membres_count' => 0,
                'est_verifie' => false,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('chorales')) {
            DB::table('chorales')->where('slug', 'like', '%-preenregistree')->delete();
        }
    }
};
