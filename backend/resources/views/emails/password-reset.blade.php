<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8"></head>
<body style="font-family: Georgia, serif; background:#FDFBF7; color:#1E293B; padding:24px;">
  <div style="max-width:560px; margin:0 auto; background:#ffffff; border:1px solid #EDE6DA; border-radius:16px; padding:32px;">
    <h1 style="font-size:22px; color:#0d2b21;">Réinitialisation de votre mot de passe</h1>
    <p>Bonjour {{ $user->name }},</p>
    <p>Nous avons reçu une demande de réinitialisation du mot de passe de votre compte SpiritTalk. Cliquez sur le bouton ci-dessous pour en choisir un nouveau. Ce lien est valable 60 minutes.</p>
    <p style="margin:24px 0;">
      <a href="{{ $resetUrl }}" style="background:#2E7D6B; color:#ffffff; padding:12px 20px; border-radius:10px; text-decoration:none;">Choisir un nouveau mot de passe</a>
    </p>
    <p style="font-size:13px;">Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur :<br>{{ $resetUrl }}</p>
    <p style="font-size:13px;">Si vous n'êtes pas à l'origine de cette demande, ignorez simplement cet e-mail : votre mot de passe ne changera pas.</p>
    <p style="font-size:12px; color:#94A3B8; margin-top:32px;">SpiritTalk — Bible &amp; Coran, guide spirituel et communauté.</p>
  </div>
</body>
</html>
