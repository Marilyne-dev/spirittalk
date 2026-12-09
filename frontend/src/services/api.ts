import { Bookmark, Note, ReadingPlan, ChatMessage } from '../types';

// URL de base UNIQUE de l'API Laravel — variable VITE_API_URL (voir .env.example).
// Convention : inclure le suffixe /api, sans slash final.
// Production (Render) : https://spirittalk-api.onrender.com/api
// Développement local : http://localhost:8000/api
const API_BASE_URL = ((import.meta as any).env?.VITE_API_URL || 'http://localhost:8000/api').replace(/\/$/, '');

const getHeaders = () => {
  const token = localStorage.getItem('spirittalk_token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

export const apiService = {
  // --- AUTHENTICATION ---
  async login(email: string, password: string) {
    localStorage.removeItem('spirittalk_token');
    try {
      const response = await fetch(`${API_BASE_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (response.status === 401 || response.status === 422) {
        const err = await response.json().catch(() => ({}));
        const msg = err?.errors?.email?.[0] || err?.message || 'Identifiants invalides';
        throw new Error(msg);
      }
      if (!response.ok) throw new Error('Serveur injoignable');
      const data = await response.json();
      if (data.token) {
        localStorage.setItem('spirittalk_token', data.token);
        const currentSimulatedStr = localStorage.getItem('spirittalk_simulated_users');
        const currentSimulated = currentSimulatedStr ? JSON.parse(currentSimulatedStr) : [];
        const filtered = currentSimulated.filter((u: any) => u.email.toLowerCase() !== data.user.email.toLowerCase());
        filtered.push(data.user);
        localStorage.setItem('spirittalk_simulated_users', JSON.stringify(filtered));
        localStorage.setItem('spirittalk_user', JSON.stringify(data.user));
      }
      return data;
    } catch (error: any) {
      throw error;
    }
  },

  async register(name: string, username: string, email: string, password: string, religion: 'Chrétienne' | 'Musulmane' | 'Mixte') {
    localStorage.removeItem('spirittalk_token');
    try {
      const response = await fetch(`${API_BASE_URL}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ name, username, email, password, password_confirmation: password, religion }),
      });
      if (response.status === 422) {
        const err = await response.json().catch(() => ({}));
        const firstError = err?.errors ? Object.values(err.errors)[0] : null;
        const msg = (Array.isArray(firstError) ? firstError[0] : null) || err?.message || 'Données invalides';
        throw new Error(msg);
      }
      if (!response.ok) throw new Error('Erreur lors de l\'inscription');
      const data = await response.json();
      if (data.token) {
        localStorage.setItem('spirittalk_token', data.token);
        const currentSimulatedStr = localStorage.getItem('spirittalk_simulated_users');
        const currentSimulated = currentSimulatedStr ? JSON.parse(currentSimulatedStr) : [];
        const filtered = currentSimulated.filter((u: any) => u.email.toLowerCase() !== data.user.email.toLowerCase());
        filtered.push(data.user);
        localStorage.setItem('spirittalk_simulated_users', JSON.stringify(filtered));
        localStorage.setItem('spirittalk_user', JSON.stringify(data.user));
      }
      return data;
    } catch (error: any) {
      throw error;
    }
  },

  socialLoginUrl(provider: 'google' | 'facebook') {
    return `${API_BASE_URL}/auth/${provider}/redirect`;
  },

  // --- MOT DE PASSE : CHANGEMENT ET RÉINITIALISATION ---
  async changePassword(currentPassword: string, newPassword: string) {
    const response = await fetch(`${API_BASE_URL}/user/change-password`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ current_password: currentPassword, password: newPassword }),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      const firstError = err?.errors ? Object.values(err.errors)[0] : null;
      const msg = (Array.isArray(firstError) ? firstError[0] : null) || err?.message || 'Impossible de changer le mot de passe';
      throw new Error(msg);
    }
    return await response.json();
  },

  async forgotPassword(email: string) {
    const response = await fetch(`${API_BASE_URL}/password/forgot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ email }),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      const firstError = err?.errors ? Object.values(err.errors)[0] : null;
      const msg = (Array.isArray(firstError) ? firstError[0] : null) || err?.message || 'Impossible d\'envoyer le lien de réinitialisation';
      throw new Error(msg);
    }
    return await response.json();
  },

  async resetPassword(email: string, token: string, password: string) {
    const response = await fetch(`${API_BASE_URL}/password/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ email, token, password }),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      const firstError = err?.errors ? Object.values(err.errors)[0] : null;
      const msg = (Array.isArray(firstError) ? firstError[0] : null) || err?.message || 'Impossible de réinitialiser le mot de passe';
      throw new Error(msg);
    }
    return await response.json();
  },

  // --- FORMULAIRE DE CONTACT PUBLIC ---
  async sendContactMessage(data: { name: string; email: string; subject?: string; message: string }) {
    const response = await fetch(`${API_BASE_URL}/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error('Erreur lors de l\'envoi du message');
    return await response.json();
  },

  async updateProfile(updates: { name?: string; email?: string; religion?: 'Chrétienne' | 'Musulmane' | 'Mixte'; avatar?: string; profession?: string }) {
    // Le SERVEUR est la seule source de vérité pour le profil.
    // Ancien comportement (bug corrigé le 2026-12-05) : la fonction
    // écrivait d'abord en local, puis, si le serveur répondait une
    // erreur (ex. photo trop grande pour l'ancienne colonne avatar),
    // elle prétendait quand même que tout avait réussi. Au rechargement,
    // getProfile() réécrasait la copie locale avec les données serveur
    // et les modifications « disparaissaient ». Désormais : aucune
    // écriture locale avant la réponse, et toute erreur est propagée
    // à l'appelant pour être montrée à l'utilisateur.
    // Le mot de passe ne transite JAMAIS par /user/update : il a son
    // endpoint dédié (/user/change-password, avec mot de passe actuel).
    const { password: _pw, currentPassword: _cpw, ...safeUpdates } = updates as any;
    const response = await fetch(`${API_BASE_URL}/user/update`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(safeUpdates),
    });
    if (!response.ok) throw new Error('Erreur lors de la mise à jour du profil');
    const data = await response.json();
    localStorage.setItem('spirittalk_user', JSON.stringify(data.user || data));
    return data;
  },

  async uploadAudio(base64: string): Promise<string | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/upload-audio`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ audio: base64 }),
    });
    if (!response.ok) return null;
    const data = await response.json();
    return data.url;
  } catch {
    return null;
  }
},

  async logout() {
    try {
      await fetch(`${API_BASE_URL}/logout`, {
        method: 'POST',
        headers: getHeaders(),
      });
    } catch (error) {
      console.warn("Laravel Backend Logout failed", error);
    } finally {
      localStorage.removeItem('spirittalk_token');
      localStorage.removeItem('spirittalk_user');
    }
  },

  async getProfile() {
    try {
      const response = await fetch(`${API_BASE_URL}/user`, {
        method: 'GET',
        headers: getHeaders(),
      });
      if (!response.ok) throw new Error('Session expirée');
      return await response.json();
    } catch (error) {
      const savedUser = localStorage.getItem('spirittalk_user');
      return savedUser ? JSON.parse(savedUser) : null;
    }
  },

  // --- FAVORITE VERSES (BOOKMARKS) ---
  // Renvoie null en cas d'erreur réseau/serveur : l'appelant conserve
  // alors son état actuel. Avant ce correctif, une erreur (par exemple
  // le démarrage à froid du serveur gratuit) renvoyait une liste VIDE
  // que l'appelant prenait pour la vérité — les favoris « disparaissaient »
  // de l'écran (rapport v4 : favori de l'accueil non reflété dans la liste).
  async getBookmarks(): Promise<Bookmark[] | null> {
    try {
      const response = await fetch(`${API_BASE_URL}/favorite-verses`, {
        method: 'GET',
        headers: getHeaders(),
      });
      if (!response.ok) throw new Error('Erreur serveur');
      const data = await response.json();
      return data.map((fav: any) => ({
        id: fav.id.toString(),
        verseText: fav.text,
        reference: fav.reference,
        source: fav.source,
        savedAt: new Date(fav.created_at).toLocaleDateString('fr-FR'),
      }));
    } catch (error) {
      console.warn("Favorite verses unreachable, keeping current state", error);
      return null;
    }
  },

  async addBookmark(source: string, book: string, chapter: number, verse: number, text: string, reference: string): Promise<Bookmark> {
    try {
      const response = await fetch(`${API_BASE_URL}/favorite-verses`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ source, book, chapter, verse, text, reference }),
      });
      if (!response.ok) throw new Error('Erreur serveur');
      const fav = await response.json();
      return {
        id: fav.id.toString(),
        verseText: fav.text,
        reference: fav.reference,
        source: fav.source,
        savedAt: "Aujourd'hui",
      };
    } catch (error) {
      console.warn("Local save for bookmark (server unreachable)", error);
      // L'appelant conserve l'objet localement (état rattaché au compte) ;
      // aucun stockage global partagé entre comptes n'est utilisé.
      return {
        id: `bm_${Date.now()}`,
        verseText: text,
        reference,
        source,
        savedAt: "Aujourd'hui",
      };
    }
  },

  // Favori « simple » : texte + référence + source, sans livre/chapitre/verset
  // structurés (cas des résultats de recherche et des messages du guide IA).
  async addBookmarkSimple(text: string, reference: string, source: string): Promise<Bookmark> {
    try {
      const response = await fetch(`${API_BASE_URL}/favorite-verses`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ source, text, reference }),
      });
      if (!response.ok) throw new Error('Erreur serveur');
      const fav = await response.json();
      return {
        id: fav.id.toString(),
        verseText: fav.text,
        reference: fav.reference,
        source: fav.source,
        savedAt: "Aujourd'hui",
      };
    } catch (error) {
      console.warn("Local save for simple bookmark (server unreachable)", error);
      return {
        id: `bm_${Date.now()}`,
        verseText: text,
        reference,
        source,
        savedAt: "Aujourd'hui",
      };
    }
  },

  async deleteBookmark(id: string): Promise<boolean> {
    try {
      const response = await fetch(`${API_BASE_URL}/favorite-verses/${id}`, {
        method: 'DELETE',
        headers: getHeaders(),
      });
      return response.ok;
    } catch (error) {
      console.warn("Local delete for bookmark (server unreachable)", error);
      return true;
    }
  },

  // --- USER REFLECTION NOTES (JOURNAL) ---
  async getNotes(): Promise<Note[] | null> {
    try {
      const response = await fetch(`${API_BASE_URL}/user-notes`, {
        method: 'GET',
        headers: getHeaders(),
      });
      if (!response.ok) throw new Error('Erreur serveur');
      const data = await response.json();
      return data.map((note: any) => ({
        id: note.id.toString(),
        title: note.title,
        content: note.content,
        date: new Date(note.created_at).toLocaleDateString('fr-FR'),
        category: note.category || 'Silence'
      }));
    } catch (error) {
      // Même correctif que les favoris : null = « inconnu », jamais une
      // liste vide prise pour la vérité du serveur.
      console.warn("Notes unreachable, keeping current state", error);
      return null;
    }
  },

  async addNote(title: string, content: string, category: Note['category']): Promise<Note> {
    try {
      const response = await fetch(`${API_BASE_URL}/user-notes`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ title, content, category }),
      });
      if (!response.ok) throw new Error('Erreur serveur');
      const note = await response.json();
      return {
        id: note.id.toString(),
        title: note.title,
        content: note.content,
        date: "Aujourd'hui",
        category: note.category || 'Silence'
      };
    } catch (error) {
      console.warn("Local save for note (server unreachable)", error);
      return {
        id: `note_${Date.now()}`,
        title,
        content,
        date: "Aujourd'hui",
        category
      };
    }
  },

  async deleteNote(id: string): Promise<boolean> {
    try {
      const response = await fetch(`${API_BASE_URL}/user-notes/${id}`, {
        method: 'DELETE',
        headers: getHeaders(),
      });
      return response.ok;
    } catch (error) {
      console.warn("Local delete for note (server unreachable)", error);
      return true;
    }
  },

  // --- QUIZ SCORES ---
  async saveQuizScore(score: number, totalQuestions: number, theme: string, source: string) {
    const payload = { score, total_questions: totalQuestions, theme, source, played_at: new Date().toISOString().split('T')[0] };
    try {
      const response = await fetch(`${API_BASE_URL}/quiz-scores`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error('Server returned ' + response.status);
      return await response.json();
    } catch (error) {
      console.warn("Failed to post quiz score to Laravel backend, keeping it locally", error);
      // Repli local : le score est conservé dans le navigateur si le serveur est injoignable
      try {
        const saved = JSON.parse(localStorage.getItem('spirittalk_quiz_scores_local') || '[]');
        saved.push({ ...payload, saved_locally_at: new Date().toISOString() });
        localStorage.setItem('spirittalk_quiz_scores_local', JSON.stringify(saved));
      } catch {}
      return { success: true, score, totalQuestions, local: true };
    }
  },

  async getQuizScores(): Promise<any[]> {
    try {
      const response = await fetch(`${API_BASE_URL}/quiz-scores`, {
        method: 'GET',
        headers: getHeaders(),
      });
      if (!response.ok) throw new Error('Server returned ' + response.status);
      return await response.json();
    } catch (error) {
      console.warn("Failed to fetch quiz scores from Laravel backend, using local fallback", error);
      try {
        return JSON.parse(localStorage.getItem('spirittalk_quiz_scores_local') || '[]');
      } catch {
        return [];
      }
    }
  },

  // --- HISTORIQUE DU CHAT IA (Sagesse Divine) ---
  // Retourne null si l'historique serveur est inaccessible (pas de jeton, erreur réseau…)
  // pour laisser l'appelant conserver l'historique local ; un tableau (même vide) sinon.
  async getChatHistory(): Promise<ChatMessage[] | null> {
    if (!localStorage.getItem('spirittalk_token')) return null;
    try {
      const response = await fetch(`${API_BASE_URL}/chat-messages`, {
        method: 'GET',
        headers: getHeaders(),
      });
      if (!response.ok) return null;
      const data = await response.json();
      if (!Array.isArray(data)) return null;
      return data.map((m: any) => ({
        id: m.id?.toString() || `srv_${Date.now()}`,
        role: m.role,
        text: m.text,
        timestamp: m.timestamp || '',
        scriptureQuote: m.scriptureQuote || undefined,
      }));
    } catch (error) {
      console.warn("Failed to fetch chat history from Laravel backend", error);
      return null;
    }
  },

  // Enregistre un message du chat IA. Renvoie la réponse du serveur
  // (qui contient xp_gained et total_xp pour les messages de
  // l'utilisateur : les points sont attribués par le SERVEUR) ou null
  // en cas d'échec.
  async saveChatMessage(message: ChatMessage): Promise<any> {
    if (!localStorage.getItem('spirittalk_token')) return null;
    try {
      const response = await fetch(`${API_BASE_URL}/chat-messages`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          role: message.role,
          text: message.text,
          scripture_quote: message.scriptureQuote || null,
        }),
      });
      if (!response.ok) return null;
      return await response.json();
    } catch (error) {
      console.warn("Failed to save chat message to Laravel backend (kept locally)", error);
      return null;
    }
  },

  // --- SOCIAL PUBLIC INSPIRATIONS ---
  async getInspirations() {
    try {
      const response = await fetch(`${API_BASE_URL}/inspirations`, {
        method: 'GET',
        headers: getHeaders(),
      });
      if (!response.ok) throw new Error('Server returned ' + response.status);
      return await response.json();
    } catch (error) {
      console.warn("Failed to fetch public inspirations from Laravel backend", error);
      return null;
    }
  },

  // Crée une publication côté serveur. IMPORTANT : en cas d'échec, cette
  // fonction LÈVE une erreur (avec le message du serveur quand il y en a
  // un) au lieu de renvoyer null en silence — sinon l'appelant laissait
  // croire que le post était enregistré alors qu'il ne l'était pas, et la
  // publication (surtout avec photo, rejetée si le texte était vide)
  // disparaissait au rechargement sans aucun message pour l'utilisateur.
  async createInspiration(content: string, verseReference?: string, verseText?: string, source?: string, images?: string[], videoUrl?: string) {
    const response = await fetch(`${API_BASE_URL}/inspirations`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({
        content,
        verse_reference: verseReference,
        verse_text: verseText,
        source,
        images,
        video_url: videoUrl,
        is_public: true
      }),
    });
    if (!response.ok) {
      let message = 'Le serveur a refusé la publication (' + response.status + ').';
      try {
        const err = await response.json();
        if (err && typeof err.message === 'string' && err.message) message = err.message;
      } catch { /* on garde le message générique */ }
      throw new Error(message);
    }
    return await response.json();
  },

  async uploadVideo(file: File): Promise<string | null> {
    try {
      const token = localStorage.getItem('spirittalk_token');
      const form = new FormData();
      form.append('video', file);
      const response = await fetch(`${API_BASE_URL}/upload/video`, {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        },
        body: form,
      });
      if (!response.ok) throw new Error('Server returned ' + response.status);
      const data = await response.json();
      return data.url || null;
    } catch (error) {
      console.warn("Failed to upload video", error);
      return null;
    }
  },

  async addInspirationComment(id: string, content: string) {
    try {
      const response = await fetch(`${API_BASE_URL}/inspirations/${id}/comments`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ content }),
      });
      if (!response.ok) throw new Error('Server returned ' + response.status);
      return await response.json();
    } catch (error) {
      console.warn("Failed to add comment on Laravel backend", error);
      return null;
    }
  },

  async likeInspiration(id: string) {
    try {
      const response = await fetch(`${API_BASE_URL}/inspirations/${id}/like`, {
        method: 'POST',
        headers: getHeaders(),
      });
      if (!response.ok) throw new Error('Server returned ' + response.status);
      return await response.json();
    } catch (error) {
      console.warn("Failed to like inspiration on Laravel backend", error);
      return null;
    }
  },

  // --- READING PLANS & PROGRESSION ---
  // Le serveur fait foi : la progression affichée est celle du compte.
  // En cas d'échec réseau, on réutilise le DERNIER état réel renvoyé par
  // le serveur pour CE compte (mis en cache ci-dessous) — jamais de
  // valeurs inventées. Avant ce correctif, l'échec affichait des plans
  // de démonstration codés en dur (« 65 % / Jour 4 », « 12 % ») que le
  // rapport v4 a pris pour la progression du compte testé.
  async getReadingPlans(): Promise<ReadingPlan[]> {
    const cacheKey = (() => {
      try {
        const u = JSON.parse(localStorage.getItem('spirittalk_user') || 'null');
        return `spirittalk_reading_plans_${u?.id ?? 'anon'}`;
      } catch { return 'spirittalk_reading_plans_anon'; }
    })();
    try {
      const response = await fetch(`${API_BASE_URL}/reading-plans`, {
        method: 'GET',
        headers: getHeaders(),
      });
      if (!response.ok) throw new Error('Server returned ' + response.status);
      const data = await response.json();
      const plans: ReadingPlan[] = data.map((item: any) => ({
        id: item.id.toString(),
        title: item.title,
        progress: item.progress?.percentage || 0,
        category: item.theme,
        totalChapters: item.duration_days,
        currentChapter: item.progress?.current_day || 0
      }));
      try { localStorage.setItem(cacheKey, JSON.stringify(plans)); } catch {}
      return plans;
    } catch (error) {
      console.warn("Failed to fetch reading plans from Laravel backend, using last known server state", error);
      try {
        const saved = localStorage.getItem(cacheKey);
        if (saved) return JSON.parse(saved);
      } catch {}
      return [];
    }
  },

  // Avance un plan d'UN jour, côté serveur uniquement : le client ne
  // propose plus aucun numéro de jour ni pourcentage (l'ancien endpoint
  // les acceptait et permettait de regagner des XP en boucle — rapport
  // v4). Renvoie la réponse du serveur { progress, xp_gained, total_xp,
  // advanced, already_advanced_today } ou null en cas d'échec.
  async advanceReadingPlan(planId: string): Promise<any> {
    try {
      const response = await fetch(`${API_BASE_URL}/reading-progress`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ reading_plan_id: planId }),
      });
      if (!response.ok) return null;
      return await response.json();
    } catch (error) {
      console.warn("Failed to advance reading plan on Laravel backend", error);
      return null;
    }
  },

  // Présence quotidienne : +50 XP une fois par jour, décidé par le
  // serveur. Renvoie { xp_gained, total_xp, already_checked_in } ou null.
  async checkIn(): Promise<any> {
    try {
      const response = await fetch(`${API_BASE_URL}/check-in`, {
        method: 'POST',
        headers: getHeaders(),
      });
      if (!response.ok) return null;
      return await response.json();
    } catch (error) {
      console.warn("Check-in failed", error);
      return null;
    }
  },

  async getFriendships(): Promise<any[]> {
    try {
      const response = await fetch(`${API_BASE_URL}/friendships`, {
        method: 'GET',
        headers: getHeaders(),
      });
      if (!response.ok) throw new Error('Server returned ' + response.status);
      return await response.json();
    } catch (error) {
      console.warn("Failed to fetch friendships from Laravel backend", error);
      return [];
    }
  },

  async sendFriendRequest(userId: string) {
    try {
      const response = await fetch(`${API_BASE_URL}/friendships`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ user_id: userId }),
      });
      if (!response.ok) throw new Error('Server returned ' + response.status);
      return await response.json();
    } catch (error) {
      console.warn("Failed to send friend request to Laravel backend", error);
      return null;
    }
  },

  async acceptFriendRequest(userId: string) {
    try {
      const response = await fetch(`${API_BASE_URL}/friendships/${userId}/accept`, {
        method: 'POST',
        headers: getHeaders(),
      });
      if (!response.ok) throw new Error('Server returned ' + response.status);
      return await response.json();
    } catch (error) {
      console.warn("Failed to accept friend request on Laravel backend", error);
      return null;
    }
  },

  async removeFriend(userId: string) {
    try {
      const response = await fetch(`${API_BASE_URL}/friendships/${userId}`, {
        method: 'DELETE',
        headers: getHeaders(),
      });
      return response.ok;
    } catch (error) {
      console.warn("Failed to remove friendship on Laravel backend", error);
      return false;
    }
  },

  async getDirectMessages(): Promise<any[] | null> {
    try {
      const response = await fetch(`${API_BASE_URL}/direct-messages`, {
        method: 'GET',
        headers: getHeaders(),
      });
      if (!response.ok) throw new Error('Server returned ' + response.status);
      return await response.json();
    } catch (error) {
      // null = erreur (réseau/serveur) : l'appelant conserve son état local
      // au lieu de le confondre avec un historique réellement vide.
      console.warn("Failed to fetch direct messages from Laravel backend", error);
      return null;
    }
  },

  async sendDirectMessage(recipientId: string, text?: string, images?: string[], audioUrl?: string, audioDuration?: string, callType?: 'audio' | 'video') {
    try {
      const response = await fetch(`${API_BASE_URL}/direct-messages`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          recipient_id: recipientId,
          text,
          images,
          audio_url: audioUrl,
          audio_duration: audioDuration,
          call_type: callType
        }),
      });
      if (!response.ok) throw new Error('Server returned ' + response.status);
      return await response.json();
    } catch (error) {
      console.warn("Failed to send direct message to Laravel backend", error);
      return null;
    }
  },

  async sendTypingStatus(recipientId: string, isTyping: boolean) {
    try {
      const response = await fetch(`${API_BASE_URL}/direct-messages/typing`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ recipient_id: recipientId, is_typing: isTyping }),
      });
      if (!response.ok) throw new Error('Server returned ' + response.status);
      return await response.json();
    } catch (error) {
      console.warn("Failed to send typing status to Laravel backend", error);
      return null;
    }
  },

  async sendCallSignal(recipientId: string, signal: any, type: string) {
    try {
      const response = await fetch(`${API_BASE_URL}/direct-messages/call-signal`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ recipient_id: recipientId, signal, type }),
      });
      if (!response.ok) throw new Error('Server returned ' + response.status);
      return await response.json();
    } catch (error) {
      console.warn("Failed to send call signal to Laravel backend", error);
      return null;
    }
  },

  // --- MESSAGERIE : LU / NON LU ---

  /**
   * Marque tous les messages d'un expéditeur comme lus.
   * Appelé quand l'utilisateur ouvre la conversation.
   */
  async markMessagesAsRead(senderId: string): Promise<boolean> {
    try {
      const response = await fetch(`${API_BASE_URL}/direct-messages/mark-read/${senderId}`, {
        method: 'POST',
        headers: getHeaders(),
      });
      if (!response.ok) throw new Error('Server returned ' + response.status);
      return true;
    } catch (error) {
      console.warn("Failed to mark messages as read", error);
      return false;
    }
  },

  /**
   * Retourne le nombre de messages non lus par expéditeur.
   * Format : { [senderId: string]: number }
   * Ex: { "3": 5, "7": 2 }
   */
  async getUnreadCounts(): Promise<Record<string, number>> {
    try {
      const response = await fetch(`${API_BASE_URL}/direct-messages/unread-counts`, {
        method: 'GET',
        headers: getHeaders(),
      });
      if (!response.ok) throw new Error('Server returned ' + response.status);
      return await response.json();
    } catch (error) {
      console.warn("Failed to fetch unread counts", error);
      return {};
    }
  },

  async getRegisteredUsers(search = ''): Promise<any[]> {
    const query = search.trim();
    const queryString = query ? `?search=${encodeURIComponent(query)}` : '';
    const url = `${API_BASE_URL}/users${queryString}`;

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: getHeaders()
      });

      console.log(`[getRegisteredUsers] GET ${url} → HTTP ${response.status}`);

      if (!response.ok) {
        console.warn(`[getRegisteredUsers] API returned ${response.status}. Token présent: ${!!localStorage.getItem('spirittalk_token')}`);
        return [];
      }

      const data = await response.json();

      if (data && Array.isArray(data.users)) {
        console.log(`[getRegisteredUsers] ${data.users.length} utilisateurs reçus`);
        return data.users;
      }

      if (Array.isArray(data)) {
        console.log(`[getRegisteredUsers] ${data.length} utilisateurs reçus (tableau direct)`);
        return data;
      }

      console.warn('[getRegisteredUsers] Format inattendu:', JSON.stringify(data).substring(0, 200));
      return [];
    } catch (err) {
      console.error(`[getRegisteredUsers] Erreur réseau:`, err);
      return [];
    }
  }
};