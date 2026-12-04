import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Check, Crown, Loader2, Lock, ShieldCheck, XCircle } from 'lucide-react';
import { paymentService } from '../services/paymentService';

// ─────────────────────────────────────────────────────────────────────────────
// Page Tarifs SpiritTalk — gratuit / Premium à 200 FCFA (paiement UNIQUE,
// pas d'abonnement). La lecture de la Bible et du Coran reste gratuite
// pour toujours : le Premium ne vend que l'accompagnement et le confort.
//
// Retour de FedaPay : l'utilisateur revient sur le site avec
// ?id=<transaction>&status=<statut>. Le statut dans l'URL n'est JAMAIS
// cru sur parole : on relit l'état réel auprès du serveur, qui lui-même
// revérifie chez FedaPay.
// ─────────────────────────────────────────────────────────────────────────────

interface PricingViewProps {
  user: any;
}

type ReturnState =
  | { kind: 'none' }
  | { kind: 'checking' }
  | { kind: 'success' }
  | { kind: 'failed' };

const FREE_FEATURES = [
  'Lecture complète de la Bible (Bible du Semeur)',
  'Lecture complète du Coran (traduction Hamidullah)',
  'Verset du jour et recherche dans les Écritures',
  'Communauté : publications, amis et messagerie',
];

const PREMIUM_FEATURES = [
  'Guide « Sagesse Divine » sans limite',
  'Tous les plans d’étude, jour par jour',
  'Journal de réflexion et favoris sans limite',
  'Chants sacrés, vidéos et quiz sans limite',
  'Toutes les fonctions avancées de SpiritTalk',
];

