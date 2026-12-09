// Synthèse vocale (lecture à voix haute) via l'API Web Speech du navigateur.
// Gratuit, aucune dépendance externe. Français par défaut.
//
// Correctif (rapport de test v4 : « TTS silencieux ») : les réponses du
// guide IA sont longues, et les navigateurs (Chrome surtout) coupent ou
// perdent les énoncés longs envoyés d'un seul bloc — la lecture semblait
// ne jamais démarrer ou s'arrêtait sans bruit. Le texte est maintenant
// découpé en phrases courtes lues à la suite, avec le contournement du
// bug connu de mise en pause automatique (resume périodique).

type EndCallback = () => void;

let queue: string[] = [];
let currentOnEnd: EndCallback | null = null;
let speaking = false;
let resumeTimer: ReturnType<typeof setInterval> | null = null;
let generation = 0;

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

// Découpe un texte en morceaux d'au plus ~180 caractères, en suivant les
// phrases : les moteurs de synthèse vocale gèrent mal les énoncés longs.
function splitIntoChunks(text: string): string[] {
  const cleaned = text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#+\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .trim();
  const sentences = cleaned.match(/[^.!?…\n]+[.!?…]*\s*/g) || [cleaned];
  const chunks: string[] = [];
  let current = '';
  for (const sentence of sentences) {
    const s = sentence.trim();
    if (!s) continue;
    if (s.length > 180) {
      if (current) { chunks.push(current); current = ''; }
      for (let i = 0; i < s.length; i += 180) chunks.push(s.slice(i, i + 180));
      continue;
    }
    if ((current + ' ' + s).trim().length > 180) {
      chunks.push(current.trim());
      current = s;
    } else {
      current = (current + ' ' + s).trim();
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks.filter(c => c.length > 0);
}

function clearResumeTimer() {
  if (resumeTimer) {
    clearInterval(resumeTimer);
    resumeTimer = null;
  }
}

function finishAll() {
  speaking = false;
  queue = [];
  clearResumeTimer();
  const cb = currentOnEnd;
  currentOnEnd = null;
  if (cb) cb();
}

function speakNext(gen: number, lang: string) {
  if (gen !== generation) return; // une nouvelle lecture a pris la main
  const next = queue.shift();
  if (next === undefined) {
    finishAll();
    return;
  }

  const utterance = new SpeechSynthesisUtterance(next);
  utterance.lang = lang;
  const voice = pickFrenchVoice();
  if (voice) utterance.voice = voice;
  utterance.rate = 0.98;
  utterance.onend = () => speakNext(gen, lang);
  utterance.onerror = () => speakNext(gen, lang);

  try {
    window.speechSynthesis.speak(utterance);
  } catch {
    speakNext(gen, lang);
  }
}

export const speechService = {
  isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  },

  isSpeaking(): boolean {
    return speaking;
  },

  /**
   * Lit le texte à voix haute (français par défaut), phrase par phrase.
   * Arrête toute lecture en cours avant de commencer.
   * Retourne false si la synthèse vocale n'est pas disponible.
   */
  speak(text: string, onEnd?: EndCallback, lang: string = 'fr-FR'): boolean {
    if (!this.isSupported() || !text.trim()) return false;

    this.stop();

    const chunks = splitIntoChunks(text);
    if (chunks.length === 0) return false;

    generation++;
    const gen = generation;
    queue = chunks;
    currentOnEnd = onEnd || null;
    speaking = true;

    // Contournement du bug Chrome : la synthèse se met en pause toute
    // seule au bout de quelques secondes sur les longues lectures.
    clearResumeTimer();
    resumeTimer = setInterval(() => {
      try {
        if (speaking && window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
      } catch {}
    }, 5000);

    speakNext(gen, lang);
    return true;
  },

  stop(): void {
    if (!this.isSupported()) return;
    generation++;
    queue = [];
    speaking = false;
    currentOnEnd = null;
    clearResumeTimer();
    try {
      window.speechSynthesis.cancel();
    } catch {}
  },
};
