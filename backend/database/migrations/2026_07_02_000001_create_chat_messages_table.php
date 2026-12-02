<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::create('chat_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->onDelete('cascade');
            $table->string('role'); // 'user' ou 'model'
            $table->text('text');
            $table->json('scripture_quote')->nullable(); // { text, reference, source }
            $table->timestamps();
        });
    }

    public function down(): void {
        Schema::dropIfExists('chat_messages');
    }
};
