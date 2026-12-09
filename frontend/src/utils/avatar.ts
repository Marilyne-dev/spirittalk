// Avatar d'affichage d'un membre.
//
// Deux anciennes photos Unsplash servaient d'avatar par défaut à TOUS
// les comptes (une par religion) : le rapport v4 signalait des
// « avatars identiques pour tous les utilisateurs ». Quand l'avatar
// stocké est vide ou l'une de ces deux photos génériques, on affiche à
// la place les initiales du nom, dans une couleur stable propre à la
// personne — chaque membre devient reconnaissable.

const LEGACY_DEFAULT_AVATARS = [
  'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?q=80&w=200',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=200',
];

const PALETTE = ['1D3557', '759486', 'B08968', '5B7553', '7A6C5D', '476072'];

export function avatarFor(name?: string | null, avatar?: string | null): string {
  if (avatar && !LEGACY_DEFAULT_AVATARS.includes(avatar)) {
    return avatar;
  }
  const n = (name || 'Membre').trim() || 'Membre';
  let hash = 0;
  for (let i = 0; i < n.length; i++) {
    hash = (hash * 31 + n.charCodeAt(i)) >>> 0;
  }
  const bg = PALETTE[hash % PALETTE.length];
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(n)}&background=${bg}&color=fff&size=200`;
}
