import { AlertCircle, Check, Info, X } from 'lucide-react';

const STYLE_MAP = {
  success: {
    icon: Check,
    iconWrap: 'bg-sage-100 text-sage-600 dark:bg-sage-500/20 dark:text-sage-300',
    border: 'border-sage-200/90 dark:border-sage-500/30',
  },
  error: {
    icon: AlertCircle,
    iconWrap: 'bg-terracotta-100 text-terracotta-600 dark:bg-terracotta-400/20 dark:text-terracotta-200',
    border: 'border-terracotta-200 dark:border-terracotta-400/35',
  },
  info: {
    icon: Info,
    iconWrap: 'bg-cream-200 text-charcoal-500 dark:bg-charcoal-700 dark:text-charcoal-200',
    border: 'border-cream-300 dark:border-charcoal-700',
  },
};

export function ToastContainer({ toasts, onDismiss }) {
  if (!toasts.length) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed inset-x-4 bottom-5 z-50 flex flex-col items-center gap-2 sm:inset-x-auto sm:bottom-6 sm:right-6 sm:items-end"
    >
      {toasts.map((toast) => {
        const style = STYLE_MAP[toast.type] || STYLE_MAP.info;
        const Icon = style.icon;

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto animate-slide-up flex w-full max-w-sm items-center gap-3 rounded-2xl border bg-white/95 px-4 py-3 text-sm text-charcoal-700 shadow-soft backdrop-blur-md dark:bg-charcoal-800/95 dark:text-charcoal-50 dark:shadow-card-dark ${style.border}`}
          >
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${style.iconWrap}`}
            >
              <Icon className="h-3.5 w-3.5" strokeWidth={2.4} />
            </span>
            <p className="flex-1 font-medium leading-snug">{toast.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="focus-ring -mr-1 rounded-full p-1.5 text-charcoal-400 transition-colors hover:bg-cream-200 hover:text-charcoal-700 dark:hover:bg-charcoal-700 dark:hover:text-charcoal-50"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
