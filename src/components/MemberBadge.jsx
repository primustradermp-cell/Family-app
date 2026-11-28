import { resolveCreator } from '../lib/members';

const TONE_STYLES = {
  sage: {
    pill: 'border-sage-200/90 bg-sage-50/90 text-sage-600 dark:border-sage-350/30 dark:bg-sage-350/15 dark:text-sage-200',
    avatar: 'bg-sage-400 text-white dark:bg-sage-350 dark:text-charcoal-900',
  },
  terracotta: {
    pill: 'border-terracotta-200/90 bg-terracotta-50/90 text-terracotta-600 dark:border-terracotta-300/35 dark:bg-terracotta-300/15 dark:text-terracotta-200',
    avatar: 'bg-terracotta-400 text-white dark:bg-terracotta-300 dark:text-charcoal-900',
  },
};

export function MemberBadge({
  createdBy,
  membersById,
  currentUser,
  prefix = 'Added by',
  muted = false,
}) {
  const creator = resolveCreator(createdBy, membersById, currentUser);
  if (!creator) return null;

  const tone = TONE_STYLES[creator.tone] || TONE_STYLES.sage;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border py-0.5 pl-1 pr-2.5 text-[11.5px] font-medium leading-none ${
        muted
          ? 'border-cream-300/80 bg-cream-200/60 text-charcoal-400 dark:border-charcoal-750 dark:bg-charcoal-800 dark:text-charcoal-200/75'
          : tone.pill
      }`}
    >
      <span
        aria-hidden="true"
        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${
          muted
            ? 'bg-charcoal-400/25 text-charcoal-500 dark:bg-charcoal-750 dark:text-charcoal-200'
            : tone.avatar
        }`}
      >
        {creator.initial}
      </span>
      <span className="truncate">
        {prefix ? `${prefix} ${creator.name}` : creator.name}
      </span>
    </span>
  );
}
