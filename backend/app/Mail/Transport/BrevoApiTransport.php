<?php

namespace App\Mail\Transport;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Symfony\Component\Mailer\Exception\TransportException;
use Symfony\Component\Mailer\SentMessage;
use Symfony\Component\Mailer\Transport\AbstractTransport;
use Symfony\Component\Mime\Email;
use Symfony\Component\Mime\Part\DataPart;

/**
 * Transport d'e-mail via l'API HTTP de Brevo (port 443).
 *
 * Contexte : l'offre gratuite de Render bloque les connexions TCP sortantes
 * vers les ports SMTP (587/465) — les envois SMTP vers smtp-relay.brevo.com
 * échouaient en « Connection timed out » alors que la configuration était
 * correcte. L'API HTTPS de Brevo (https://api.brevo.com/v3/smtp/email)
 * passe par le port 443, joignable comme les autres API utilisées par
 * l'application.
 *
 * La clé API est lue depuis la configuration du mailer (variable
 * d'environnement BREVO_API_KEY). Elle n'est jamais journalisée.
 */
class BrevoApiTransport extends AbstractTransport
{
    private const API_URL = 'https://api.brevo.com/v3/smtp/email';

    public function __construct(
        private readonly ?string $apiKey,
        private readonly ?string $fallbackFromAddress = null,
        private readonly ?string $fallbackFromName = null,
    ) {
        parent::__construct();
    }

    protected function doSend(SentMessage $message): void
    {
        if (empty($this->apiKey)) {
            throw new TransportException(
                'Brevo API : la clé BREVO_API_KEY est absente, envoi impossible.'
            );
        }

        $email = $message->getOriginalMessage();

        if (! $email instanceof Email) {
            throw new TransportException('Brevo API : le message à envoyer n\'est pas un e-mail.');
        }

        $payload = $this->buildPayload($email);

        // Jusqu'à 3 tentatives pour les échecs transitoires (réseau,
        // erreur 5xx ou 429 de Brevo) : un e-mail de bienvenue ou de
        // réinitialisation perdu à cause d'un hoquet réseau était la
        // cause probable des « mot de passe oublié » intermittents du
        // rapport de test v4. Les refus définitifs (4xx : expéditeur
        // non validé, clé invalide…) ne sont pas retentés.
        $maxAttempts = 3;
        $response = null;
        $lastNetworkError = null;

        for ($attempt = 1; $attempt <= $maxAttempts; $attempt++) {
            try {
                $response = Http::withHeaders([
                    'api-key' => $this->apiKey,
                    'accept' => 'application/json',
                    'content-type' => 'application/json',
                ])->timeout(30)->post(self::API_URL, $payload);
                $lastNetworkError = null;
            } catch (\Throwable $e) {
                $lastNetworkError = $e;
                $response = null;
            }

            $retryable = $lastNetworkError !== null
                || ($response !== null && ($response->serverError() || $response->status() === 429));

            if (!$retryable || $attempt === $maxAttempts) {
                break;
            }

            Log::warning('Brevo API : tentative d\'envoi échouée, nouvel essai.', [
                'subject' => $email->getSubject(),
                'attempt' => $attempt,
                'status' => $response?->status(),
                'error' => $lastNetworkError?->getMessage(),
            ]);

            // Petite pause croissante entre les tentatives (1 s, puis 3 s).
            usleep($attempt === 1 ? 1_000_000 : 3_000_000);
        }

        if ($lastNetworkError !== null) {
            Log::error('Brevo API : échec réseau lors de l\'envoi d\'un e-mail.', [
                'subject' => $email->getSubject(),
                'error' => $lastNetworkError->getMessage(),
            ]);

            throw new TransportException('Brevo API : échec réseau — '.$lastNetworkError->getMessage(), 0, $lastNetworkError);
        }

        if ($response->failed()) {
            // Le corps de la réponse Brevo décrit la cause (expéditeur non
            // validé, clé invalide, quota...) : on le journalise pour que les
            // logs Render montrent la vraie erreur. La clé n'y figure jamais.
            Log::error('Brevo API : envoi refusé.', [
                'status' => $response->status(),
                'subject' => $email->getSubject(),
                'response' => mb_substr((string) $response->body(), 0, 1000),
            ]);

            throw new TransportException(
                'Brevo API : envoi refusé (HTTP '.$response->status().') — '.mb_substr((string) $response->body(), 0, 300)
            );
        }

        $messageId = $response->json('messageId');
        if (is_string($messageId) && $messageId !== ''
            && method_exists($message, 'setMessageId')) {
            $message->setMessageId(trim($messageId, '<>'));
        }
    }

    /**
     * Convertit un e-mail Symfony en charge utile de l'API transactionnelle Brevo.
     */
    private function buildPayload(Email $email): array
    {
        $from = $email->getFrom()[0] ?? null;

        $sender = [
            'email' => $from?->getAddress() ?: $this->fallbackFromAddress,
            'name' => $from?->getName() ?: $this->fallbackFromName,
        ];
        $sender = array_filter($sender, fn ($v) => $v !== null && $v !== '');

        $payload = [
            'sender' => $sender,
            'to' => $this->addressList($email->getTo()),
            'subject' => (string) $email->getSubject(),
        ];

        $cc = $this->addressList($email->getCc());
        if ($cc !== []) {
            $payload['cc'] = $cc;
        }

        $bcc = $this->addressList($email->getBcc());
        if ($bcc !== []) {
            $payload['bcc'] = $bcc;
        }

        $replyTo = $email->getReplyTo()[0] ?? null;
        if ($replyTo) {
            $payload['replyTo'] = array_filter([
                'email' => $replyTo->getAddress(),
                'name' => $replyTo->getName(),
            ], fn ($v) => $v !== null && $v !== '');
        }

        $html = $this->bodyToString($email->getHtmlBody());
        if ($html !== null && $html !== '') {
            $payload['htmlContent'] = $html;
        }

        $text = $this->bodyToString($email->getTextBody());
        if ($text !== null && $text !== '') {
            $payload['textContent'] = $text;
        }

        $attachments = [];
        foreach ($email->getAttachments() as $attachment) {
            if (! $attachment instanceof DataPart) {
                continue;
            }

            $content = $this->bodyToString($attachment->getBody());
            if ($content === null) {
                continue;
            }

            $attachments[] = array_filter([
                'name' => $attachment->getFilename(),
                'content' => base64_encode($content),
            ], fn ($v) => $v !== null && $v !== '');
        }

        if ($attachments !== []) {
            $payload['attachment'] = $attachments;
        }

        return $payload;
    }

    /**
     * @param  \Symfony\Component\Mime\Address[]  $addresses
     * @return array<int, array<string, string>>
     */
    private function addressList(array $addresses): array
    {
        $list = [];

        foreach ($addresses as $address) {
            $entry = ['email' => $address->getAddress()];
            if ($address->getName() !== '') {
                $entry['name'] = $address->getName();
            }
            $list[] = $entry;
        }

        return $list;
    }

    private function bodyToString(mixed $body): ?string
    {
        if ($body === null) {
            return null;
        }

        if (is_string($body)) {
            return $body;
        }

        if (is_resource($body)) {
            $contents = stream_get_contents($body);

            return $contents === false ? null : $contents;
        }

        return (string) $body;
    }

    public function __toString(): string
    {
        return 'brevo-api';
    }
}
