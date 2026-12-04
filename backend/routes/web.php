<?php

use Illuminate\Support\Facades\Route;

/*
 * Route nommée 'login' requise par Laravel quand auth:sanctum rejette une requête.
 * Retourne du JSON (pas une redirection HTML) pour les clients API.
 */
Route::get('/login', function () {
    return response()->json(['message' => 'Non authentifié. Veuillez vous connecter.'], 401);
})->name('login');

/*
 * Page d'identité publique du domaine de l'API : explique à tout visiteur
 * (et aux systèmes de réputation comme Google Safe Browsing) que ce domaine
 * est le serveur technique de l'application SpiritTalk, et renvoie vers le
 * site officiel. Évite un domaine « nu » sans identité (404 par défaut).
 */
Route::get('/', function () {
    $html = '<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8">'
        . '<meta name="viewport" content="width=device-width, initial-scale=1">'
        . '<title>SpiritTalk — Serveur API</title></head>'
        . '<body style="font-family: Georgia, serif; background:#FDFBF7; color:#1E293B; padding:40px 20px;">'
        . '<div style="max-width:560px; margin:0 auto; background:#ffffff; border:1px solid #EDE6DA; border-radius:16px; padding:32px; text-align:center;">'
        . '<h1 style="color:#0d2b21; font-size:24px;">SpiritTalk</h1>'
        . '<p>Ceci est le serveur technique (API) de l\'application SpiritTalk : lecture de la Bible et du Coran, guide spirituel et communauté.</p>'
        . '<p>Pour utiliser l\'application, rendez-vous sur le site officiel :</p>'
        . '<p><a href="https://spirittalk.vercel.app" style="background:#2E7D6B; color:#ffffff; padding:12px 20px; border-radius:10px; text-decoration:none;">Ouvrir SpiritTalk</a></p>'
        . '</div></body></html>';
    return response($html, 200)->header('Content-Type', 'text/html; charset=utf-8');
});