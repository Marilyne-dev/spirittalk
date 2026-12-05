<?php

// ─────────────────────────────────────────────────────────────────────────────
// FedaPay — contribution de soutien SpiritTalk (montant écrit
// librement par l'utilisateur, aucun prix affiché, borné et validé
// côté serveur — voir config 'support' plus bas).
//
// MODE TEST (sandbox) par défaut : aucun argent réel ne bouge tant que
// FEDAPAY_ENVIRONMENT vaut 'sandbox' et que la clé est une clé sandbox
// (sk_sandbox_…). Le passage en production exigera une clé live (sk_live_…)
// ET FEDAPAY_ENVIRONMENT=live, saisis par Marilyne dans Render.
//
// Les secrets ne vivent QUE dans les variables d'environnement du serveur
// (Render → Environment) : jamais dans le code, jamais commités.
// ─────────────────────────────────────────────────────────────────────────────

return [
    // Clé secrète FedaPay (tableau de bord FedaPay → API).
    'secret_key' => env('FEDAPAY_SECRET_KEY'),

    // 'sandbox' (tests) ou 'live' (production).
    'environment' => env('FEDAPAY_ENVIRONMENT', 'sandbox'),

    // Secret de signature du webhook (wh_sandbox_… / wh_live_…), copié depuis
    // le tableau de bord FedaPay → Webhooks → le webhook concerné → « Copy key ».
    'webhook_secret' => env('FEDAPAY_WEBHOOK_SECRET'),

    // URL publique du site : FedaPay y redirige l'utilisateur après le paiement,
    // avec ?id=<transaction>&status=<statut> en paramètres (à ne JAMAIS croire
    // sur parole : le serveur revérifie toujours le statut via l'API FedaPay).
    'frontend_url' => env('FEDAPAY_FRONTEND_URL', 'https://spirittalk.vercel.app'),

    // Contribution de soutien (modèle décidé par Marilyne le 2026-12-04) :
    // l'application s'utilise gratuitement au début ; après un temps
    // d'utilisation, une contribution est demandée pour continuer, une
    // seule fois par compte. Le montant est LIBRE, choisi par
    // l'utilisateur — le serveur ne fait que le borner : minimum et
    // plafond ci-dessous, jamais de montant nul ou négatif.
    'support' => [
        'item_key' => 'soutien',
        'currency' => 'XOF',
        'min_amount' => 50,
        'max_amount' => 100000,
        'description' => 'SpiritTalk — Contribution de soutien au développement',
    ],

    // Compatibilité : les paiements de l'ancien modèle (« premium »,
    // déblocage fixe) comptent aussi comme une contribution de soutien.
    'legacy_item_keys' => ['premium'],
];
