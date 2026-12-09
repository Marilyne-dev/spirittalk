<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Garde-fou de progression des plans de lecture : date du dernier jour
 * validé. Le serveur n'autorise qu'UN avancement par plan et par jour
 * calendaire — avant cela, le frontend envoyait lui-même le numéro du
 * jour et pouvait regagner des XP à chaque clic après rechargement
 * (rapport de test v4).
 */
return new class extends Migration {
    public function up(): void
    {
        if (Schema::hasTable('reading_progress') && !Schema::hasColumn('reading_progress', 'last_advanced_on')) {
            Schema::table('reading_progress', function (Blueprint $table) {
                $table->date('last_advanced_on')->nullable();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('reading_progress') && Schema::hasColumn('reading_progress', 'last_advanced_on')) {
            Schema::table('reading_progress', function (Blueprint $table) {
                $table->dropColumn('last_advanced_on');
            });
        }
    }
};
