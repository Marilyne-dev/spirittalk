// ─────────────────────────────────────────────────────────────────────────────
// Paiements FedaPay — déblocage « Premium » (600 FCFA, paiement unique).
// Le frontend ne connaît JAMAIS la clé FedaPay : il demande au backend
// Laravel de créer la transaction, puis redirige vers la page de paiement
// hébergée par FedaPay. Le déblocage est confirmé côté serveur (webhook +
// revérification via l'API FedaPay), puis relu ici via /payments/status.
// ─────────────────────────────────────────────────────────────────────────────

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

export interface PaymentRecord {
  id: number;
  item_key: string;
  amount: number;
  currency: string;
  status: 'pending' | 'approved' | 'declined' | 'canceled' | 'refunded' | string;
  paid_at: string | null;
  created_at: string;
}

export interface PaymentStatus {
  premium: boolean;
  payments: PaymentRecord[];
}

export const paymentService = {
  /** État des déblocages du compte connecté (relu depuis le serveur). */
  async getStatus(): Promise<PaymentStatus | null> {
    if (!localStorage.getItem('spirittalk_token')) return null;
    try {
      const response = await fetch(`${API_BASE_URL}/payments/status`, {
        method: 'GET',
        headers: getHeaders(),
      });
      if (!response.ok) return null;
      return await response.json();
    } catch (error) {
      console.warn('Statut de paiement illisible', error);
      return null;
    }
  },

  /**
   * Démarre le paiement : le serveur crée la transaction FedaPay et
   * renvoie l'URL de la page de paiement hébergée vers laquelle
   * l'utilisateur doit être redirigé.
   */
  async startCheckout(): Promise<{ payment_url?: string; already_unlocked?: boolean }> {
    const response = await fetch(`${API_BASE_URL}/payments/fedapay/checkout`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({}),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data?.message || "Le paiement n'a pas pu démarrer. Réessayez dans un instant.");
    }
    return data;
  },
};
