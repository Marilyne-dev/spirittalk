<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Journal des attributions de points XP (voir App\Services\XpService).
 * Permet d'appliquer un plafond par action et un plafond global
 * quotidien, et de prouver côté serveur combien de points ont été
 * accordés, quand et pour quelle action.
 */
return new class extends Migration {
    public function up(): void
    {
        if (!Schema::hasTable('xp_awards')) {
            Schema::create('xp_awards', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained()->onDelete('cascade');
                $table->string('action', 50);
                $table->unsignedInteger('amount');
                $table->date('awarded_on');
                $table->timestamps();
                $table->index(['user_id', 'awarded_on']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('xp_awards');
    }
};
