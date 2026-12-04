<?php

namespace App\Providers;

use App\Mail\Transport\BrevoApiTransport;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Transport d'e-mail via l'API HTTP de Brevo (port 443).
        // L'offre gratuite de Render bloque le SMTP sortant (ports 587/465) :
        // ce transport envoie les e-mails par l'API HTTPS de Brevo dès que la
        // variable BREVO_API_KEY est présente (voir config/mail.php, où le
        // mailer « brevo-api » devient alors le mailer par défaut, avec repli
        // sur la configuration MAIL_MAILER existante si la clé est absente).
        Mail::extend('brevo-api', function (array $config) {
            return new BrevoApiTransport(
                apiKey: $config['api_key'] ?? null,
                fallbackFromAddress: config('mail.from.address'),
                fallbackFromName: config('mail.from.name'),
            );
        });
    }
}
