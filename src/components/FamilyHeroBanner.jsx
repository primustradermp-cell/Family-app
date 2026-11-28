import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, Plus } from 'lucide-react';

const SHUFFLE_INTERVAL_MS = 3_000;

function pickNextShuffledIndex(currentIndex, total) {
  if (total <= 1) return 0;
  let next = Math.floor(Math.random() * total);
  if (next === currentIndex) {
    next = (currentIndex + 1) % total;
  }
  return next;
}

export function FamilyHeroBanner({
  photos,
  loading,
  setupRequired,
  isVisible = true,
  onOpenManage,
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartXRef = useRef(null);

  // Keep activeIndex in bounds whenever photos are added or removed
  useEffect(() => {
    if (!photos.length) {
      setActiveIndex(0);
      return;
    }
    setActiveIndex((prev) => (prev >= photos.length ? 0 : prev));
  }, [photos.length]);

  // Shuffle every 3 seconds when visible, 2+ photos exist, and user isn't interacting
  useEffect(() => {
    if (!isVisible || photos.length <= 1 || paused) return;

    const timer = setInterval(() => {
      setActiveIndex((prev) => pickNextShuffledIndex(prev, photos.length));
    }, SHUFFLE_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [isVisible, photos.length, paused]);

  const handleStep = useCallback(
    (delta) => {
      if (photos.length <= 1) return;
      setActiveIndex((prev) => (prev + delta + photos.length) % photos.length);
    },
    [photos.length]
  );

  const handleTouchStart = (e) => {
    touchStartXRef.current = e.touches?.[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e) => {
    if (touchStartXRef.current === null || photos.length <= 1) return;
    const endX = e.changedTouches?.[0]?.clientX ?? touchStartXRef.current;
    const diff = endX - touchStartXRef.current;
    touchStartXRef.current = null;

    if (Math.abs(diff) > 40) {
      handleStep(diff < 0 ? 1 : -1);
    }
  };

  if (loading) {
    return (
      <div className="mb-5 h-[132px] animate-pulse rounded-card border border-cream-300/80 bg-cream-50/75 dark:border-charcoal-750 dark:bg-charcoal-800/75 sm:mb-6" />
    );
  }

  // Welcoming compact empty state when no photos have been added yet
  if (!photos.length) {
    return (
      <section
        aria-label="Family Photos"
        className="mb-5 rounded-card border border-cream-300/95 bg-cream-50/90 px-4 py-4 shadow-card backdrop-blur-sm transition-colors duration-200 dark:border-charcoal-750 dark:bg-charcoal-800/90 dark:shadow-card-dark sm:mb-6 sm:px-6 sm:py-5"
      >
        <div className="flex flex-col items-start justify-between gap-3.5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sage-100 text-sage-600 dark:bg-sage-350/20 dark:text-sage-200">
              <Camera className="h-5 w-5" strokeWidth={1.8} />
            </div>
            <div>
              <h2 className="text-[16px] font-semibold text-charcoal-700 dark:text-charcoal-50">
                Family Moments
              </h2>
              <p className="mt-0.5 text-[13.5px] text-charcoal-400 dark:text-charcoal-200">
                {setupRequired
                  ? 'Run add-family-photos.sql in Supabase once to unlock your private photo banner.'
                  : 'Add photos of the kids — they will gently shuffle here every 3 seconds.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenManage}
            className="focus-ring inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-1.5 rounded-full bg-sage-400 px-4 py-2 text-[14px] font-medium text-white shadow-sm transition-all hover:bg-sage-500 active:scale-[0.98] dark:bg-sage-350 dark:text-charcoal-900 dark:hover:bg-sage-300 sm:w-auto"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            <span>Add Photos</span>
          </button>
        </div>
      </section>
    );
  }

  const currentPhoto = photos[activeIndex] || photos[0];
  const hasBottomContent = Boolean(currentPhoto?.caption) || photos.length > 1;

  return (
    <section aria-label="Family photo banner" className="mb-5 sm:mb-6">
      {/* Subtle "+ Photos" action tucked quietly above the banner */}
      <div className="mb-1.5 flex items-center justify-end px-1">
        <button
          type="button"
          onClick={onOpenManage}
          aria-label="Add or manage family photos"
          className="focus-ring inline-flex min-h-[34px] items-center gap-1 rounded-full px-2.5 py-1 text-[12.5px] font-medium text-charcoal-500/85 transition-colors hover:bg-cream-50/75 hover:text-charcoal-700 active:scale-95 dark:text-charcoal-200/75 dark:hover:bg-charcoal-800/75 dark:hover:text-charcoal-50"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
          <span>Photos</span>
        </button>
      </div>

      <div
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="group relative h-[215px] overflow-hidden rounded-card border border-cream-300/90 bg-charcoal-850 shadow-card dark:border-charcoal-750 dark:shadow-card-dark sm:h-[260px] lg:h-[295px]"
      >
        {/* Crossfading photo stack */}
        {photos.map((photo, index) => {
          const isActive = index === activeIndex;
          return (
            <img
              key={photo.id}
              src={photo.signedUrl}
              alt={photo.caption || 'Family moment'}
              loading={index === 0 ? 'eager' : 'lazy'}
              className={`absolute inset-0 h-full w-full object-cover object-[center_28%] transition-opacity duration-700 ease-in-out ${
                isActive ? 'opacity-100' : 'pointer-events-none opacity-0'
              }`}
            />
          );
        })}

        {/* Soft bottom gradient only when caption or dots are present */}
        {hasBottomContent && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-charcoal-900/55 via-charcoal-900/15 to-transparent"
          />
        )}

        {/* Subtle prev/next arrows on desktop hover when 2+ photos */}
        {photos.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => handleStep(-1)}
              aria-label="Previous photo"
              className="focus-ring absolute left-3 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-charcoal-900/35 text-white opacity-0 backdrop-blur-md transition-all hover:bg-charcoal-900/55 group-hover:opacity-100 sm:inline-flex"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => handleStep(1)}
              aria-label="Next photo"
              className="focus-ring absolute right-3 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-charcoal-900/35 text-white opacity-0 backdrop-blur-md transition-all hover:bg-charcoal-900/55 group-hover:opacity-100 sm:inline-flex"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}

        {/* Optional caption and shuffle dots */}
        {hasBottomContent && (
          <div className="absolute inset-x-4 bottom-3 z-10 flex items-end justify-between gap-3 sm:inset-x-5 sm:bottom-4">
            <div className="min-w-0">
              {currentPhoto?.caption && (
                <p className="truncate text-[14.5px] font-medium text-white drop-shadow-sm sm:text-[15.5px]">
                  {currentPhoto.caption}
                </p>
              )}
            </div>

            {photos.length > 1 && (
              <div
                className="flex shrink-0 items-center gap-1.5"
                role="tablist"
                aria-label="Choose photo"
              >
                {photos.slice(0, 8).map((photo, idx) => {
                  const active = idx === activeIndex;
                  return (
                    <button
                      key={photo.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-label={`View photo ${idx + 1}`}
                      onClick={() => setActiveIndex(idx)}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        active ? 'w-5 bg-white' : 'w-1.5 bg-white/50 hover:bg-white/80'
                      }`}
                    />
                  );
                })}
                {photos.length > 8 && (
                  <span className="ml-0.5 text-[10px] font-medium text-white/80">
                    +{photos.length - 8}
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
