import React, { useState } from 'react';
import { Heart, Loader2 } from 'lucide-react';
import { paymentService } from '../services/paymentService';
import {
  SUPPORT_MAX_AMOUNT,
  SUPPORT_MIN_AMOUNT,
  SUPPORT_QUICK_AMOUNTS,
  isValidSupportAmount,
} from '../services/supportGate';

// ─────────────────────────────────────────────────────────────────────────────
// Formulaire de contribution de soutien (montant libre) — partagé entre
// la page « Soutenir SpiritTalk » et le message de contribution affiché
// après un temps d'utilisation. Le montant est choisi par l'utilisateur
// (minimum 50 FCFA) et revérifié côté serveur ; le paiement se fait sur
// la page sécurisée de FedaPay.
// ─────────────────────────────────────────────────────────────────────────────

const SupportContributionForm: React.FC = () => {
  const [selected, setSelected] = useState<number>(SUPPORT_QUICK_AMOUNTS[1]);
  const [custom, setCustom] = useState<string>('');
  const [useCustom, setUseCustom] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const amount = useCustom ? Number(custom) : selected;
  const valid = isValidSupportAmount(amount);

  const handleContribute = async () => {
    setError(null);
    if (!valid) {
      setError(
        `Le montant doit être un nombre entier entre ${SUPPORT_MIN_AMOUNT} et ${SUPPORT_MAX_AMOUNT.toLocaleString('fr-FR')} FCFA.`,
      );
      return;
    }
    setLoading(true);
    try {
      const result = await paymentService.startCheckout(amount);
      if (result.payment_url) {
        // Redirection vers la page de paiement sécurisée de FedaPay.
        window.location.href = result.payment_url;
        return;
      }
      throw new Error("Le paiement n'a pas pu démarrer. Réessayez dans un instant.");
    } catch (e: any) {
      setError(e?.message || "Le paiement n'a pas pu démarrer. Aucun montant n'a été débité.");
      setLoading(false);
    }
  };

  const quickButtonClass = (active: boolean) =>
    `rounded-xl border px-4 py-2.5 text-sm font-semibold transition-all ${
      active
        ? 'border-transparent bg-gradient-to-br from-emerald-medium to-jewel-teal text-white dark:from-gold-bright dark:to-gold-muted dark:text-charcoal-dark shadow-lg shadow-jewel-teal/30'
        : 'border-cream-darker dark:border-charcoal-light/20 bg-white dark:bg-charcoal-card hover:border-jewel-teal/60'
    }`;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {SUPPORT_QUICK_AMOUNTS.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => {
              setUseCustom(false);
              setSelected(value);
              setError(null);
            }}
            className={quickButtonClass(!useCustom && selected === value)}
          >
            {value} FCFA
          </button>
        ))}
        <button
          type="button"
          onClick={() => setUseCustom(true)}
          className={quickButtonClass(useCustom)}
        >
          Autre montant
        </button>
      </div>

      {useCustom && (
        <div className="mt-3 text-left">
          <label htmlFor="spirit-support-custom-amount" className="text-sm text-slate-500 dark:text-slate-300">
            Votre montant (minimum {SUPPORT_MIN_AMOUNT} FCFA) :
          </label>
          <input
            id="spirit-support-custom-amount"
            type="number"
            inputMode="numeric"
            min={SUPPORT_MIN_AMOUNT}
            max={SUPPORT_MAX_AMOUNT}
            step={1}
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            placeholder="Ex. 500"
            className="mt-1 w-full rounded-xl border border-cream-darker dark:border-charcoal-light/20 bg-white dark:bg-charcoal-card px-3 py-2.5 text-sm focus:border-jewel-teal focus:outline-none"
          />
        </div>
      )}

      {error && <p className="mt-3 text-sm text-red-500">{error}</p>}

      <button
        type="button"
        onClick={handleContribute}
        disabled={loading}
        className="mt-4 w-full rounded-xl bg-gradient-to-br from-emerald-medium to-jewel-teal text-white dark:from-gold-bright dark:to-gold-muted dark:text-charcoal-dark font-semibold py-3 px-4 shadow-lg shadow-jewel-teal/30 hover:scale-[1.01] transition-all disabled:opacity-60"
      >
        {loading ? (
          <span className="flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Redirection vers FedaPay…
          </span>
        ) : (
          <span className="flex items-center justify-center gap-2">
            <Heart className="w-4 h-4" />
            Contribuer{valid ? ` — ${amount.toLocaleString('fr-FR')} FCFA` : ''}
          </span>
        )}
      </button>

      <p className="mt-3 text-xs text-slate-400 text-center">
        Paiement sécurisé par FedaPay : MTN Mobile Money, Moov Money et carte bancaire.
      </p>
    </div>
  );
};

export default SupportContributionForm;
