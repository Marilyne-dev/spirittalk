// Partage robuste, partagé par tous les boutons « Partager » de l'app.
//
// Avant : les boutons se contentaient de `navigator.clipboard.writeText(...)`
// suivi d'un alert. Sur les navigateurs où l'API presse-papiers est absente
// ou bloquée (WebView, contexte non sécurisé), l'appel levait une erreur
// AVANT l'alert : le bouton semblait totalement inerte (rapport v4).
//
// Maintenant : 1) feuille de partage native si disponible (mobile),
// 2) presse-papiers moderne, 3) copie de secours via zone de texte
// temporaire. L'utilisateur reçoit toujours un retour visible.
export async function shareText(text: string, copiedMessage: string): Promise<void> {
  const nav = navigator as Navigator & {
    share?: (data: { text?: string; title?: string }) => Promise<void>;
  };

  if (typeof nav.share === 'function') {
    try {
      await nav.share({ text });
      return; // feuille native affichée : rien de plus à signaler
    } catch {
      // Annulation par l'utilisateur ou échec : on tente la copie.
    }
  }

  let copied = false;
  try {
    await navigator.clipboard.writeText(text);
    copied = true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      copied = document.execCommand('copy');
      document.body.removeChild(ta);
    } catch {
      copied = false;
    }
  }

  alert(copied ? copiedMessage : 'Copie impossible sur ce navigateur. Sélectionnez le texte et copiez-le manuellement.');
}
