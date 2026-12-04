<?php

namespace App\Http\Controllers;

use App\Mail\ContactAcknowledgmentMail;
use App\Mail\ContactNotificationMail;
use App\Models\ContactMessage;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;

class ContactController extends Controller {
    /**
     * Formulaire de contact public de la page d'accueil.
     * Enregistre le message et tente d'envoyer un accusé de réception
     * à l'expéditeur (et une notification si CONTACT_NOTIFICATION_EMAIL
     * est configuré). Un échec d'e-mail ne fait pas échouer la demande.
     */
    public function store(Request $request) {
        $fields = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|string|email|max:255',
            'subject' => 'nullable|string|max:255',
            'message' => 'required|string',
        ]);

        $contactMessage = ContactMessage::create($fields);

        try {
            Mail::to($contactMessage->email)->send(new ContactAcknowledgmentMail($contactMessage));
        } catch (\Throwable $e) {
            \Log::warning('SpiritTalk: accusé de contact non envoyé: ' . $e->getMessage());
        }

        $notifyTo = env('CONTACT_NOTIFICATION_EMAIL');
        if ($notifyTo) {
            try {
                Mail::to($notifyTo)->send(new ContactNotificationMail($contactMessage));
            } catch (\Throwable $e) {
                \Log::warning('SpiritTalk: notification de contact non envoyée: ' . $e->getMessage());
            }
        }

        return response()->json([
            'message' => 'Message bien reçu. Nous vous répondrons sous 24 heures.',
            'id' => $contactMessage->id,
        ], 201);
    }
}
