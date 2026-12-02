<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class SocialAuthController extends Controller
{
    private function frontendUrl(): string
    {
        return rtrim((string) env('FRONTEND_URL', 'https://spirittalk.vercel.app'), '/');
    }

    private function fail(string $reason)
    {
        return redirect($this->frontendUrl() . '/?social_error=' . urlencode($reason));
    }

    public function redirect(string $provider)
    {
        if ($provider === 'google') {
            $clientId = config('services.google.client_id');
            if (!$clientId) {
                return $this->fail('google_non_configure');
            }
            $params = http_build_query([
                'client_id' => $clientId,
                'redirect_uri' => config('services.google.redirect'),
                'response_type' => 'code',
                'scope' => 'openid email profile',
                'access_type' => 'online',
                'prompt' => 'select_account',
            ]);
            return redirect('https://accounts.google.com/o/oauth2/v2/auth?' . $params);
        }
        if ($provider === 'facebook') {
            $clientId = config('services.facebook.client_id');
            if (!$clientId) {
                return $this->fail('facebook_non_configure');
            }
            $params = http_build_query([
                'client_id' => $clientId,
                'redirect_uri' => config('services.facebook.redirect'),
                'response_type' => 'code',
                'scope' => 'email,public_profile',
            ]);
            return redirect('https://www.facebook.com/v19.0/dialog/oauth?' . $params);
        }
        return $this->fail('fournisseur_inconnu');
    }

    public function callback(Request $request, string $provider)
    {
        $code = $request->query('code');
        if (!$code) {
            return $this->fail('code_manquant');
        }
        try {
            if ($provider === 'google') {
                $profile = $this->googleProfile((string) $code);
            } elseif ($provider === 'facebook') {
                $profile = $this->facebookProfile((string) $code);
            } else {
                return $this->fail('fournisseur_inconnu');
            }
        } catch (\Throwable $e) {
            error_log('[SpiritTalk social] ' . $provider . ' : ' . $e->getMessage());
            return $this->fail('echange_impossible');
        }
        if (!$profile || empty($profile['email'])) {
            return $this->fail('email_manquant');
        }
        $user = $this->provision($profile['name'] ?? '', $profile['email']);
        $token = $user->createToken('spirittalktoken')->plainTextToken;
        return redirect($this->frontendUrl() . '/?social_token=' . urlencode($token));
    }

    private function httpJson(string $url, ?array $form = null): ?array
    {
        $http = ['method' => $form ? 'POST' : 'GET', 'ignore_errors' => true, 'timeout' => 25,
            'header' => "Accept: application/json\r\n"];
        if ($form !== null) {
            $http['header'] .= "Content-Type: application/x-www-form-urlencoded\r\n";
            $http['content'] = http_build_query($form);
        }
        $raw = @file_get_contents($url, false, stream_context_create(['http' => $http]));
        if ($raw === false) {
            return null;
        }
        $data = json_decode($raw, true);
        return is_array($data) ? $data : null;
    }

    private function googleProfile(string $code): ?array
    {
        $token = $this->httpJson('https://oauth2.googleapis.com/token', [
            'code' => $code,
            'client_id' => config('services.google.client_id'),
            'client_secret' => config('services.google.client_secret'),
            'redirect_uri' => config('services.google.redirect'),
            'grant_type' => 'authorization_code',
        ]);
        if (empty($token['access_token'])) {
            return null;
        }
        $ctx = stream_context_create(['http' => ['method' => 'GET', 'ignore_errors' => true, 'timeout' => 25,
            'header' => 'Authorization: Bearer ' . $token['access_token'] . "\r\nAccept: application/json\r\n"]]);
        $raw = @file_get_contents('https://openidconnect.googleapis.com/v1/userinfo', false, $ctx);
        $info = $raw ? json_decode($raw, true) : null;
        if (empty($info['email'])) {
            return null;
        }
        return ['name' => $info['name'] ?? '', 'email' => $info['email']];
    }

    private function facebookProfile(string $code): ?array
    {
        $exchange = $this->httpJson('https://graph.facebook.com/v19.0/oauth/access_token?' . http_build_query([
            'client_id' => config('services.facebook.client_id'),
            'client_secret' => config('services.facebook.client_secret'),
            'redirect_uri' => config('services.facebook.redirect'),
            'code' => $code,
        ]));
        if (empty($exchange['access_token'])) {
            return null;
        }
        $me = $this->httpJson('https://graph.facebook.com/v19.0/me?' . http_build_query([
            'fields' => 'id,name,email',
            'access_token' => $exchange['access_token'],
        ]));
        if (!$me || empty($me['id'])) {
            return null;
        }
        return [
            'name' => $me['name'] ?? 'Utilisateur Facebook',
            'email' => $me['email'] ?? ('fb_' . $me['id'] . '@facebook.spirittalk.local'),
        ];
    }

    private function provision(string $name, string $email): User
    {
        $user = User::where('email', $email)->first();
        if ($user) {
            return $user;
        }
        $base = Str::slug(Str::before($email, '@'));
        if ($base === '') {
            $base = 'user';
        }
        $username = $base;
        $n = 1;
        while (User::where('username', $username)->exists()) {
            $n++;
            $username = $base . $n;
        }
        return User::create([
            'name' => $name !== '' ? $name : $username,
            'username' => $username,
            'email' => $email,
            'password' => bcrypt(Str::random(40)),
        ]);
    }
}
