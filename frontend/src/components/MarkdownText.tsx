import React from 'react';

// Petit moteur de rendu Markdown, sûr (aucun HTML injecté : tout passe par
// des éléments React) et sans dépendance externe. Il couvre ce que produit
// le guide IA : **gras**, *italique*, `code`, citations « > », listes à
// puces et numérotées, titres # et paragraphes. Avant ce composant, les
// réponses de l'IA affichaient les codes Markdown bruts (**, >, …).

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let i = 0;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const key = `${keyPrefix}-${i++}`;
    if (token.startsWith('**')) {
      parts.push(<strong key={key} className="font-bold">{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('*')) {
      parts.push(<em key={key}>{token.slice(1, -1)}</em>);
    } else {
      parts.push(<code key={key} className="font-mono text-[0.85em] bg-black/5 dark:bg-white/10 rounded px-1">{token.slice(1, -1)}</code>);
    }
    lastIndex = match.index + token.length;
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

export default function MarkdownText({ text }: { text: string }) {
  const blocks = (text || '').replace(/\r\n/g, '\n').split(/\n{2,}/);
  return (
    <>
      {blocks.map((block, bi) => {
        const lines = block.split('\n').filter(l => l.trim() !== '');
        if (lines.length === 0) return null;

        // Citation : toutes les lignes commencent par « > »
        if (lines.every(l => l.trimStart().startsWith('>'))) {
          const inner = lines.map(l => l.trimStart().replace(/^>\s?/, '')).join(' ');
          return (
            <blockquote key={bi} className="border-l-4 border-gold-deep dark:border-gold-bright bg-white/60 dark:bg-charcoal-dark/60 rounded-r-xl px-4 py-3 italic my-2">
              {renderInline(inner, `bq-${bi}`)}
            </blockquote>
          );
        }

        // Liste à puces
        if (lines.every(l => /^\s*[-•*]\s+/.test(l))) {
          return (
            <ul key={bi} className="list-disc pl-5 space-y-1 my-2">
              {lines.map((l, li) => (
                <li key={li}>{renderInline(l.replace(/^\s*[-•*]\s+/, ''), `ul-${bi}-${li}`)}</li>
              ))}
            </ul>
          );
        }

        // Liste numérotée
        if (lines.every(l => /^\s*\d+[.)]\s+/.test(l))) {
          return (
            <ol key={bi} className="list-decimal pl-5 space-y-1 my-2">
              {lines.map((l, li) => (
                <li key={li}>{renderInline(l.replace(/^\s*\d+[.)]\s+/, ''), `ol-${bi}-${li}`)}</li>
              ))}
            </ol>
          );
        }

        // Titre Markdown (#, ##, ###) → paragraphe en gras (hiérarchie douce,
        // pour ne pas modifier le design des bulles de discussion)
        const heading = block.trim().match(/^#{1,4}\s+(.*)$/s);
        if (heading && !block.includes('\n')) {
          return (
            <p key={bi} className="font-bold my-2">
              {renderInline(heading[1], `h-${bi}`)}
            </p>
          );
        }

        return (
          <p key={bi} className="my-2 whitespace-pre-line">
            {renderInline(block.trim(), `p-${bi}`)}
          </p>
        );
      })}
    </>
  );
}
