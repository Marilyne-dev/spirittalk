<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8"></head>
<body style="font-family: Georgia, serif; background:#FDFBF7; color:#1E293B; padding:24px;">
  <div style="max-width:560px; margin:0 auto; background:#ffffff; border:1px solid #EDE6DA; border-radius:16px; padding:32px;">
    <h1 style="font-size:22px; color:#0d2b21;">Nouveau message de contact</h1>
    <p><strong>Nom :</strong> {{ $contactMessage->name }}<br>
    <strong>E-mail :</strong> {{ $contactMessage->email }}<br>
    <strong>Objet :</strong> {{ $contactMessage->subject ?: 'Information' }}</p>
    <p><strong>Message :</strong></p>
    <p style="white-space:pre-line;">{{ $contactMessage->message }}</p>
  </div>
</body>
</html>
