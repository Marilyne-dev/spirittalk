<?php

namespace App\Http\Controllers;

use App\Mail\PasswordResetMail;
use App\Mail\WelcomeMail;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller {
    public function register(Request $request) {
        $fields = $request->validate([
            'name' => 'required|string',
            'username' => 'required|string|unique:users',
            'email' => 'required|string|unique:users|email',
            'password' => 'required|string',
            'religion' => 'required|string|in:Chrétienne,Musulmane,Mixte'
        ]);

        // Avatar par défaut : les initiales du nom, dans une couleur
        // stable propre à chaque compte. Avant cela, TOUS les comptes
        // recevaient l'une de deux mêmes photos Unsplash selon leur
        // religion — le rapport v4 signalait des « avatars identiques
        // pour tous les utilisateurs ».
        $palette = ['1D3557', '759486', 'B08968', '5B7553', '7A6C5D', '476072'];
        $bg = $palette[crc32(strtolower($fields['username'])) % count($palette)];
        $defaultAvatar = 'https://ui-avatars.com/api/?name=' . urlencode($fields['name'])
            . '&background=' . $bg . '&color=fff&size=200';

        $user = User::create([
            'name' => $fields['name'],
            'username' => $fields['username'],
            'email' => $fields['email'],
            'password' => bcrypt($fields['password']),
            'religion' => $fields['religion'],
            'avatar' => $defaultAvatar
        ]);

        $token = $user->createToken('spirittalktoken')->plainTextToken;

        // E-mail de bienvenue : un échec d'envoi (SMTP non configuré, etc.)
        // ne doit jamais bloquer la création du compte.
        try {
            Mail::to($user->email)->send(new WelcomeMail($user));
        } catch (\Throwable $e) {
            \Log::warning('SpiritTalk: e-mail de bienvenue non envoyé: ' . $e->getMessage());
        }

        return response(['user' => $user, 'token' => $token], 201);
    }

    public function login(Request $request) {
        $fields = $request->validate([
            'email' => 'required|string|email',
            'password' => 'required|string'
        ]);

        $user = User::where('email', $fields['email'])->first();

        if (!$user || !Hash::check($fields['password'], $user->password)) {
            return response(['message' => 'Identifiants incorrects'], 401);
        }

        $token = $user->createToken('spirittalktoken')->plainTextToken;

        return response(['user' => $user, 'token' => $token], 200);
    }

    public function updateProfile(Request $request) {
        $user = $request->user();
        $fields = $request->validate([
            'name' => 'sometimes|string|max:255',
            'email' => 'sometimes|string|email',
            'religion' => 'sometimes|string|in:Chrétienne,Musulmane,Mixte',
            // Photo de profil en base64 (data URL), compressée côté client :
            // on autorise une large marge tout en bornant la taille du corps.
            'avatar' => 'sometimes|nullable|string|max:6000000',
            'profession' => 'sometimes|nullable|string|max:255'
        ]);

        $user->update($fields);
        return response(['user' => $user, 'message' => 'Profil mis à jour !'], 200);
    }


    public function users(Request $request) {
        $currentUser = $request->user();
        $search = trim((string) $request->query('search', ''));

        $users = User::query()
            ->whereKeyNot($currentUser->id)
            ->when($search !== '', function ($query) use ($search) {
                $query->where(function ($subQuery) use ($search) {
                    $subQuery
                        ->where('name', 'like', '%' . $search . '%')
                        ->orWhere('username', 'like', '%' . $search . '%')
                        ->orWhere('email', 'like', '%' . $search . '%');
                });
            })
            ->orderByRaw('CASE WHEN name LIKE ? THEN 0 WHEN username LIKE ? THEN 1 ELSE 2 END', ['%' . $search . '%', '%' . $search . '%'])
            ->orderBy('name')
            ->limit(30)
            ->get(['id', 'name', 'username', 'email', 'religion', 'avatar', 'level', 'xp_points', 'profession', 'created_at']);

        return response()->json(['users' => $users], 200);
    }

    public function logout(Request $request) {
        $request->user()->currentAccessToken()->delete();
        return response()->json(['message' => 'Déconnexion réussie']);
    }

    /**
     * Changement de mot de passe par l'utilisateur connecté.
     * Exige le mot de passe actuel et persiste réellement le nouveau.
     */
    public function changePassword(Request $request) {
        $fields = $request->validate([
            'current_password' => 'required|string',
            'password' => 'required|string|min:8',
        ]);

        $user = $request->user();

        if (!Hash::check($fields['current_password'], $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => ['Le mot de passe actuel est incorrect.'],
            ]);
        }

        $user->forceFill(['password' => bcrypt($fields['password'])])->save();

        return response()->json(['message' => 'Mot de passe mis à jour avec succès.']);
    }

    /**
     * Demande de réinitialisation (« Mot de passe oublié »).
     * Réponse générique dans tous les cas (ne révèle pas si l'e-mail existe).
     * Le jeton (haché en base) est envoyé par e-mail avec un lien vers le site.
     */
    public function forgotPassword(Request $request) {
        $fields = $request->validate([
            'email' => 'required|string|email',
        ]);

        $user = User::where('email', $fields['email'])->first();

        if ($user) {
            $plainToken = Str::random(64);

            DB::table('password_reset_tokens')->updateOrInsert(
                ['email' => $user->email],
                ['token' => Hash::make($plainToken), 'created_at' => now()]
            );

            $frontendUrl = rtrim((string) env('FRONTEND_URL', 'https://spirittalk.vercel.app'), '/');
            $resetUrl = $frontendUrl . '/?reset_token=' . urlencode($plainToken) . '&email=' . urlencode($user->email);

            try {
                Mail::to($user->email)->send(new PasswordResetMail($user, $resetUrl));
            } catch (\Throwable $e) {
                \Log::warning('SpiritTalk: e-mail de réinitialisation non envoyé: ' . $e->getMessage());
            }
        }

        return response()->json([
            'message' => 'Si un compte existe pour cette adresse e-mail, un lien de réinitialisation vient de lui être envoyé.',
        ]);
    }

    /**
     * Réinitialisation effective du mot de passe avec le jeton reçu par e-mail.
     * Jeton valable 60 minutes, usage unique ; toutes les sessions sont fermées.
     */
    public function resetPassword(Request $request) {
        $fields = $request->validate([
            'email' => 'required|string|email',
            'token' => 'required|string',
            'password' => 'required|string|min:8',
        ]);

        $record = DB::table('password_reset_tokens')->where('email', $fields['email'])->first();

        $expired = !$record || !$record->created_at
            || now()->diffInMinutes(\Illuminate\Support\Carbon::parse($record->created_at)) > 60;

        if ($expired || !Hash::check($fields['token'], $record->token)) {
            throw ValidationException::withMessages([
                'token' => ['Ce lien de réinitialisation est invalide ou a expiré. Demandez-en un nouveau.'],
            ]);
        }

        $user = User::where('email', $fields['email'])->firstOrFail();
        $user->forceFill(['password' => bcrypt($fields['password'])])->save();

        DB::table('password_reset_tokens')->where('email', $fields['email'])->delete();
        $user->tokens()->delete();

        return response()->json(['message' => 'Mot de passe réinitialisé. Vous pouvez vous reconnecter.']);
    }

    public function profile(Request $request) {
        return response()->json($request->user());
    }
}
