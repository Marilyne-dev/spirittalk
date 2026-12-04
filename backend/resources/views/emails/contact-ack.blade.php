<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8"></head>
<body style="font-family: Georgia, serif; background:#FDFBF7; color:#1E293B; padding:24px;">
  <div style="max-width:560px; margin:0 auto; background:#ffffff; border:1px solid #EDE6DA; border-radius:16px; padding:32px;">
    <h1 style="font-size:22px; color:#0d2b21;">Message bien reçu</h1>
    <p>Bonjour {{ $contactMessage->name }},</p>
    <p>Nous avons bien reçu votre message (objet : {{ $contactMessage->subject ?: 'Information' }}). Nous vous répondrons sous 24 heures.</p>
    <p>Merci de votre confiance.</p>
    <p style="font-size:12px; color:#94A3B8; margin-top:32px;">SpiritTalk — Bible &amp; Coran, guide spirituel et communauté.</p>
  </div>
</body>
</html>
