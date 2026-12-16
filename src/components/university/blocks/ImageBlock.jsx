import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/** Image with caption; tap to view full screen. */
export default function ImageBlock({ block }) {
  const [big, setBig] = useState(false);
  useEffect(() => {
    if (!big) return;
    const h = (e) => { if (e.key === 'Escape') { e.stopPropagation(); setBig(false); } };
    window.addEventListener('keydown', h, true);
    return () => window.removeEventListener('keydown', h, true);
  }, [big]);
  return (
    <figure className="space-y-2">
      <button type="button" onClick={() => setBig(true)} className="block w-full overflow-hidden rounded-xl border border-slate-800 bg-slate-950" aria-label="Enlarge image">
        <img src={block.url} alt={block.alt || block.caption || ''} loading="lazy" className="mx-auto max-h-[420px] w-auto object-contain" />
      </button>
      {block.caption && <figcaption className="text-center text-xs text-slate-500">{block.caption}</figcaption>}
      {big && createPortal(
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/90 p-3" onClick={() => setBig(false)} role="dialog" aria-modal="true">
          <img src={block.url} alt={block.alt || ''} className="max-h-full max-w-full object-contain" />
          <button type="button" className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full bg-white/10 text-white" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>,
        document.body,
      )}
    </figure>
  );
}
