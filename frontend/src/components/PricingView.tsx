import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Check, Heart, Loader2, Lock, ShieldCheck, XCircle } from 'lucide-react';
import { paymentService } from '../services/paymentService';
import SupportContributionForm from './SupportContribution';

// ─────────────────────────────────────────────────────────────────────────────
// Page « Aider l'application » — le principe (décision de Marilyne,
// 2026-12-04, affichage revu le 2026-12-05) : SpiritTalk s'utilise
// librement et gratuitement au début. Après un temps d'utilisation,
// une contribution est demandée pour continuer ; une fois payée, elle
// n'est plus jamais redemandée. AUCUN montant n'est affiché (décision
// du 2026-12-05) : chacun écrit lui-même le montant de son aide. Cette
// page permet aussi d'aider volontairement à tout moment. La lecture
// de la Bible et du Coran reste gratuite.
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

const INCLUDED_FEATURES = [
  'Lecture complète de la Bible (Bible du Semeur)',
  'Lecture complète du Coran (traduction Hamidullah)',
  'Verset du jour et recherche dans les Écritures',
  'Guide « Sagesse Divine », plans d’étude et journal',
  'Communauté : publications, amis et messagerie',
  'Chants sacrés, vidéos et quiz',
];

const CONTRIBUTION_HELPS = [
  'Payer l’hébergement et les services qui font tourner SpiritTalk',
  'Développer de nouvelles fonctions et corriger les problèmes',
  'Garder SpiritTalk accessible à toutes et à tous',
];

const PricingView: React.FC<PricingViewProps> = ({ user }) => {
  const [supporter, setSupporter] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [returnState, setReturnState] = useState<ReturnState>({ kind: 'none' });
  const pollRef = useRef<number | null>(null);

  const isLoggedIn = !!localStorage.getItem('spirittalk_token');

  const refresh = useCallback(async (): Promise<boolean> => {
    const status = await paymentService.getStatus();
    if (status) {
      setSupporter(status.supporter);
      return status.supporter;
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

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <h2 className="font-serif text-3xl font-bold text-emerald-deep dark:text-gold-bright">Aider l'application</h2>
        <p className="text-slate-500 dark:text-slate-300 max-w-xl mx-auto">
          SpiritTalk s'utilise librement et gratuitement pour découvrir.
          Après un moment d'utilisation, nous demandons une petite
          contribution pour continuer — c'est vous qui choisissez le
          montant de votre aide, sans aucun prix imposé, et elle n'est
          demandée qu'une seule fois. Vous pouvez aussi aider dès
          maintenant, si le cœur vous en dit.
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
          <p className="text-sm font-medium">Merci de tout cœur ! Votre contribution est confirmée : vous faites partie des soutiens de SpiritTalk, et on ne vous la redemandera plus.</p>
        </div>
      )}
      {returnState.kind === 'failed' && (
        <div className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 dark:bg-charcoal-card p-4">
          <XCircle className="w-5 h-5 text-red-500" />
          <p className="text-sm">Le paiement n'a pas abouti (annulé ou refusé). Aucun montant n'a été débité — vous pouvez réessayer quand vous voulez.</p>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-6 items-stretch">
        {/* Tout est inclus, gratuitement au début */}
        <div className="rounded-3xl border border-cream-darker dark:border-charcoal-light/10 bg-white dark:bg-charcoal-card p-6 flex flex-col">
          <div className="flex items-center gap-2 text-emerald-deep dark:text-gold-bright">
            <BookOpen className="w-5 h-5" />
            <h3 className="font-serif text-xl font-bold">Tout est inclus</h3>
          </div>
          <p className="mt-3">
            <span className="text-3xl font-bold">Gratuit</span>
            <span className="text-slate-500"> — pour commencer</span>
          </p>
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
            Aucune fonction n'est réservée au départ : vous découvrez tout
            SpiritTalk librement. La lecture de la Bible et du Coran reste
            gratuite.
          </p>
          <ul className="mt-5 space-y-3 text-sm flex-grow">
            {INCLUDED_FEATURES.map((f) => (
              <li key={f} className="flex gap-2">
                <Check className="w-4 h-4 mt-0.5 text-jewel-teal shrink-0" />
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Contribution de soutien */}
        <div className="rounded-3xl border-2 border-jewel-teal/60 dark:border-gold-bright/50 bg-white dark:bg-charcoal-card p-6 flex flex-col shadow-lg shadow-jewel-teal/10">
          <div className="flex items-center gap-2 text-emerald-deep dark:text-gold-bright">
            <Heart className="w-5 h-5" />
            <h3 className="font-serif text-xl font-bold">Aider l'application</h3>
          </div>
          <p className="mt-3">
            <span className="text-3xl font-bold">Montant libre</span>
          </p>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Aucun prix imposé : vous écrivez vous-même le montant de
            votre aide, selon votre cœur.
          </p>
          <ul className="mt-5 space-y-3 text-sm flex-grow">
            {CONTRIBUTION_HELPS.map((f) => (
              <li key={f} className="flex gap-2">
                <Check className="w-4 h-4 mt-0.5 text-jewel-teal shrink-0" />
                <span>{f}</span>
              </li>
            ))}
          </ul>

          {loading ? (
            <div className="mt-6 flex items-center gap-2 text-sm text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin" /> Chargement de votre état…
            </div>
          ) : !isLoggedIn ? (
            <p className="mt-6 flex items-center gap-2 text-sm text-slate-500">
              <Lock className="w-4 h-4" /> Connectez-vous à votre compte pour contribuer : la contribution est rattachée à votre compte{user?.email ? ` (${user.email})` : ''}, pour ne plus jamais vous la redemander.
            </p>
          ) : (
            <div className="mt-6">
              {supporter && (
                <div className="mb-4 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-emerald-medium to-jewel-teal text-white font-semibold py-3 px-4">
                  <ShieldCheck className="w-5 h-5" /> Vous aidez déjà SpiritTalk — merci !
                </div>
              )}
              <SupportContributionForm />
              {supporter && (
                <p className="mt-2 text-xs text-slate-400 text-center">
                  Vous pouvez contribuer à nouveau si vous le souhaitez, mais ce n'est jamais obligatoire.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PricingView;
