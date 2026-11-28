import { Lock } from 'lucide-react';

/**
 * Application-level Safety Gate paired with Supabase RLS & Storage policies.
 * Verifies authenticated session, Google user ID, and verified household membership
 * before any Memories UI, upload controls, or signed URLs are mounted.
 */
export function AccessGate({ user, household, membership, onBackHome, children }) {
  const isAuthorised = Boolean(
    user?.id &&
      household?.id &&
      membership?.user_id === user.id &&
      membership?.household_id === household.id
  );

  if (!isAuthorised) {
    return (
      <section
        aria-label="Private access required"
        className="mx-auto my-8 max-w-md rounded-card border border-cream-300 bg-cream-50/95 p-7 text-center shadow-card backdrop-blur-sm dark:border-charcoal-750 dark:bg-charcoal-800/95 dark:shadow-card-dark"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-terracotta-100 text-terracotta-600 dark:bg-terracotta-300/20 dark:text-terracotta-200">
          <Lock className="h-5 w-5" />
        </div>
        <h2 className="mt-4 text-[20px] font-semibold text-charcoal-700 dark:text-charcoal-50">
          Private Household Gallery
        </h2>
        <p className="mt-2 text-[14.5px] leading-relaxed text-charcoal-500 dark:text-charcoal-200">
          Memories are accessible only to authorised members of your shared household.
        </p>
        {onBackHome && (
          <button
            type="button"
            onClick={onBackHome}
            className="focus-ring mt-5 inline-flex min-h-[46px] items-center justify-center rounded-full bg-sage-400 px-6 py-2.5 text-[14.5px] font-medium text-white transition-colors hover:bg-sage-500 dark:bg-sage-350 dark:text-charcoal-900"
          >
            Back to Home
          </button>
        )}
      </section>
    );
  }

  return children;
}
