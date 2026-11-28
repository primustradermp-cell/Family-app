const DOT_MAP = {
  success: 'bg-sage-300',
  error: 'bg-terracotta-300',
  info: 'bg-cream-300/90',
};

export function ToastContainer({ toasts, onDismiss }) {
  if (!toasts.length) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed inset-x-4 z-50 flex justify-center lg:inset-x-auto lg:bottom-5 lg:right-6 lg:justify-end"
      style={{
        bottom: 'max(5.25rem, calc(env(safe-area-inset-bottom) + 4.75rem))',
      }}
    >
      {toasts.map((toast) => {
        const dotClass = DOT_MAP[toast.type] || DOT_MAP.info;

        return (
          <button
            key={toast.id}
            type="button"
            role="status"
            onClick={() => onDismiss(toast.id)}
            aria-label={`${toast.message} — tap to dismiss`}
            className="pointer-events-auto animate-fade-in inline-flex max-w-[260px] items-center gap-2 rounded-full border border-charcoal-600/30 bg-charcoal-700/85 px-3.5 py-1.5 text-[12.5px] font-medium text-cream-50 shadow-sm backdrop-blur-md transition-opacity hover:bg-charcoal-700 dark:border-charcoal-750 dark:bg-charcoal-800/90 dark:text-charcoal-50"
          >
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass}`} />
            <span className="truncate">{toast.message}</span>
          </button>
        );
      })}
    </div>
  );
}
