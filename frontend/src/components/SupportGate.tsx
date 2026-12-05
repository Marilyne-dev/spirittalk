import React, { useEffect, useRef, useState } from 'react';
import { Heart } from 'lucide-react';
import { paymentService } from '../services/paymentService';
import {
  readSupportUsageSeconds,
  shouldBlockForSupport,
  writeSupportUsageSeconds,
} from '../services/supportGate';
import SupportContributionForm from './SupportContribution';

// ─────────────────────────────────────────────────────────────────────────────
// Message de contribution SpiritTalk (modèle décidé par Marilyne le
// 2026-12-04) : après 20 minutes d'utilisation active cumulée (par
// compte), l'utilisation est mise en pause tant que la contribution de
// soutien n'a pas été faite. Une fois la contribution confirmée côté
// serveur, ce message ne réapparaît plus jamais pour ce compte.
//
// GARDE-FOUS :
//  - comptes connectés uniquement ;
//  - aucun blocage si le paiement n'est pas réellement actif côté
//    serveur (enabled) : personne ne doit être bloqué sans pouvoir payer ;
//  - aucun blocage sur la page « Aider l'application » elle-même (c'est
//    là que le retour de paiement est confirmé), ni pendant un quiz ou
//    un appel ;
//  - le compteur ne tourne que lorsque l'onglet est visible.
// ─────────────────────────────────────────────────────────────────────────────

const STATUS_REFRESH_MS = 60_000;
const PERSIST_EVERY_SECONDS = 15;

interface SupportGateProps {
  /** Identifiant du compte connecté (null si personne). */
  userId: string | null;
  /** Vrai quand un écran prioritaire est ouvert (quiz, appel, page « Aider l'application »). */
  suppressed: boolean;
}

const SupportGate: React.FC<SupportGateProps> = ({ userId, suppressed }) => {
  const [usageSeconds, setUsageSeconds] = useState(0);
  const [paymentEnabled, setPaymentEnabled] = useState<boolean | null>(null);
  const [hasContributed, setHasContributed] = useState<boolean | null>(null);
  const usageRef = useRef(0);
  const contributedRef = useRef<boolean | null>(null);

  const isAuthenticated = !!userId && !!localStorage.getItem('spirittalk_token');

  // Chargement du compteur persisté dès que le compte est connu.
  useEffect(() => {
    if (!userId) return;
    const stored = readSupportUsageSeconds(window.localStorage, userId);
    usageRef.current = stored;
    setUsageSeconds(stored);
  }, [userId]);

  // État serveur : paiement actif ? déjà contribué ? (relu périodiquement)
  useEffect(() => {
    if (!isAuthenticated) {
      setPaymentEnabled(null);
      setHasContributed(null);
      contributedRef.current = null;
      return;
    }
    let cancelled = false;
    const refresh = async () => {
      const status = await paymentService.getStatus();
      if (cancelled || !status) return;
      setPaymentEnabled(status.enabled);
      setHasContributed(status.supporter);
      contributedRef.current = status.supporter;
    };
    void refresh();
    const timer = window.setInterval(refresh, STATUS_REFRESH_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  // Compteur d'usage actif : +1 s par seconde d'onglet visible, persisté
  // régulièrement et à la fermeture/masquage de la page.
  useEffect(() => {
    if (!userId || !isAuthenticated) return;
    const persist = () => writeSupportUsageSeconds(window.localStorage, userId, usageRef.current);
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (contributedRef.current === true) return; // déjà contribué : plus rien à compter
      usageRef.current += 1;
      if (usageRef.current % PERSIST_EVERY_SECONDS === 0) persist();
      setUsageSeconds(usageRef.current);
    }, 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') persist();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', persist);
    return () => {
      persist();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', persist);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const blocked =
    !suppressed &&
    shouldBlockForSupport({
      isAuthenticated,
      usageSeconds,
      paymentEnabled,
      hasContributed,
    });

  if (!blocked) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="spirit-support-gate-title"
    >
      <div className="w-full max-w-md rounded-3xl border border-cream-darker dark:border-charcoal-light/10 bg-white dark:bg-charcoal-card p-6 shadow-2xl">
        <div className="flex items-center gap-2 text-emerald-deep dark:text-gold-bright">
          <Heart className="w-6 h-6" />
          <h2 id="spirit-support-gate-title" className="font-serif text-xl font-bold">
            SpiritTalk a besoin de votre soutien
          </h2>
        </div>
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
          Vous utilisez SpiritTalk depuis un moment, et nous sommes heureux
          de cheminer avec vous. SpiritTalk est développée avec soin, de
          façon indépendante : pour continuer à l'utiliser et nous aider à
          la faire grandir, nous vous demandons d'aider l'application par
          une contribution libre, du montant que vous voulez.
        </p>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Il n'y a ni prix ni montant imposé : c'est vous qui choisissez,
          selon votre cœur. Cette aide n'est demandée qu'une seule fois :
          après votre paiement, vous ne serez plus jamais interrompu.
        </p>
        <div className="mt-5">
          <SupportContributionForm />
        </div>
      </div>
    </div>
  );
};

export default SupportGate;
