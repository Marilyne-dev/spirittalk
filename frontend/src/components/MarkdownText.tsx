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

        // Titre Markdown (#, ##, ###) sur un bloc d'une seule ligne →
        // paragraphe en gras (hiérarchie douce, pour ne pas modifier le
        // design des bulles de discussion)
        const heading = block.trim().match(/^#{1,4}\s+(.*)$/s);
        if (heading && !block.includes('\n')) {
          return (
            <p key={bi} className="font-bold my-2">
              {renderInline(heading[1], `h-${bi}`)}
            </p>
          );
        }

        // Rendu par GROUPES de lignes : le guide IA mélange souvent, dans
        // un même bloc, des phrases normales et des lignes de citation
        // commençant par « > ». L'ancien rendu n'acceptait la citation
        // que si TOUTES les lignes du bloc commençaient par « > » — sinon
        // le « > » restait affiché tel quel devant la citation (résidu
        // signalé par le rapport v4). Chaque groupe de lignes de même
        // nature (citation, puces, numérotée, texte) est rendu séparément.
        const groups: { kind: 'quote' | 'ul' | 'ol' | 'p'; lines: string[] }[] = [];
        for (const line of lines) {
          const kind = line.trimStart().startsWith('>')
            ? 'quote'
            : /^\s*[-•*]\s+/.test(line)
              ? 'ul'
              : /^\s*\d+[.)]\s+/.test(line)
                ? 'ol'
                : 'p';
          const last = groups[groups.length - 1];
          if (last && last.kind === kind) last.lines.push(line);
          else groups.push({ kind, lines: [line] });
        }

        return (
          <div key={bi}>
            {groups.map((group, gi) => {
              if (group.kind === 'quote') {
                const inner = group.lines.map(l => l.trimStart().replace(/^>\s?/, '')).join(' ');
                return (
                  <blockquote key={gi} className="border-l-4 border-gold-deep dark:border-gold-bright bg-white/60 dark:bg-charcoal-dark/60 rounded-r-xl px-4 py-3 italic my-2">
                    {renderInline(inner, `bq-${bi}-${gi}`)}
                  </blockquote>
                );
              }
              if (group.kind === 'ul') {
                return (
                  <ul key={gi} className="list-disc pl-5 space-y-1 my-2">
                    {group.lines.map((l, li) => (
                      <li key={li}>{renderInline(l.replace(/^\s*[-•*]\s+/, ''), `ul-${bi}-${gi}-${li}`)}</li>
                    ))}
                  </ul>
                );
              }
              if (group.kind === 'ol') {
                return (
                  <ol key={gi} className="list-decimal pl-5 space-y-1 my-2">
                    {group.lines.map((l, li) => (
                      <li key={li}>{renderInline(l.replace(/^\s*\d+[.)]\s+/, ''), `ol-${bi}-${gi}-${li}`)}</li>
                    ))}
                  </ol>
                );
              }
              return (
                <p key={gi} className="my-2 whitespace-pre-line">
                  {renderInline(group.lines.join('\n').trim(), `p-${bi}-${gi}`)}
                </p>
              );
            })}
          </div>
        );
      })}
    </>
  );
}
