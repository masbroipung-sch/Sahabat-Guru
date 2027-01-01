import {
  CalendarCheck2,
  Home,
  ListChecks,
  Menu,
  NotebookPen,
} from './icons/SolarIconFamily';
import { ModuleConfig, NavRoute } from '../types';

interface MobileBottomNavProps {
  activeRoute: NavRoute;
  modules: ModuleConfig[];
  onNavigate: (route: NavRoute) => void;
  onOpenMenu: () => void;
}

interface BottomNavItem {
  id: NavRoute | 'menu';
  label: string;
  icon: typeof Home;
  moduleKey?: ModuleConfig['key'];
}

const GURU_BOTTOM_ITEMS: BottomNavItem[] = [
  { id: 'dashboard', label: 'Hari Ini', icon: Home },
  { id: 'persiapan-mengajar', label: 'Persiapan', icon: CalendarCheck2, moduleKey: 'akademik' },
  { id: 'daftar-hadir', label: 'Hadir', icon: ListChecks, moduleKey: 'kesiswaan' },
  { id: 'jurnal-mengajar', label: 'Jurnal', icon: NotebookPen, moduleKey: 'akademik' },
  { id: 'menu', label: 'Menu', icon: Menu },
];

export function MobileBottomNav({
  activeRoute,
  modules,
  onNavigate,
  onOpenMenu,
}: MobileBottomNavProps) {
  const isModuleEnabled = (key?: ModuleConfig['key']) => {
    if (!key) return true;
    const found = modules.find((m) => m.key === key);
    return found ? found.enabled : true;
  };

  const items = GURU_BOTTOM_ITEMS.filter((item) =>
    item.id === 'menu' ? true : isModuleEnabled(item.moduleKey)
  );

  const activeInBar = items.some((item) => item.id === activeRoute);

  return (
    <nav
      aria-label="Navigasi utama mobile"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--acc)]/[0.08] bg-white/82 shadow-[0_-6px_24px_-12px_rgba(15,52,60,0.12)] backdrop-blur-2xl backdrop-saturate-150 dark:border-white/[0.08] dark:bg-[#121C21]/88 dark:shadow-none lg:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div
        className="mx-auto grid h-[60px] max-w-lg items-center px-2"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map((item) => {
          const Icon = item.icon;
          const isMenu = item.id === 'menu';
          const isActive = isMenu ? !activeInBar : activeRoute === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (isMenu) {
                  onOpenMenu();
                } else {
                  onNavigate(item.id as NavRoute);
                }
              }}
              aria-current={!isMenu && isActive ? 'page' : undefined}
              className="group relative flex h-full flex-col items-center justify-center gap-0.5 rounded-xl px-1 transition-all duration-150 active:scale-95"
            >
              <span
                className={`flex h-7 w-11 items-center justify-center rounded-full transition-all duration-150 ${
                  isActive
                    ? 'bg-[var(--acc)]/[0.12] text-[var(--acc)] dark:bg-[var(--acc-dark)]/20 dark:text-[var(--acc-ink-dark)]'
                    : 'text-[#587078] group-hover:bg-[var(--acc)]/[0.07] group-hover:text-[var(--acc)] dark:text-[#98AEB6] dark:group-hover:bg-white/[0.08] dark:group-hover:text-[#EAF2F4]'
                }`}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={isActive ? 2 : 1.65} />
              </span>
              <span
                className={`max-w-full truncate text-[10.5px] leading-tight transition-colors ${
                  isActive
                    ? 'font-semibold text-[var(--acc)] dark:text-[var(--acc-ink-dark)]'
                    : 'font-medium text-[#587078] group-hover:text-[#1B2B31] dark:text-[#98AEB6] dark:group-hover:text-[#EAF2F4]'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
