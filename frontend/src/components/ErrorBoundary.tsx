import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Filet de sécurité d'affichage : si un écran plante à cause de données
 * inattendues (le rapport v4 signalait des écrans blancs entiers sur un
 * compte), l'application affiche un message clair avec un bouton de
 * récupération au lieu d'une page blanche. Le reste de l'application
 * (barre de navigation, autres onglets) continue de fonctionner.
 */
export default class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('SpiritTalk: erreur d\'affichage interceptée', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="text-center py-16 px-6 space-y-4 animate-fade-in">
          <AlertTriangle className="w-10 h-10 text-gold-deep mx-auto" />
          <h3 className="font-serif text-lg font-bold text-emerald-deep dark:text-cream-base">
            Cet écran n'a pas pu s'afficher
          </h3>
          <p className="text-xs text-slate-500 dark:text-cream-base/60 max-w-sm mx-auto leading-relaxed">
            Un souci technique est survenu sur cette page. Vos données sont en sécurité :
            essayez de recharger cet écran, ou changez d'onglet puis revenez.
          </p>
          <button
            onClick={() => this.setState({ hasError: false })}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-medium hover:bg-emerald-deep text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Réessayer</span>
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
