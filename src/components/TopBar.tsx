import { Bell, ChevronDown, LogOut, Menu, Moon, Search, Sun, Wand2 } from './icons/SolarIconFamily';
import { useMemo, useState } from 'react';
import { getHeaderContext, NAV_GROUPS, ROUTE_TITLES } from '../constants/navigation';
import { NavRoute, NotificationItem, UserProfile } from '../types';
import { AppIcon } from './AppIcon';
import { Avatar } from './Avatar';

export type FontScale = 'normal' | 'lg' | 'xl';

interface TopBarProps {
  activeRoute: NavRoute;
  user: UserProfile;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenMobileNav: () => void;
  onToggleSidebarCollapse?: () => void;
  onOpenAi: () => void;
  aiEnabled: boolean;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onNotificationClick: (notif: NotificationItem) => void;
  onNavigate: (route: NavRoute) => void;
  onResetSession?: () => void;
}

export function TopBar({
  activeRoute,
  user,
  theme,
  onToggleTheme,
  onOpenMobileNav,
  onToggleSidebarCollapse,
  onOpenAi,
  aiEnabled,
  notifications,
  onMarkAllRead,
  onNotificationClick,
  onNavigate,
  onResetSession,
}: TopBarProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const headerContext = getHeaderContext(activeRoute);
  const hasSubTabs = headerContext.subTabs.length > 0;

  const isSubTabActive = (tabId: NavRoute, matches?: NavRoute[]) =>
    matches ? matches.includes(activeRoute) : activeRoute === tabId;

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const routes = Object.entries(ROUTE_TITLES) as Array<[NavRoute, { title: string; subtitle: string }]>;
    const guruItems = new Set(NAV_GROUPS.flatMap((g) => g.items.flatMap((i) => [i.id, ...(i.aliases || [])])));
    return routes
      .filter(
        ([route, info]) =>
          guruItems.has(route) &&
          (info.title.toLowerCase().includes(q) || route.toLowerCase().includes(q))
      )
      .slice(0, 6);
  }, [searchQuery]);

  return (
    <header
      className="sticky top-0 z-30 shrink-0 border-b border-[#1B2B31]/[0.07] bg-white/85 backdrop-blur-2xl backdrop-saturate-150 dark:border-white/[0.08] dark:bg-[#162126]/88"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <div className="flex min-h-[60px] items-center justify-between gap-3 px-3.5 sm:px-6 lg:h-[var(--height-topbar)] lg:pl-2.5 lg:pr-7">
        {/* Left: Mobile Menu + Brand on small screens; soft 3-line toggle snugly left + active section name on desktop */}
        <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden lg:flex-none">
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Buka menu navigasi"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/80 bg-white/75 text-[#334A52] backdrop-blur-md transition-all hover:bg-white hover:text-[var(--acc)] dark:border-white/12 dark:bg-[#162126]/80 dark:text-[#C8DCE2] dark:hover:bg-[#1D2B32] dark:hover:text-[var(--acc-ink-dark)] lg:hidden"
          >
            <Menu className="h-[17px] w-[17px]" strokeWidth={1.75} />
          </button>

          {onToggleSidebarCollapse && (
            <button
              type="button"
              onClick={onToggleSidebarCollapse}
              aria-label="Ringkas atau perluas menu samping"
              title="Ringkas atau perluas menu samping"
              className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#587078] transition-all hover:bg-white/80 hover:text-[var(--acc)] dark:text-[#98AEB6] dark:hover:bg-white/10 dark:hover:text-[var(--acc-ink-dark)] lg:flex"
            >
              <Menu className="h-[18px] w-[18px]" strokeWidth={1.65} />
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            aria-label="Sahabat Guru Beranda"
            className="shrink-0 lg:hidden"
          >
            <AppIcon size="xs" />
          </button>

          <h1 className="truncate whitespace-nowrap text-[14.5px] font-bold tracking-[-0.015em] text-[#1B2B31] dark:text-[#EAF2F4]">
            {headerContext.sectionLabel}
          </h1>
        </div>

        {/* Center: Clean segmented sub-menu tabs for the active left sidebar item (desktop) */}
        <nav
          aria-label={`Sub menu ${headerContext.sectionLabel}`}
          className="hidden min-w-0 flex-1 items-center justify-start overflow-x-auto px-3 lg:flex sg-no-scrollbar"
        >
          {hasSubTabs && (
            <div className="inline-flex w-max items-center gap-0.5 rounded-full bg-slate-200/65 p-1 dark:bg-white/[0.07]">
              {headerContext.subTabs.map((tab) => {
                const isActive = isSubTabActive(tab.id, tab.matches);
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onNavigate(tab.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[12px] leading-none transition-all xl:px-3.5 xl:text-[12.5px] ${
                      isActive
                        ? 'bg-white font-semibold text-[var(--acc)] shadow-xs dark:bg-[#1E2E35] dark:text-[var(--acc-ink-dark)]'
                        : 'font-medium text-[#587078] hover:text-[#1B2B31] dark:text-[#98AEB6] dark:hover:text-[#EAF2F4]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}
        </nav>

      {/* Right: Clean Search Pill (tablet) + Theme Toggle + Notifications + Avatar */}
      <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
        <div className="relative hidden md:block lg:hidden">
          <div className="flex h-9 w-[150px] items-center gap-2 rounded-full border border-white/80 bg-white/70 px-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-md transition-colors focus-within:border-[var(--acc)]/40 dark:border-white/10 dark:bg-[#162126]/75 dark:shadow-none xl:w-[190px] xl:px-3.5">
            <Search className="h-3.5 w-3.5 shrink-0 text-[#587078] dark:text-[#98AEB6]" strokeWidth={1.75} />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 160)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari menu..."
              className="sg-bare-input w-full bg-transparent text-[12.5px] text-[#1B2B31] placeholder:text-[#587078]/80 focus:outline-none dark:text-[#EAF2F4] dark:placeholder:text-[#7D959E]"
            />
          </div>
          {searchFocused && searchResults.length > 0 && (
            <div className="sg-glass-modal absolute right-0 top-11 z-40 w-60 overflow-hidden rounded-[16px] p-1.5">
              {searchResults.map(([route, info]) => (
                <button
                  key={route}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setSearchQuery('');
                    setSearchFocused(false);
                    onNavigate(route);
                  }}
                  className="block w-full rounded-[10px] px-3 py-2 text-left text-[12.5px] font-medium text-[#1B2B31] hover:bg-[var(--acc)]/10 dark:text-[#EAF2F4] dark:hover:bg-[var(--acc-dark)]/16"
                >
                  {info.title}
                </button>
              ))}
            </div>
          )}
        </div>

        {aiEnabled && (
          <button
            type="button"
            onClick={onOpenAi}
            aria-label="Asisten AI"
            title="Asisten AI"
            className="sg-btn-ai flex h-9 w-9 shrink-0 items-center justify-center lg:hidden"
          >
            <Wand2 className="h-[16px] w-[16px]" strokeWidth={1.7} />
          </button>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap'}
          title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/80 bg-white/75 text-[#587078] backdrop-blur-md transition-colors hover:bg-white hover:text-[var(--acc)] dark:border-white/12 dark:bg-[#162126]/80 dark:text-[#98AEB6] dark:hover:bg-[#1D2B32] dark:hover:text-[var(--acc-dark)]"
        >
          {theme === 'dark' ? (
            <Sun className="h-[16px] w-[16px]" strokeWidth={1.65} />
          ) : (
            <Moon className="h-[16px] w-[16px]" strokeWidth={1.65} />
          )}
        </button>

        {/* Notifications */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((prev) => !prev);
              setProfileOpen(false);
            }}
            aria-label="Notifikasi"
            className="relative flex h-9 w-9 items-center justify-center rounded-full border border-white/80 bg-white/75 text-[#587078] backdrop-blur-md transition-colors hover:bg-white hover:text-[var(--acc)] dark:border-white/12 dark:bg-[#162126]/80 dark:text-[#98AEB6] dark:hover:bg-[#1D2B32] dark:hover:text-[var(--acc-dark)]"
          >
            <Bell className="h-[16px] w-[16px]" strokeWidth={1.65} />
            {unreadCount > 0 && (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-[#121C21]" />
            )}
          </button>

          {notifOpen && (
            <>
              <div className="fixed inset-0 z-20" onClick={() => setNotifOpen(false)} />
              <div className="sg-glass-modal fixed left-3 right-3 top-[calc(60px+env(safe-area-inset-top)+0.4rem)] z-30 overflow-hidden rounded-[18px] sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[340px]">
                <div className="flex items-center justify-between border-b border-[var(--acc)]/10 px-4 py-3 dark:border-white/10">
                  <span className="text-[13.5px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                    Notifikasi
                  </span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={onMarkAllRead}
                      className="text-[12px] font-semibold text-[var(--acc)] hover:underline dark:text-[var(--acc-dark)]"
                    >
                      Tandai dibaca
                    </button>
                  )}
                </div>
                <div className="max-h-72 divide-y divide-[var(--acc)]/10 overflow-y-auto dark:divide-white/10">
                  {notifications.length === 0 ? (
                    <p className="px-4 py-8 text-center text-[13px] text-[#587078] dark:text-[#98AEB6]">
                      Belum ada notifikasi.
                    </p>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          onNotificationClick(n);
                          setNotifOpen(false);
                        }}
                        className={`block w-full px-4 py-3 text-left transition-colors hover:bg-[var(--acc)]/8 dark:hover:bg-white/6 ${
                          n.read ? '' : 'bg-[var(--acc)]/6 dark:bg-[var(--acc-dark)]/10'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-[13px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                            {n.title}
                          </p>
                          <span className="shrink-0 text-[11px] tabular-nums text-[#587078] dark:text-[#98AEB6]">
                            {n.time}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[12px] leading-relaxed text-[#587078] dark:text-[#98AEB6]">
                          {n.detail}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Frosted Profile Pill with User Name */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((prev) => !prev);
              setNotifOpen(false);
            }}
            aria-label="Profil pengguna"
            className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/85 bg-white/75 p-0 text-[#1B2B31] shadow-[0_2px_10px_-4px_rgba(15,52,60,0.12)] backdrop-blur-md transition-colors hover:bg-white dark:border-white/14 dark:bg-[#162126]/80 dark:text-[#EAF2F4] dark:hover:bg-[#1D2B32] sm:w-auto sm:gap-2 sm:pl-1 sm:pr-2.5"
          >
            <Avatar
              src={user.avatarUrl}
              name={user.name}
              size="sm"
              className="!h-full !w-full ring-0 sm:!h-7 sm:!w-7"
            />
            <span className="hidden whitespace-nowrap text-[12.5px] font-semibold tracking-[-0.01em] sm:inline">
              {user.shortName || user.name}
            </span>
            <ChevronDown
              className="hidden h-3.5 w-3.5 shrink-0 text-[#587078] dark:text-[#98AEB6] sm:block"
              strokeWidth={1.9}
            />
          </button>

          {profileOpen && (
            <>
              <div className="fixed inset-0 z-20" onClick={() => setProfileOpen(false)} />
              <div className="sg-glass-modal fixed left-3 right-3 top-[calc(60px+env(safe-area-inset-top)+0.4rem)] z-30 max-h-[calc(100dvh-5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] overflow-y-auto rounded-[18px] p-1.5 sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-64">
                <div className="flex items-center gap-2.5 border-b border-[var(--acc)]/10 px-3 pb-2.5 pt-2 dark:border-white/10">
                  <Avatar src={user.avatarUrl} name={user.name} size="md" />
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                      {user.name}
                    </p>
                    <p className="truncate text-[11.5px] text-[#587078] dark:text-[#98AEB6]">
                      {user.email || user.assignedClass || user.title}
                    </p>
                  </div>
                </div>

                <div className="space-y-0.5 pt-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('profil-sekolah');
                      setProfileOpen(false);
                    }}
                    className="block w-full rounded-[10px] px-3 py-2 text-left text-[13px] font-medium text-[#334A52] transition-colors hover:bg-[var(--acc)]/10 hover:text-[#1B2B31] dark:text-[#C8DCE2] dark:hover:bg-white/8 dark:hover:text-[#EAF2F4]"
                  >
                    Pengaturan &amp; Profil
                  </button>
                  {onResetSession && (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        onResetSession();
                      }}
                      className="mt-1 flex w-full items-center gap-2 rounded-[10px] border-t border-[var(--acc)]/10 px-3 py-2 text-left text-[13px] font-medium text-rose-600 transition-colors hover:bg-rose-500/10 dark:border-white/10 dark:text-rose-400"
                    >
                      <LogOut className="h-3.5 w-3.5" strokeWidth={1.65} />
                      <span>Keluar</span>
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
      </div>

      {/* Mobile / Tablet contextual segmented sub-menu bar */}
      {hasSubTabs && (
        <nav
          aria-label={`Sub menu ${headerContext.sectionLabel}`}
          className="sg-no-scrollbar flex w-full max-w-full flex-nowrap items-center overflow-x-auto scroll-px-3 snap-x snap-proximity border-t border-[var(--acc)]/[0.06] px-3 py-2 dark:border-white/[0.06] sm:px-3.5 lg:hidden"
        >
          <div className="flex w-max flex-nowrap items-center gap-0.5 rounded-full bg-slate-200/70 p-1 dark:bg-white/[0.07] sm:gap-1">
            {headerContext.subTabs.map((tab) => {
              const isActive = isSubTabActive(tab.id, tab.matches);
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onNavigate(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`shrink-0 snap-start whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11.5px] leading-none transition-all sm:px-3.5 sm:text-[12px] ${
                    isActive
                      ? 'bg-white font-semibold text-[var(--acc)] shadow-xs dark:bg-[#1E2E35] dark:text-[var(--acc-ink-dark)]'
                      : 'font-medium text-[#587078] hover:text-[#1B2B31] dark:text-[#98AEB6] dark:hover:text-[#EAF2F4]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          <span aria-hidden="true" className="w-2 shrink-0" />
        </nav>
      )}
    </header>
  );
}
