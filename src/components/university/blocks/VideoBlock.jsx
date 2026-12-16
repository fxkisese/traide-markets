import { ExternalLink, PlayCircle } from 'lucide-react';
import { youtubeId } from '../../../lib/lessonSchema';

/** YouTube embed (privacy-enhanced domain), responsive 16:9, loaded lazily. */
export default function VideoBlock({ block }) {
  const id = youtubeId(block.url);
  if (!id) return <p className="rounded-lg border border-rose-500/30 bg-rose-500/5 p-3 text-xs text-rose-300">This video link is not a YouTube link.</p>;
  const start = Math.max(0, Math.round(Number(block.start) || 0));
  const src = `https://www.youtube-nocookie.com/embed/${id}?rel=0&playsinline=1${start ? `&start=${start}` : ''}`;
  const watch = `https://www.youtube.com/watch?v=${id}${start ? `&t=${start}s` : ''}`;
  return (
    <figure className="space-y-2">
      <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-slate-800 bg-black">
        <iframe
          className="absolute inset-0 h-full w-full"
          src={src}
          title={block.caption || 'Lesson video'}
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      </div>
      <figcaption className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs text-slate-500">
        {block.caption && <span className="flex items-center gap-1.5 text-xs text-slate-400"><PlayCircle className="h-3.5 w-3.5" />{block.caption}</span>}
        <a href={watch} target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex items-center gap-1 font-medium text-blue-400 hover:text-blue-300">
          Open on YouTube <ExternalLink className="h-3 w-3" />
        </a>
      </figcaption>
    </figure>
  );
}
