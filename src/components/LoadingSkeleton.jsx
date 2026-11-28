export function LoadingSkeleton({ message = 'Opening Our Family Hub…' }) {
  return (
    <div className="min-h-screen bg-cream-100 px-4 py-8 dark:bg-charcoal-900 sm:px-6">
      <div className="mx-auto max-w-6xl">
        {/* Header placeholder */}
        <div className="flex items-end justify-between pb-8 pt-2">
          <div className="space-y-2.5">
            <div className="h-8 w-52 animate-pulse rounded-xl bg-cream-300/80 dark:bg-charcoal-800" />
            <div className="h-4 w-64 animate-pulse rounded-lg bg-cream-200 dark:bg-charcoal-800/70" />
          </div>
          <div className="h-8 w-24 animate-pulse rounded-full bg-cream-200 dark:bg-charcoal-800" />
        </div>

        {/* Cards placeholder */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-card border border-cream-300/80 bg-white p-6 shadow-card dark:border-charcoal-700/60 dark:bg-charcoal-800 lg:col-span-7">
            <div className="h-6 w-40 animate-pulse rounded-lg bg-cream-200 dark:bg-charcoal-700/60" />
            <div className="mt-6 grid grid-cols-7 gap-2">
              {Array.from({ length: 28 }).map((_, i) => (
                <div
                  key={i}
                  className="h-11 animate-pulse rounded-xl bg-cream-100 dark:bg-charcoal-850"
                />
              ))}
            </div>
          </div>

          <div className="rounded-card border border-cream-300/80 bg-white p-6 shadow-card dark:border-charcoal-700/60 dark:bg-charcoal-800 lg:col-span-5">
            <div className="h-6 w-36 animate-pulse rounded-lg bg-cream-200 dark:bg-charcoal-700/60" />
            <div className="mt-5 h-12 animate-pulse rounded-2xl bg-cream-100 dark:bg-charcoal-850" />
            <div className="mt-4 space-y-3">
              <div className="h-16 animate-pulse rounded-2xl bg-cream-100 dark:bg-charcoal-850" />
              <div className="h-16 animate-pulse rounded-2xl bg-cream-100 dark:bg-charcoal-850" />
              <div className="h-16 animate-pulse rounded-2xl bg-cream-100 dark:bg-charcoal-850" />
            </div>
          </div>
        </div>

        <p className="mt-8 text-center text-xs font-medium text-charcoal-400">
          {message}
        </p>
      </div>
    </div>
  );
}
