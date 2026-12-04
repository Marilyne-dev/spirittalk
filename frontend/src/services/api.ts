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

  async updateProfile(updates: { name?: string; email?: string; religion?: 'Chrétienne' | 'Musulmane' | 'Mixte'; avatar?: string }) {
    const savedUserStr = localStorage.getItem('spirittalk_user');
    const current = savedUserStr ? JSON.parse(savedUserStr) : null;
    if (current) {
      const updatedUser = { ...current, ...updates };
      localStorage.setItem('spirittalk_user', JSON.stringify(updatedUser));
      const currentSimulatedStr = localStorage.getItem('spirittalk_simulated_users');
      const currentSimulated = currentSimulatedStr ? JSON.parse(currentSimulatedStr) : [];
      const updatedList = currentSimulated.map((u: any) => {
        if (u.email.toLowerCase() === current.email.toLowerCase() || u.id?.toString() === current.id?.toString()) {
          return { ...u, ...updates };
        }
        return u;
      });
      const exists = currentSimulated.some((u: any) => u.email.toLowerCase() === current.email.toLowerCase() || u.id?.toString() === current.id?.toString());
      if (!exists) {
        updatedList.push(updatedUser);
      }
      localStorage.setItem('spirittalk_simulated_users', JSON.stringify(updatedList));
    }

    try {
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
    } catch (error) {
      console.warn("Laravel Backend Profile Update failed, using local simulation", error);
      const savedUserStr = localStorage.getItem('spirittalk_user');
      const current = savedUserStr ? JSON.parse(savedUserStr) : { id: 1, name: 'Seeker', email: 'seeker@example.com', religion: 'Mixte', xp_points: 1200, level: 'Explorateur Sage' };
      const updatedUser = { ...current, ...updates };
      localStorage.setItem('spirittalk_user', JSON.stringify(updatedUser));
      return { user: updatedUser };
    }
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
  async getBookmarks(): Promise<Bookmark[]> {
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
      // Pas de repli sur un stockage global partagé entre comptes :
      // le serveur fait foi pour les favoris de l'utilisateur connecté.
      console.warn("Using empty favorites list (server unreachable)", error);
      return [];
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
  async getNotes(): Promise<Note[]> {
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
      console.warn("Using empty notes list (server unreachable)", error);
      return [];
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

  async saveChatMessage(message: ChatMessage): Promise<boolean> {
    if (!localStorage.getItem('spirittalk_token')) return false;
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
      return response.ok;
    } catch (error) {
      console.warn("Failed to save chat message to Laravel backend (kept locally)", error);
      return false;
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

  async createInspiration(content: string, verseReference?: string, verseText?: string, source?: string, images?: string[], videoUrl?: string) {
    try {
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
      if (!response.ok) throw new Error('Server returned ' + response.status);
      return await response.json();
    } catch (error) {
      console.warn("Failed to create public inspiration on Laravel backend", error);
      return null;
    }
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
  async getReadingPlans(): Promise<ReadingPlan[]> {
    try {
      const response = await fetch(`${API_BASE_URL}/reading-plans`, {
        method: 'GET',
        headers: getHeaders(),
      });
      if (!response.ok) throw new Error('Server returned ' + response.status);
      const data = await response.json();
      return data.map((item: any) => ({
        id: item.id.toString(),
        title: item.title,
        progress: item.progress?.percentage || 0,
        category: item.theme,
        totalChapters: item.duration_days,
        currentChapter: item.progress?.current_day || 0
      }));
    } catch (error) {
      console.warn("Failed to fetch reading plans from Laravel backend, using simulation", error);
      const saved = localStorage.getItem('spirittalk_reading_plans');
      if (saved) return JSON.parse(saved);
      const defaultPlans: ReadingPlan[] = [
        { id: 'plan_peace', title: "La Paix Intérieure", progress: 65, category: "Paix", totalChapters: 7, currentChapter: 4 },
        { id: 'plan_wisdom', title: "Sagesse des Anciens", progress: 12, category: "Sagesse", totalChapters: 10, currentChapter: 1 },
        { id: 'plan_forgiveness', title: "Le chemin du Pardon", progress: 0, category: "Pardon", totalChapters: 5, currentChapter: 0 }
      ];
      localStorage.setItem('spirittalk_reading_plans', JSON.stringify(defaultPlans));
      return defaultPlans;
    }
  },

  async updateReadingProgress(planId: string, currentDay: number, percentage: number, completed: boolean): Promise<boolean> {
    try {
      const response = await fetch(`${API_BASE_URL}/reading-progress`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          reading_plan_id: planId,
          current_day: currentDay,
          percentage,
          completed
        }),
      });
      if (!response.ok) throw new Error('Server returned ' + response.status);
      return response.ok;
    } catch (error) {
      console.warn("Failed to update reading progress on Laravel backend, saving locally", error);
      const savedPlans = JSON.parse(localStorage.getItem('spirittalk_reading_plans') || '[]');
      const updated = savedPlans.map((p: ReadingPlan) => {
        if (p.id === planId) {
          return { ...p, currentChapter: currentDay, progress: percentage };
        }
        return p;
      });
      localStorage.setItem('spirittalk_reading_plans', JSON.stringify(updated));
      return true;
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