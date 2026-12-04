<?php

namespace App\Services;

use App\Models\Payment;
use App\Models\User;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Client minimal de l'API FedaPay (documentation : docs.fedapay.com).
 *
 * Flux : POST /transactions → POST /transactions/{id}/token → redirection
 * de l'utilisateur vers l'URL de paiement hébergée par FedaPay →
 * confirmation par webhook ET revérification du statut via
 * GET /transactions/{id} (on ne croit jamais le statut venu de l'URL
 * de retour ni du seul corps du webhook).
 *
 * Les réponses de l'API FedaPay peuvent être imbriquées
 * (ex. { "v1/transaction": { … } }) : les champs utiles sont donc
 * recherchés en profondeur plutôt qu'à un emplacement figé.
 */
class FedaPayService {
    public function baseUrl(): string {
        return config('fedapay.environment') === 'live'
            ? 'https://api.fedapay.com/v1'
            : 'https://sandbox-api.fedapay.com/v1';
    }

    public function isConfigured(): bool {
        return !empty(config('fedapay.secret_key'));
    }

    private function client() {
        return Http::withToken(config('fedapay.secret_key'))
            ->acceptJson()
            ->timeout(30);
    }

    /** Recherche récursive d'une clé dans une réponse JSON décodée. */
    private function deepFind($data, array $keys) {
        if (!is_array($data)) {
            return null;
        }
        foreach ($keys as $key) {
            if (array_key_exists($key, $data) && $data[$key] !== null && $data[$key] !== '') {
                return $data[$key];
            }
        }
        foreach ($data as $value) {
            if (is_array($value)) {
                $found = $this->deepFind($value, $keys);
                if ($found !== null) {
                    return $found;
                }
            }
        }
        return null;
    }

    /**
     * Crée la transaction FedaPay pour un paiement local et génère le lien
     * de paiement hébergé. Retourne ['id' => …, 'url' => …].
     *
     * @throws \RuntimeException si FedaPay refuse ou est injoignable.
     */
    public function createPaymentLink(Payment $payment, User $user): array {
        if (!$this->isConfigured()) {
            throw new \RuntimeException('FedaPay non configuré côté serveur (FEDAPAY_SECRET_KEY absente).');
        }

        $description = config('fedapay.support.description');
        if (!$description) {
            throw new \RuntimeException("Configuration de soutien absente (fedapay.support).");
        }

        $name = trim((string) $user->name) ?: 'Client SpiritTalk';
        $parts = preg_split('/\s+/', $name, 2);
        $customer = [
            'firstname' => $parts[0],
            'lastname' => $parts[1] ?? $parts[0],
            'email' => $user->email,
        ];

        $callbackUrl = rtrim(config('fedapay.frontend_url'), '/') . '/';

        $create = $this->client()->post($this->baseUrl() . '/transactions', [
            'description' => $description,
            'amount' => (int) $payment->amount,
            'currency' => ['iso' => $payment->currency],
            'callback_url' => $callbackUrl,
            'customer' => $customer,
        ]);

        if (!$create->successful()) {
            Log::warning('FedaPay : création de transaction refusée', ['body' => $create->body()]);
            throw new \RuntimeException('FedaPay a refusé la création du paiement.');
        }

        $transactionId = $this->deepFind($create->json(), ['id']);
        if (!$transactionId) {
            throw new \RuntimeException('Réponse FedaPay sans identifiant de transaction.');
        }

        $token = $this->client()->post($this->baseUrl() . "/transactions/{$transactionId}/token");
        if (!$token->successful()) {
            Log::warning('FedaPay : génération du token refusée', ['body' => $token->body()]);
            throw new \RuntimeException('FedaPay a refusé la génération du lien de paiement.');
        }

        $url = $this->deepFind($token->json(), ['url']);
        if (!$url) {
            throw new \RuntimeException('Réponse FedaPay sans lien de paiement.');
        }

        return ['id' => (string) $transactionId, 'url' => $url];
    }

    /**
     * Relit l'état RÉEL d'une transaction directement chez FedaPay.
     * Retourne ['status' => …, 'amount' => …] ou null si illisible.
     */
    public function retrieveTransaction(string $transactionId): ?array {
        if (!$this->isConfigured()) {
            return null;
        }
        try {
            $response = $this->client()->get($this->baseUrl() . "/transactions/{$transactionId}");
            if (!$response->successful()) {
                return null;
            }
            $json = $response->json();
            $status = $this->deepFind($json, ['status']);
            if (!$status) {
                return null;
            }
            return [
                'status' => (string) $status,
                'amount' => ($a = $this->deepFind($json, ['amount'])) !== null ? (int) $a : null,
            ];
        } catch (\Throwable $e) {
            Log::warning('FedaPay : relecture de transaction impossible', ['error' => $e->getMessage()]);
            return null;
        }
    }

    /**
     * Vérifie la signature d'un webhook (en-tête X-FEDAPAY-SIGNATURE,
     * schéma « t=<horodatage>,v1=<hmac> » des bibliothèques officielles).
     * Si aucun secret n'est configuré, on renvoie true : la protection
     * repose alors entièrement sur la revérification via l'API (le corps
     * du webhook ne déclenche jamais un déblocage à lui seul).
     */
    public function verifyWebhookSignature(?string $payload, ?string $signatureHeader): bool {
        $secret = config('fedapay.webhook_secret');
        if (empty($secret)) {
            return true;
        }
        if ($payload === null || empty($signatureHeader)) {
            return false;
        }
        $timestamp = null;
        $signatures = [];
        foreach (explode(',', $signatureHeader) as $part) {
            $kv = explode('=', trim($part), 2);
            if (count($kv) !== 2) {
                continue;
            }
            if ($kv[0] === 't') {
                $timestamp = $kv[1];
            } elseif ($kv[0] === 'v1') {
                $signatures[] = $kv[1];
            }
        }
        if ($timestamp === null || empty($signatures)) {
            return false;
        }
        $expected = hash_hmac('sha256', $timestamp . '.' . $payload, $secret);
        foreach ($signatures as $signature) {
            if (hash_equals($expected, $signature)) {
                return true;
            }
        }
        return false;
    }
}
