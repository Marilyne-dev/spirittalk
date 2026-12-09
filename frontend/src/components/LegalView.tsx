import React, { useState } from 'react';
import { X, Shield, FileText, Scale } from 'lucide-react';

export type LegalSection = 'cgu' | 'confidentialite' | 'mentions';

interface LegalViewProps {
  initialSection?: LegalSection;
  onClose?: () => void;
}

const SECTIONS: { key: LegalSection; label: string; icon: React.ReactNode }[] = [
  { key: 'cgu', label: "Conditions d'utilisation", icon: <FileText className="w-4 h-4" /> },
  { key: 'confidentialite', label: 'Confidentialité', icon: <Shield className="w-4 h-4" /> },
  { key: 'mentions', label: 'Mentions légales', icon: <Scale className="w-4 h-4" /> },
];

function Cgu() {
  return (
    <div className="space-y-4 text-sm leading-relaxed text-slate-600 dark:text-cream-base/80">
      <p><strong className="text-emerald-deep dark:text-cream-base">Objet.</strong> SpiritTalk est une application gratuite qui permet de lire la Bible (traduction Bible du Semeur) et le Coran (traduction du Pr Muhammad Hamidullah), de suivre des plans de lecture, d'échanger avec un guide d'intelligence artificielle, de partager des publications avec la communauté et de découvrir des chants sacrés.</p>
      <p><strong className="text-emerald-deep dark:text-cream-base">Compte.</strong> La création d'un compte est gratuite. Vous êtes responsable de la confidentialité de votre mot de passe et des contenus publiés avec votre compte.</p>
      <p><strong className="text-emerald-deep dark:text-cream-base">Conduite.</strong> SpiritTalk est un espace de dialogue respectueux entre croyants de traditions différentes. Sont interdits : les insultes, le harcèlement, les contenus haineux ou trompeurs, et l'usurpation d'identité. Les publications signalées peuvent être retirées.</p>
      <p><strong className="text-emerald-deep dark:text-cream-base">Guide IA.</strong> Les réponses du guide sont générées par une intelligence artificielle à titre d'accompagnement et de réflexion. Elles ne remplacent ni l'étude des textes, ni les conseils d'un responsable religieux ou d'un professionnel.</p>
      <p><strong className="text-emerald-deep dark:text-cream-base">Points d'expérience (XP).</strong> Les points XP sont un encouragement ludique sans aucune valeur monétaire ; ils ne peuvent ni être achetés, ni échangés, ni convertis.</p>
      <p><strong className="text-emerald-deep dark:text-cream-base">Soutien libre.</strong> La page « Aider l'application » permet, si vous le souhaitez, de contribuer librement aux frais d'hébergement. Cette contribution est un don volontaire, sans contrepartie : SpiritTalk reste entièrement gratuit pour tout le monde, don ou pas.</p>
      <p><strong className="text-emerald-deep dark:text-cream-base">Disponibilité.</strong> Le service est fourni « tel quel », sans garantie de disponibilité permanente. Il peut évoluer ou être interrompu à tout moment.</p>
    </div>
  );
}

