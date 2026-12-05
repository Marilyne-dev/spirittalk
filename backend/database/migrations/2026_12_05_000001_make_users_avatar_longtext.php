<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        // La photo de profil est stockée en base64 (data URL) directement
        // dans users.avatar : c'est le mécanisme durable de l'application
        // (le disque de Render est éphémère). La colonne d'origine était un
        // VARCHAR(255) : dès qu'un utilisateur importait une vraie photo,
        // la mise à jour du profil échouait en erreur 500 et NI la photo NI
        // le nom n'étaient enregistrés. Passage en LONGTEXT.
        if (Schema::hasColumn('users', 'avatar')) {
            DB::statement('ALTER TABLE `users` MODIFY `avatar` LONGTEXT NULL');
        }
    }

    public function down(): void {
        if (Schema::hasColumn('users', 'avatar')) {
            DB::statement('ALTER TABLE `users` MODIFY `avatar` VARCHAR(255) NULL');
        }
    }
};
