<?php

// ─────────────────────────────────────────────────────────────────────────────
// FedaPay — paiement du déblocage « Premium » SpiritTalk (200 FCFA).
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

    // Offre unique actuelle. Le montant est imposé ICI, côté serveur :
    // le client ne peut jamais choisir ni modifier le prix.
    // Pour ajouter plus tard un déblocage par élément, ajouter une entrée
    // dans ce tableau et accepter son item_key au checkout.
    'offers' => [
        'premium' => [
            'amount' => 200,
            'currency' => 'XOF',
            'description' => 'SpiritTalk — Déblocage Premium (paiement unique)',
        ],
    ],
];
