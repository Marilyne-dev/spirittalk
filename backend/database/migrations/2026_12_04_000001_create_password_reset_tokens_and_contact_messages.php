<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        // Jetons de réinitialisation de mot de passe (parcours « Mot de passe oublié »)
        if (!Schema::hasTable('password_reset_tokens')) {
            Schema::create('password_reset_tokens', function (Blueprint $table) {
                $table->string('email')->primary();
                $table->string('token');
                $table->timestamp('created_at')->nullable();
            });
        }

        // Messages du formulaire de contact public
        if (!Schema::hasTable('contact_messages')) {
            Schema::create('contact_messages', function (Blueprint $table) {
                $table->id();
                $table->string('name');
                $table->string('email');
                $table->string('subject')->nullable();
                $table->text('message');
                $table->timestamps();
            });
        }

        // Favoris : livre/chapitre/verset deviennent facultatifs (les favoris
        // enregistrés depuis un résultat de recherche ou le guide IA n'ont
        // pas toujours ces trois informations structurées).
        if (Schema::hasTable('favorite_verses')) {
            Schema::table('favorite_verses', function (Blueprint $table) {
                $table->string('book')->nullable()->change();
                $table->integer('chapter')->nullable()->change();
                $table->integer('verse')->nullable()->change();
            });
        }
    }

    public function down(): void {
        if (Schema::hasTable('favorite_verses')) {
            Schema::table('favorite_verses', function (Blueprint $table) {
                $table->string('book')->nullable(false)->change();
                $table->integer('chapter')->nullable(false)->change();
                $table->integer('verse')->nullable(false)->change();
            });
        }
        Schema::dropIfExists('contact_messages');
        Schema::dropIfExists('password_reset_tokens');
    }
};