const PricingView: React.FC<PricingViewProps> = ({ user }) => {
  const [premium, setPremium] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [returnState, setReturnState] = useState<ReturnState>({ kind: 'none' });
  const pollRef = useRef<number | null>(null);

  const isLoggedIn = !!localStorage.getItem('spirittalk_token');

  const refresh = useCallback(async (): Promise<boolean> => {
    const status = await paymentService.getStatus();
    if (status) {
      setPremium(status.premium);
      return status.premium;
    }
    return false;
  }, []);

  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      // Retour depuis la page de paiement FedaPay ?
      let returned: string | null = null;
      try {
        returned = sessionStorage.getItem('spirittalk_payment_return');
      } catch { /* stockage indisponible */ }

      if (returned) {
        try { sessionStorage.removeItem('spirittalk_payment_return'); } catch { /* ignore */ }
        let statusParam: string | null = null;
        try { statusParam = JSON.parse(returned)?.status ?? null; } catch { /* ignore */ }

        if (statusParam === 'canceled' || statusParam === 'declined') {
          setReturnState({ kind: 'failed' });
        } else {
          setReturnState({ kind: 'checking' });
          // Le webhook peut mettre quelques secondes à arriver :
          // on relit l'état réel plusieurs fois avant de conclure.
          let attempts = 0;
          const poll = async () => {
            attempts += 1;
            const ok = await refresh();
            if (cancelled) return;
            if (ok) {
              setReturnState({ kind: 'success' });
              setLoading(false);
              return;
            }
            if (attempts < 6) {
              pollRef.current = window.setTimeout(poll, 3000);
            } else {
              setReturnState({ kind: 'failed' });
              setLoading(false);
            }
          };
          void poll();
          return;
        }
      }

      await refresh();
      if (!cancelled) setLoading(false);
    };

    void init();
    return () => {
      cancelled = true;
      if (pollRef.current) window.clearTimeout(pollRef.current);
    };
  }, [refresh]);

  const handleCheckout = async () => {
    setError(null);
    setCheckoutLoading(true);
    try {
      const result = await paymentService.startCheckout();
      if (result.already_unlocked) {
        setPremium(true);
        setCheckoutLoading(false);
        return;
      }
      if (result.payment_url) {
        // Redirection vers la page de paiement sécurisée de FedaPay.
        window.location.href = result.payment_url;
        return;
      }
      throw new Error("Le paiement n'a pas pu démarrer. Réessayez dans un instant.");
    } catch (e: any) {
      setError(e?.message || "Le paiement n'a pas pu démarrer. Aucun montant n'a été débité.");
      setCheckoutLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <h2 className="font-serif text-3xl font-bold text-emerald-deep dark:text-gold-bright">Tarifs</h2>
        <p className="text-slate-500 dark:text-slate-300 max-w-xl mx-auto">
          SpiritTalk reste gratuit pour lire et prier. Le Premium débloque
          l’accompagnement complet, pour un paiement unique de 200 FCFA —
          sans abonnement, sans renouvellement automatique.
        </p>
      </div>

      {returnState.kind === 'checking' && (
        <div className="flex items-center gap-3 rounded-2xl border border-cream-darker dark:border-charcoal-light/10 bg-white dark:bg-charcoal-card p-4">
          <Loader2 className="w-5 h-5 animate-spin text-jewel-teal" />
          <p className="text-sm">Nous vérifions votre paiement auprès de FedaPay…</p>
        </div>
      )}
      {returnState.kind === 'success' && (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 dark:bg-charcoal-card p-4">
          <ShieldCheck className="w-5 h-5 text-emerald-600" />
          <p className="text-sm font-medium">Paiement confirmé ! Le Premium est débloqué sur votre compte.</p>
        </div>
      )}
      {returnState.kind === 'failed' && (
        <div className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 dark:bg-charcoal-card p-4">
          <XCircle className="w-5 h-5 text-red-500" />
          <p className="text-sm">Le paiement n’a pas abouti (annulé ou refusé). Aucun déblocage n’a été activé — vous pouvez réessayer quand vous voulez.</p>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-6 items-stretch">
        {/* Offre gratuite */}
        <div className="rounded-3xl border border-cream-darker dark:border-charcoal-light/10 bg-white dark:bg-charcoal-card p-6 flex flex-col">
          <div className="flex items-center gap-2 text-emerald-deep dark:text-gold-bright">
            <BookOpen className="w-5 h-5" />
            <h3 className="font-serif text-xl font-bold">Gratuit</h3>
          </div>
          <p className="mt-3">
            <span className="text-3xl font-bold">0 FCFA</span>
            <span className="text-slate-500"> — pour toujours</span>
          </p>
          <ul className="mt-5 space-y-3 text-sm flex-grow">
            {FREE_FEATURES.map((f) => (
              <li key={f} className="flex gap-2">
                <Check className="w-4 h-4 mt-0.5 text-jewel-teal shrink-0" />
                <span>{f}</span>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-xs text-slate-400">
            La lecture de la Bible et du Coran reste gratuite pour toujours.
          </p>
        </div>

        {/* Offre Premium */}
        <div className="rounded-3xl border-2 border-jewel-teal/60 dark:border-gold-bright/50 bg-white dark:bg-charcoal-card p-6 flex flex-col shadow-lg shadow-jewel-teal/10">
          <div className="flex items-center gap-2 text-emerald-deep dark:text-gold-bright">
            <Crown className="w-5 h-5" />
            <h3 className="font-serif text-xl font-bold">Premium</h3>
          </div>
          <p className="mt-3">
            <span className="text-3xl font-bold">200 FCFA</span>
            <span className="text-slate-500"> — paiement unique (≈ 0,30 €)</span>
          </p>
          <ul className="mt-5 space-y-3 text-sm flex-grow">
            {PREMIUM_FEATURES.map((f) => (
              <li key={f} className="flex gap-2">
                <Check className="w-4 h-4 mt-0.5 text-jewel-teal shrink-0" />
                <span>{f}</span>
              </li>
            ))}
          </ul>

          {error && (
            <p className="mt-4 text-sm text-red-500">{error}</p>
          )}

          {loading ? (
            <div className="mt-6 flex items-center gap-2 text-sm text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin" /> Chargement de votre état…
            </div>
          ) : premium ? (
            <div className="mt-6 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-emerald-medium to-jewel-teal text-white font-semibold py-3 px-4">
              <ShieldCheck className="w-5 h-5" /> Premium actif sur votre compte
            </div>
          ) : !isLoggedIn ? (
            <p className="mt-6 flex items-center gap-2 text-sm text-slate-500">
              <Lock className="w-4 h-4" /> Connectez-vous à votre compte pour débloquer le Premium.
            </p>
          ) : (
            <button
              onClick={handleCheckout}
              disabled={checkoutLoading}
              className="mt-6 w-full rounded-xl bg-gradient-to-br from-emerald-medium to-jewel-teal text-white dark:from-gold-bright dark:to-gold-muted dark:text-charcoal-dark font-semibold py-3 px-4 shadow-lg shadow-jewel-teal/30 hover:scale-[1.01] transition-all disabled:opacity-60"
            >
              {checkoutLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Redirection vers FedaPay…
                </span>
              ) : (
                'Débloquer pour 200 FCFA'
              )}
            </button>
          )}

          <p className="mt-4 text-xs text-slate-400 text-center">
            Paiement sécurisé par FedaPay : MTN Mobile Money, Moov Money et
            carte bancaire. Le déblocage est rattaché à votre compte
            {user?.email ? ` (${user.email})` : ''} : vous le retrouvez après
            reconnexion.
          </p>
        </div>
      </div>
    </div>
  );
};

export default PricingView;
