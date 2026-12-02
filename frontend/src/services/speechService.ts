// Synthèse vocale (lecture à voix haute) via l'API Web Speech du navigateur.
// Gratuit, aucune dépendance externe. Français par défaut.

type EndCallback = () => void;

let currentUtterance: SpeechSynthesisUtterance | null = null;
let currentOnEnd: EndCallback | null = null;

const pickFrenchVoice = (): SpeechSynthesisVoice | null => {
  try {
    const voices = window.speechSynthesis.getVoices();
    return (
      voices.find(v => v.lang?.toLowerCase().startsWith('fr')) ||
      null
    );
  } catch {
    return null;
  }
};

// Certains navigateurs chargent les voix de façon asynchrone.
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  try {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.onvoiceschanged = () => {
      try { window.speechSynthesis.getVoices(); } catch {}
    };
  } catch {}
}

export const speechService = {
  isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  },

  isSpeaking(): boolean {
    return currentUtterance !== null;
  },

  /**
   * Lit le texte à voix haute (français par défaut).
   * Arrête toute lecture en cours avant de commencer.
   * Retourne false si la synthèse vocale n'est pas disponible.
   */
  speak(text: string, onEnd?: EndCallback, lang: string = 'fr-FR'): boolean {
    if (!this.isSupported() || !text.trim()) return false;

    this.stop();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    const voice = pickFrenchVoice();
    if (voice) utterance.voice = voice;
    utterance.rate = 0.98;

    currentUtterance = utterance;
    currentOnEnd = onEnd || null;

    const finish = () => {
      if (currentUtterance === utterance) {
        currentUtterance = null;
        const cb = currentOnEnd;
        currentOnEnd = null;
        if (cb) cb();
      }
    };
    utterance.onend = finish;
    utterance.onerror = finish;

    window.speechSynthesis.speak(utterance);
    return true;
  },

  stop(): void {
    if (!this.isSupported()) return;
    currentUtterance = null;
    currentOnEnd = null;
    try {
      window.speechSynthesis.cancel();
    } catch {}
  },
};
