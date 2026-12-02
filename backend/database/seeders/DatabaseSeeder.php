<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // Plans de lecture de démarrage (La Paix Intérieure, Sagesse des
        // Anciens, Le Chemin du Pardon) : sans eux, la fonctionnalité
        // « Plans de lecture » démarre vide sur une base neuve.
        $this->call(ReadingPlansSeeder::class);
    }
}
