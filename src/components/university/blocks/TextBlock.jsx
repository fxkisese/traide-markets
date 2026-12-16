import { Fragment } from 'react';

/**
 * Markdown-lite for lesson text, rendered as React elements (never raw HTML):
 * paragraphs (blank line), "- " / "* " bullets, "1. " numbered lists, **bold**, *italic*,
 * and [links](https://...) (http and https only).
 */
const INLINE = /(\*\*[^*\n]+\*\*|\*[^*\s][^*\n]*\*|_[^_\s][^_\n]*_|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))/g;

export function inline(text, keyBase = 'i') {
  return String(text).split(INLINE).map((part, i) => {
    const key = `${keyBase}-${i}`;
    if (!part) return null;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={key} className="font-semibold text-slate-50">{part.slice(2, -2)}</strong>;
    if (/^\[[^\]]+\]\(https?:\/\/[^\s)]+\)$/.test(part)) {
      const [, label, href] = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
      return <a key={key} href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-blue-400 underline decoration-blue-400/40 underline-offset-2 hover:decoration-blue-400">{label}</a>;
    }
    if ((part.startsWith('*') && part.endsWith('*')) || (part.startsWith('_') && part.endsWith('_'))) return <em key={key}>{part.slice(1, -1)}</em>;
    return <Fragment key={key}>{part}</Fragment>;
  });
}

const BULLET = /^\s*[-*•]\s+/;
const NUMBER = /^\s*\d+[.)]\s+/;

export default function TextBlock({ block }) {
  const paras = String(block.text || '').replace(/\r\n/g, '\n').split(/\n{2,}/).filter((p) => p.trim());
  return (
    <div className="space-y-3 text-[14px] leading-7 text-slate-300">
      {paras.map((p, i) => {
        const lines = p.split('\n').filter((l) => l.trim());
        if (lines.every((l) => BULLET.test(l)) || lines.every((l) => NUMBER.test(l))) {
          const ordered = NUMBER.test(lines[0]);
          const L = ordered ? 'ol' : 'ul';
          return (
            <L key={i} className={ordered ? 'list-decimal space-y-1 pl-5' : 'list-disc space-y-1 pl-5 marker:text-slate-600'}>
              {lines.map((l, j) => <li key={j}>{inline(l.replace(ordered ? NUMBER : BULLET, ''), `${i}-${j}`)}</li>)}
            </L>
          );
        }
        return <p key={i}>{lines.map((l, j) => <Fragment key={j}>{inline(l, `${i}-${j}`)}{j < lines.length - 1 && <br />}</Fragment>)}</p>;
      })}
    </div>
  );
}
