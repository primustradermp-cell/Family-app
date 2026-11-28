import { Home, Images } from 'lucide-react';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'memories', label: 'Memories', icon: Images },
];

export function BottomNavigation({ activePage, onNavigate }) {
  return (
    <nav
      aria-label="Primary navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-cream-300/95 bg-cream-50/95 backdrop-blur-md transition-colors duration-200 dark:border-charcoal-750 dark:bg-charcoal-800/95 lg:hidden"
      style={{
        paddingBottom: 'max(0.45rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
      }}
    >
      <div className="mx-auto grid max-w-[300px] grid-cols-2 gap-2.5 pt-1.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`focus-ring flex min-h-[42px] items-center justify-center gap-2 rounded-full px-3.5 py-1.5 text-[13px] transition-all duration-150 active:translate-y-0 active:scale-[0.97] ${
                isActive
                  ? 'bg-gradient-to-b from-sage-400 to-sage-500 font-bold text-white shadow-elevated -translate-y-[1px] dark:from-sage-350 dark:to-sage-400 dark:text-charcoal-900 dark:shadow-elevated-dark'
                  : 'border border-cream-300/80 bg-cream-200/65 font-semibold text-charcoal-700 hover:bg-cream-200 dark:border-charcoal-750 dark:bg-charcoal-850/90 dark:text-charcoal-200 dark:hover:text-charcoal-50'
              }`}
            >
              <Icon
                className="h-[17px] w-[17px]"
                strokeWidth={isActive ? 2.5 : 2.1}
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
