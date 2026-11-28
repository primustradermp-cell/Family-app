import { useState } from 'react';
import { Film, Image as ImageIcon, Play } from 'lucide-react';
import { formatDuration, getFileExtension } from '../../lib/mediaMetadata';

export function MemoryThumbnail({ memory, thumbnailUrl, onSelect }) {
  const [imgFailed, setImgFailed] = useState(false);

  const isVideo = memory.media_type === 'video';
  const durationLabel = isVideo ? formatDuration(memory.duration_seconds) : '';
  const extLabel = getFileExtension(memory.original_filename).toUpperCase();
  const showImage = Boolean(thumbnailUrl) && !imgFailed;

  return (
    <button
      type="button"
      onClick={() => onSelect(memory)}
      aria-label={`${memory.caption || memory.original_filename}${
        isVideo ? ', video' : ', photo'
      }`}
      className="focus-ring group relative aspect-square w-full overflow-hidden rounded-xl border border-cream-300/80 bg-cream-200/70 text-left shadow-sm transition-transform duration-200 active:scale-[0.97] dark:border-charcoal-750 dark:bg-charcoal-850 sm:rounded-2xl"
    >
      {showImage ? (
        <img
          src={thumbnailUrl}
          alt={memory.caption || memory.original_filename}
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 p-2 text-charcoal-400 dark:text-charcoal-200/75">
          {isVideo ? (
            <Film className="h-6 w-6 opacity-80" strokeWidth={1.6} />
          ) : (
            <ImageIcon className="h-6 w-6 opacity-80" strokeWidth={1.6} />
          )}
          {extLabel && (
            <span className="rounded-full bg-cream-300/80 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-charcoal-600 dark:bg-charcoal-750 dark:text-charcoal-200">
              {extLabel}
            </span>
          )}
        </div>
      )}

      {/* Subtle video play badge + duration */}
      {isVideo && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-charcoal-900/60 to-transparent"
          />
          <span
            aria-hidden="true"
            className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 rounded-full bg-charcoal-900/65 px-2 py-0.5 text-[10.5px] font-medium text-white backdrop-blur-sm"
          >
            <Play className="h-2.5 w-2.5 fill-white" />
            {durationLabel && <span>{durationLabel}</span>}
          </span>
        </>
      )}
    </button>
  );
}
