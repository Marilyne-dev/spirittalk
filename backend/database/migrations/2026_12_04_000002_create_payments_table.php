<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->onDelete('cascade');
            // Ce qui est débloqué : 'premium' aujourd'hui ; d'autres clés
            // pourront être ajoutées plus tard sans refonte (déblocage par élément).
            $table->string('item_key')->default('premium');
            // Montant imposé côté serveur au moment de la création (en FCFA).
            $table->unsignedInteger('amount');
            $table->string('currency', 3)->default('XOF');
            // pending → approved / declined / canceled (statuts FedaPay revérifiés via l'API)
            $table->string('status')->default('pending');
            $table->string('fedapay_transaction_id')->nullable()->unique();
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'item_key', 'status']);
        });
    }

    public function down(): void {
        Schema::dropIfExists('payments');
    }
};
