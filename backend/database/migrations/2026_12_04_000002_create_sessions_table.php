<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        // Table des sessions (driver « database ») : elle manquait, ce qui
        // rendait toutes les routes du groupe « web » inutilisables
        // (erreur 500 sur / et /login) alors que l'API, sans session,
        // fonctionnait normalement.
        if (!Schema::hasTable('sessions')) {
            Schema::create('sessions', function (Blueprint $table) {
                $table->string('id')->primary();
                $table->foreignId('user_id')->nullable()->index();
                $table->string('ip_address', 45)->nullable();
                $table->text('user_agent')->nullable();
                $table->longText('payload');
                $table->integer('last_activity')->index();
            });
        }
    }

    public function down(): void {
        Schema::dropIfExists('sessions');
    }
};
