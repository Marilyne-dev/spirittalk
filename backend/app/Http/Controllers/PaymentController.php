<?php

namespace App\Http\Controllers;

use App\Models\Payment;
use App\Services\FedaPayService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

/**
 * Contributions de soutien FedaPay (montant libre, minimum 50 FCFA).
 *
 * Modèle (décision de Marilyne, 2026-12-04) : l'application s'utilise
 * gratuitement au début ; après un temps d'utilisation, une contribution
 * est demandée pour continuer — une seule fois par compte.
 *
 * Sécurité :
 *  - le montant est choisi par l'utilisateur mais VALIDÉ ici, côté
 *    serveur : entier entre le minimum et le plafond de la configuration,
 *    jamais nul ni négatif ;
 *  - une contribution n'est comptée qu'après revérification du statut
 *    RÉEL de la transaction auprès de l'API FedaPay (webhook +
 *    relecture), jamais sur la foi de l'URL de retour ni du corps du
 *    webhook seul ;
 *  - la contribution est rattachée au compte (user_id) et persistée en
 *    base : l'utilisateur la retrouve après reconnexion, et on ne la
 *    lui redemande plus jamais ;
 *  - l'état renvoyé expose 'enabled' (paiement réellement actif côté
 *    serveur) : l'interface ne doit bloquer l'utilisation QUE si
 *    enabled vaut true, sinon les utilisateurs seraient bloqués sans
 *    aucun moyen de payer.
 */
class PaymentController extends Controller {
    public function __construct(private FedaPayService $fedapay) {}

    /** État de soutien de l'utilisateur connecté (+ ses paiements). */
    public function status(Request $request) {
        $user = $request->user();

        // Auto-réparation : on resynchronise les paiements encore en attente
        // (au cas où un webhook aurait été manqué).
        $pending = Payment::where('user_id', $user->id)->where('status', 'pending')
            ->whereNotNull('fedapay_transaction_id')->get();
        foreach ($pending as $payment) {
            $this->syncFromFedapay($payment);
        }

        $supportKeys = array_merge(
            [config('fedapay.support.item_key', 'soutien')],
            config('fedapay.legacy_item_keys', []),
        );
        $supporter = Payment::where('user_id', $user->id)
            ->whereIn('item_key', $supportKeys)->where('status', 'approved')->exists();

        return response()->json([
            'premium' => $supporter, // alias historique
            'supporter' => $supporter,
            'enabled' => $this->fedapay->isConfigured(),
            'payments' => Payment::where('user_id', $user->id)->orderBy('created_at', 'desc')->limit(20)->get(),
        ]);
    }

    /** Démarre une contribution : crée la transaction FedaPay et renvoie le lien hébergé. */
    public function checkout(Request $request) {
        $user = $request->user();
        $support = config('fedapay.support');
        $itemKey = $support['item_key'];

        // Montant libre, mais borné côté serveur : entier entre le
        // minimum et le plafond configurés. Tout le reste est refusé.
        $amount = filter_var($request->input('amount'), FILTER_VALIDATE_INT);
        if ($amount === false || $amount < (int) $support['min_amount'] || $amount > (int) $support['max_amount']) {
            return response()->json([
                'message' => 'Le montant de la contribution doit être un nombre entier entre '
                    . number_format((int) $support['min_amount'], 0, ',', ' ')
                    . ' et '
                    . number_format((int) $support['max_amount'], 0, ',', ' ')
                    . ' FCFA.',
            ], 422);
        }

        if (!$this->fedapay->isConfigured()) {
            return response()->json([
                'message' => "Le paiement en ligne n'est pas encore activé. Réessayez plus tard.",
            ], 503);
        }

        // Chaque contribution est un nouveau paiement : on peut
        // contribuer plusieurs fois si on le souhaite, mais une seule
        // contribution confirmée suffit à ne plus jamais être bloqué.
        $payment = Payment::create([
            'user_id' => $user->id,
            'item_key' => $itemKey,
            'amount' => $amount,
            'currency' => $support['currency'],
            'status' => 'pending',
        ]);

        try {
            $link = $this->fedapay->createPaymentLink($payment, $user);
        } catch (\Throwable $e) {
            Log::warning('FedaPay : checkout impossible', ['error' => $e->getMessage()]);
            return response()->json([
                'message' => "Le paiement n'a pas pu démarrer. Aucun montant n'a été débité. Réessayez dans un instant.",
            ], 502);
        }

        $payment->update(['fedapay_transaction_id' => $link['id']]);

        return response()->json([
            'payment_url' => $link['url'],
            'payment_id' => $payment->id,
        ]);
    }

    /**
     * Webhook FedaPay (public, appelé par les serveurs FedaPay).
     * URL à déclarer dans le tableau de bord FedaPay → Webhooks :
     *   https://spirittalk-api.onrender.com/api/payments/fedapay/webhook
     */
    public function webhook(Request $request) {
        $payload = $request->getContent();
        $signature = $request->header('X-FEDAPAY-SIGNATURE');

        if (!$this->fedapay->verifyWebhookSignature($payload, $signature)) {
            return response()->json(['message' => 'Signature invalide'], 400);
        }

        $event = json_decode($payload, true);
        if (!is_array($event)) {
            return response()->json(['message' => 'Payload illisible'], 400);
        }

        $entity = $event['entity'] ?? $event['data'] ?? [];
        $transactionId = is_array($entity) ? ($entity['id'] ?? null) : null;
        if (!$transactionId) {
            // Événement sans transaction (ou test de FedaPay) : on accuse réception.
            return response()->json(['received' => true]);
        }

        $payment = Payment::where('fedapay_transaction_id', (string) $transactionId)->first();
        if (!$payment) {
            return response()->json(['received' => true]);
        }

        // La décision se prend UNIQUEMENT sur l'état relu via l'API FedaPay.
        if (!$this->syncFromFedapay($payment)) {
            // Relecture impossible : 500 pour que FedaPay réessaie plus tard.
            return response()->json(['message' => 'Vérification temporairement impossible'], 500);
        }

        return response()->json(['received' => true]);
    }

    /**
     * Resynchronise un paiement depuis l'état réel chez FedaPay.
     * Retourne false si la relecture a échoué.
     */
    private function syncFromFedapay(Payment $payment): bool {
        if (!$payment->fedapay_transaction_id) {
            return false;
        }
        $tx = $this->fedapay->retrieveTransaction($payment->fedapay_transaction_id);
        if ($tx === null) {
            return false;
        }

        if ($tx['status'] === 'approved') {
            // Garde-fou : le montant payé doit être exactement celui attendu.
            if ($tx['amount'] !== null && $tx['amount'] !== (int) $payment->amount) {
                Log::warning('FedaPay : montant incohérent, déblocage refusé', [
                    'payment_id' => $payment->id,
                    'attendu' => $payment->amount,
                    'recu' => $tx['amount'],
                ]);
                return true; // relu, mais refusé : pas de nouvel essai utile
            }
            if ($payment->status !== 'approved') {
                $payment->update(['status' => 'approved', 'paid_at' => now()]);
            }
        } elseif (in_array($tx['status'], ['declined', 'canceled', 'refunded'], true)) {
            if ($payment->status === 'pending') {
                $payment->update(['status' => $tx['status']]);
            }
        }

        return true;
    }
}
