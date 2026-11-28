export function LoadingSkeleton({ message = 'Opening Our Family Hub…' }) {
  return (
    <div className="hub-canvas pt-safe pb-safe px-safe min-h-screen">
      <div className="mx-auto max-w-6xl sm:px-2 lg:px-4">
        <div className="flex items-end justify-between pb-6 pt-2">
          <div className="space-y-2.5">
            <div className="h-8 w-48 animate-pulse rounded-xl bg-cream-300/80 dark:bg-charcoal-800" />
            <div className="h-4 w-56 animate-pulse rounded-lg bg-cream-200 dark:bg-charcoal-800/70" />
          </div>
          <div className="h-9 w-24 animate-pulse rounded-full bg-cream-200 dark:bg-charcoal-800" />
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-7">
          <div className="rounded-card border border-cream-300 bg-cream-50 p-5 shadow-card dark:border-charcoal-750 dark:bg-charcoal-800 lg:col-span-7 sm:p-6">
            <div className="h-6 w-40 animate-pulse rounded-lg bg-cream-200 dark:bg-charcoal-750/60" />
            <div className="mt-5 grid grid-cols-7 gap-2">
              {Array.from({ length: 7 }).map((_, i) => (
                <div
                  key={i}
                  className="h-11 animate-pulse rounded-xl bg-cream-200/60 dark:bg-charcoal-850"
                />
              ))}
            </div>
            <div className="mt-5 space-y-2.5">
              <div className="h-16 animate-pulse rounded-2xl bg-cream-200/60 dark:bg-charcoal-850" />
            </div>
          </div>

          <div className="rounded-card border border-cream-300 bg-cream-50 p-5 shadow-card dark:border-charcoal-750 dark:bg-charcoal-800 lg:col-span-5 sm:p-6">
            <div className="h-6 w-36 animate-pulse rounded-lg bg-cream-200 dark:bg-charcoal-750/60" />
            <div className="mt-4 h-[52px] animate-pulse rounded-2xl bg-cream-200/60 dark:bg-charcoal-850" />
            <div className="mt-4 space-y-2.5">
              <div className="h-16 animate-pulse rounded-2xl bg-cream-200/60 dark:bg-charcoal-850" />
              <div className="h-16 animate-pulse rounded-2xl bg-cream-200/50 dark:bg-charcoal-850" />
            </div>
          </div>
        </div>

        <p className="mt-7 text-center text-[13px] font-medium text-charcoal-400 dark:text-charcoal-200/75">
          {message}
        </p>
      </div>
    </div>
  );
}
