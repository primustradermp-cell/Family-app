import { Home, Images } from 'lucide-react';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: Home, href: '#/' },
  { id: 'memories', label: 'Memories', icon: Images, href: '#/memories' },
];

export function BottomNavigation({ activePage, onNavigate }) {
  return (
    <nav
      aria-label="Primary navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-cream-300/95 bg-cream-50/90 backdrop-blur-md transition-colors duration-200 dark:border-charcoal-750 dark:bg-charcoal-800/90 lg:hidden"
      style={{
        paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
      }}
    >
      <div className="mx-auto grid max-w-md grid-cols-2 gap-2 pt-1.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`focus-ring flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-2xl px-3 py-1.5 text-[12px] font-medium transition-all duration-150 active:scale-[0.97] ${
                isActive
                  ? 'bg-sage-100/95 text-sage-600 dark:bg-sage-350/20 dark:text-sage-200'
                  : 'text-charcoal-400 hover:text-charcoal-700 dark:text-charcoal-200/75 dark:hover:text-charcoal-50'
              }`}
            >
              <Icon
                className="h-[20px] w-[20px]"
                strokeWidth={isActive ? 2.2 : 1.8}
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