function Confidentialite() {
  return (
    <div className="space-y-4 text-sm leading-relaxed text-slate-600 dark:text-cream-base/80">
      <p><strong className="text-emerald-deep dark:text-cream-base">Données collectées.</strong> Pour faire fonctionner votre compte, SpiritTalk enregistre : votre nom, votre identifiant, votre adresse e-mail, votre sensibilité religieuse déclarée, ainsi que les contenus que vous créez dans l'application (publications, commentaires, messages privés, notes personnelles, versets favoris, progression de lecture et scores de quiz).</p>
      <p><strong className="text-emerald-deep dark:text-cream-base">Utilisation.</strong> Ces données servent uniquement au fonctionnement de l'application : vous connecter, afficher vos contenus, et permettre les échanges entre membres. Elles ne sont ni vendues, ni cédées à des tiers à des fins publicitaires.</p>
      <p><strong className="text-emerald-deep dark:text-cream-base">Hébergement technique.</strong> L'application et sa base de données sont hébergées par des prestataires techniques (hébergement du site et du serveur). L'envoi des e-mails de compte (bienvenue, réinitialisation de mot de passe) passe par un prestataire d'envoi d'e-mails.</p>
      <p><strong className="text-emerald-deep dark:text-cream-base">Stockage local.</strong> Votre navigateur conserve localement des informations techniques (session, préférences d'affichage, copie de vos contenus pour un affichage rapide). Aucun traqueur publicitaire n'est utilisé.</p>
      <p><strong className="text-emerald-deep dark:text-cream-base">Vos droits.</strong> Vous pouvez demander l'accès à vos données, leur rectification ou la suppression de votre compte en écrivant à l'adresse de contact indiquée dans les mentions légales. La demande est traitée manuellement, dans un délai raisonnable.</p>
      <p><strong className="text-emerald-deep dark:text-cream-base">Sécurité.</strong> Les mots de passe sont stockés sous forme chiffrée (hachage). Malgré tout le soin apporté, aucun système ne peut garantir une sécurité absolue.</p>
    </div>
  );
}

function Mentions() {
  return (
    <div className="space-y-4 text-sm leading-relaxed text-slate-600 dark:text-cream-base/80">
      <p><strong className="text-emerald-deep dark:text-cream-base">Éditeur.</strong> SpiritTalk est une application gratuite, créée et maintenue par une développeuse indépendante au Bénin.</p>
      <p><strong className="text-emerald-deep dark:text-cream-base">Contact.</strong> Pour toute question, signalement ou demande liée à vos données : marilyneaniambossou@gmail.com</p>
      <p><strong className="text-emerald-deep dark:text-cream-base">Hébergement.</strong> Le site est hébergé par Vercel Inc. et le serveur applicatif par Render. Les textes bibliques proviennent de la traduction Bible du Semeur via le service bolls.life ; les textes coraniques de la traduction du Pr Muhammad Hamidullah via le service alquran.cloud.</p>
      <p><strong className="text-emerald-deep dark:text-cream-base">Propriété des contenus.</strong> Les textes sacrés appartiennent à leurs traducteurs et éditeurs respectifs. Les publications des membres restent la propriété de leurs auteurs.</p>
    </div>
  );
}

export default function LegalView({ initialSection = 'cgu', onClose }: LegalViewProps) {
  const [section, setSection] = useState<LegalSection>(initialSection);

  return (
    <div className="animate-fade-in max-w-3xl mx-auto">
      <div className="bg-white dark:bg-charcoal-card border border-cream-darker dark:border-charcoal-light/10 rounded-3xl shadow-sm overflow-hidden">
        <div className="p-5 border-b border-cream-darker dark:border-charcoal-light/10 flex items-center justify-between">
          <h2 className="font-serif text-lg font-bold text-emerald-deep dark:text-cream-base">Informations légales</h2>
          {onClose && (
            <button onClick={onClose} className="p-2 rounded-xl hover:bg-cream-darker dark:hover:bg-charcoal-light/20 text-slate-400" aria-label="Fermer">
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="flex gap-2 p-4 pb-0 flex-wrap">
          {SECTIONS.map(({ key, label, icon }) => (
            <button
              key={key}
              onClick={() => setSection(key)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-full border text-[11px] font-bold transition-all active:scale-95 ${
                section === key
                  ? 'bg-gradient-to-br from-emerald-medium to-jewel-teal text-white border-transparent shadow-md'
                  : 'bg-white/70 dark:bg-charcoal-dark/60 text-slate-500 dark:text-cream-base/70 border-cream-darker dark:border-charcoal-light/15 hover:text-emerald-medium'
              }`}
            >
              {icon}
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="p-5 md:p-6 max-h-[65vh] overflow-y-auto">
          {section === 'cgu' && <Cgu />}
          {section === 'confidentialite' && <Confidentialite />}
          {section === 'mentions' && <Mentions />}
          <p className="text-[10px] text-slate-400 mt-6">Dernière mise à jour : décembre 2026.</p>
        </div>
      </div>
    </div>
  );
}
