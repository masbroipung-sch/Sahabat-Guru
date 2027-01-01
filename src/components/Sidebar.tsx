import { useEffect, useMemo, useRef, useState } from 'react';
import { NAV_GROUPS, ROUTE_TITLES } from '../constants/navigation';
import { ModuleConfig, NavRoute, Role, SchoolData } from '../types';
import { AppIcon, BrandWordmark } from './AppIcon';
import { Search, Wand2, X } from './icons/SolarIconFamily';

interface SidebarProps {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  role: Role;
  modules: ModuleConfig[];
  activeSchool?: SchoolData;
  onOpenAi?: () => void;
  aiEnabled?: boolean;
}

export function Sidebar({
  activeRoute,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  role,
  modules,
  onOpenAi,
  aiEnabled = true,
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const desktopSearchInputRef = useRef<HTMLInputElement | null>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement | null>(null);

  const isModuleEnabled = (moduleKey?: string) => {
    if (!moduleKey) return true;
    const found = modules.find((m) => m.key === moduleKey);
    return found ? found.enabled : true;
  };

  const navItems = useMemo(
    () =>
      NAV_GROUPS.flatMap((group) => group.items).filter(
        (item) => item.roles.includes(role) && isModuleEnabled(item.moduleKey)
      ),
    [modules, role]
  );

  const primaryItems = useMemo(
    () => navItems.filter((item) => item.id !== 'profil-sekolah'),
    [navItems]
  );

  const settingsItem = useMemo(
    () => navItems.find((item) => item.id === 'profil-sekolah'),
    [navItems]
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const allowedRoutes = new Set<NavRoute>(
      navItems.flatMap((item) => [item.id, ...(item.aliases || [])])
    );
    return (Object.entries(ROUTE_TITLES) as Array<[NavRoute, { title: string; subtitle: string }]>)
      .filter(
        ([route, info]) =>
          allowedRoutes.has(route) &&
          (info.title.toLowerCase().includes(q) ||
            info.subtitle.toLowerCase().includes(q) ||
            route.toLowerCase().includes(q))
      )
      .slice(0, 8);
  }, [navItems, searchQuery]);

  // Press "/" outside inputs to focus the sidebar search bar
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        target?.isContentEditable
      ) {
        return;
      }
      e.preventDefault();
      if (mobileOpen) {
        mobileSearchInputRef.current?.focus();
        return;
      }
      if (collapsed) {
        onToggleCollapse();
        setTimeout(() => desktopSearchInputRef.current?.focus(), 60);
      } else {
        desktopSearchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [collapsed, mobileOpen, onToggleCollapse]);

  const handleSelectRoute = (route: NavRoute, isMobileDrawer: boolean) => {
    onNavigate(route);
    setSearchQuery('');
    if (isMobileDrawer) onCloseMobile();
  };

  const renderSidebarContent = (isMobileDrawer: boolean) => {
    const isNarrow = collapsed && !isMobileDrawer;
    const isSearching = !isNarrow && searchQuery.trim().length > 0;

    return (
      <div className="flex h-full flex-col bg-[#F7F8F9] text-[#181B1F] dark:bg-[#131B1F] dark:text-[#EAF2F4]">
        {/* Brand Header */}
        <div
          className={`flex shrink-0 items-center ${
            isMobileDrawer
              ? 'min-h-[62px] justify-between px-4 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-2'
              : `pt-5 pb-3.5 ${isNarrow ? 'justify-center px-2' : 'justify-start px-5'}`
          }`}
        >
          <button
            type="button"
            onClick={() => handleSelectRoute('dashboard', isMobileDrawer)}
            className="flex min-w-0 items-center gap-2.5 rounded-[10px] text-left focus:outline-none"
          >
            <AppIcon size="sm" />
            {!isNarrow && <BrandWordmark />}
          </button>

          {isMobileDrawer && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Tutup navigasi"
              className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#1B2B31]/10 bg-white text-[#587078] shadow-2xs transition-colors hover:text-[#181B1F] dark:border-white/12 dark:bg-white/[0.06] dark:text-[#98AEB6] dark:hover:text-white"
            >
              <X className="h-4 w-4" strokeWidth={1.85} />
            </button>
          )}
        </div>

        {/* Clean Recessed Search Bar with "/" Shortcut Badge */}
        <div className={`shrink-0 ${isNarrow ? 'px-3 pb-3' : 'px-4 pb-3'}`}>
          {isNarrow ? (
            <button
              type="button"
              onClick={() => {
                onToggleCollapse();
                setTimeout(() => desktopSearchInputRef.current?.focus(), 60);
              }}
              aria-label="Cari menu"
              title="Cari menu"
              className="mx-auto flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#ECEEF1] text-[#60676E] transition-colors hover:bg-[#E2E5E9] hover:text-[#181B1F] dark:bg-white/[0.06] dark:text-[#96AAB2] dark:hover:bg-white/[0.10] dark:hover:text-white"
            >
              <Search className="h-[17px] w-[17px]" strokeWidth={1.75} />
            </button>
          ) : (
            <div className="flex h-9.5 items-center gap-2 rounded-[10px] border border-transparent bg-[#ECEEF1]/95 px-2.5 transition-colors focus-within:border-[#1B2B31]/15 focus-within:bg-white focus-within:shadow-[0_1px_3px_rgba(15,23,42,0.06)] dark:bg-white/[0.06] dark:focus-within:border-white/15 dark:focus-within:bg-[#1B262C]">
              <Search
                className="h-[16px] w-[16px] shrink-0 text-[#727982] dark:text-[#869BA3]"
                strokeWidth={1.75}
              />
              <input
                ref={isMobileDrawer ? mobileSearchInputRef : desktopSearchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setSearchQuery('');
                    (e.target as HTMLInputElement).blur();
                  } else if (e.key === 'Enter' && searchResults.length > 0) {
                    e.preventDefault();
                    handleSelectRoute(searchResults[0][0], isMobileDrawer);
                  }
                }}
                placeholder="Cari menu"
                aria-label="Cari menu navigasi"
                className="sg-bare-input min-w-0 flex-1 bg-transparent text-[15px] font-medium text-[#181B1F] placeholder:text-[#727982] focus:outline-none dark:text-[#EAF2F4] dark:placeholder:text-[#7C9199]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus pencarian"
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] text-[#727982] hover:bg-black/[0.06] hover:text-[#181B1F] dark:text-[#96AAB2] dark:hover:bg-white/10 dark:hover:text-white"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.85} />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Navigation List (or Instant Menu Search Results) */}
        <nav
          className={`flex-1 overflow-y-auto px-3.5 pb-3 ${
            isMobileDrawer ? 'pb-[calc(1rem+env(safe-area-inset-bottom))]' : ''
          }`}
        >
          {isSearching ? (
            <div className="space-y-1 pt-0.5">
              {searchResults.length === 0 ? (
                <p className="px-3 py-4 text-[14px] text-[#727982] dark:text-[#869BA3]">
                  Menu tidak ditemukan.
                </p>
              ) : (
                searchResults.map(([route, info]) => {
                  const isActive = activeRoute === route;
                  return (
                    <button
                      key={route}
                      type="button"
                      onClick={() => handleSelectRoute(route, isMobileDrawer)}
                      className={`w-full rounded-[10px] px-3 py-2 text-left transition-all duration-150 ${
                        isActive
                          ? 'border border-[#1B2B31]/[0.08] bg-white text-[#181B1F] shadow-[0_1px_3px_rgba(15,23,42,0.06)] dark:border-white/[0.11] dark:bg-[#1E2C32] dark:text-white'
                          : 'border border-transparent text-[#4B525A] hover:bg-black/[0.035] hover:text-[#181B1F] dark:text-[#98AEB6] dark:hover:bg-white/[0.05] dark:hover:text-white'
                      }`}
                    >
                      <p className="truncate text-[15px] font-semibold">{info.title}</p>
                      <p className="truncate text-[13px] text-[#727982] dark:text-[#7C9199]">
                        {info.subtitle}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          ) : (
            <ul className="space-y-0.5">
              {primaryItems.filter((item) => item.id !== 'daftar-nilai' || !primaryItems.some((i) => i.id === 'asesmen')).map((item) => {
                const Icon = item.icon;
                const isActive =
                  activeRoute === item.id || Boolean(item.aliases?.includes(activeRoute)) ||
                  (item.id === 'asesmen' &&
                    primaryItems.some((i) => i.id === 'daftar-nilai' && (i.id === activeRoute || i.aliases?.includes(activeRoute))));

                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectRoute(item.id, isMobileDrawer)}
                      title={isNarrow ? item.label : undefined}
                      aria-current={isActive ? 'page' : undefined}
                      className={`group flex w-full items-center rounded-[10px] text-[15px] transition-all duration-150 ${
                        isNarrow ? 'mx-auto h-10 w-10 justify-center p-0' : 'gap-3 px-3 py-2.5'
                      } ${
                        isActive
                          ? 'border border-[#1B2B31]/[0.08] bg-white font-semibold text-[#181B1F] shadow-[0_1px_3px_rgba(15,23,42,0.06),0_1px_2px_rgba(15,23,42,0.03)] dark:border-white/[0.11] dark:bg-[#1E2C32] dark:text-[#F2F6F8] dark:shadow-[0_2px_8px_rgba(0,0,0,0.28)]'
                          : 'border border-transparent font-medium text-[#5A6169] hover:bg-black/[0.035] hover:text-[#181B1F] dark:text-[#96AAB2] dark:hover:bg-white/[0.05] dark:hover:text-[#EAF2F4]'
                      }`}
                    >
                      <Icon
                        className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                          isActive
                            ? 'text-[#181B1F] dark:text-white'
                            : 'text-[#848B94] group-hover:text-[#181B1F] dark:text-[#768B94] dark:group-hover:text-[#EAF2F4]'
                        }`}
                      />
                      {!isNarrow && <span className="truncate">{item.label}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </nav>

        {/* Bottom Utility Section (Separated by Hairline Divider) */}
        {(settingsItem || (aiEnabled && onOpenAi)) && (
          <div
            className={`shrink-0 border-t border-[#1B2B31]/[0.08] px-3.5 py-3 dark:border-white/[0.08] ${
              isMobileDrawer ? 'pb-[calc(0.9rem+env(safe-area-inset-bottom))]' : ''
            }`}
          >
            <ul className="space-y-0.5">
              {aiEnabled && onOpenAi && (
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      onOpenAi();
                      if (isMobileDrawer) onCloseMobile();
                    }}
                    title={isNarrow ? 'Asisten AI' : undefined}
                    className={`group flex w-full items-center rounded-[10px] border border-transparent text-[15px] font-medium text-[#5A6169] transition-all duration-150 hover:bg-black/[0.035] hover:text-[#181B1F] dark:text-[#96AAB2] dark:hover:bg-white/[0.05] dark:hover:text-[#EAF2F4] ${
                      isNarrow ? 'mx-auto h-10 w-10 justify-center p-0' : 'gap-3 px-3 py-2.5'
                    }`}
                  >
                    <Wand2 className="h-[18px] w-[18px] shrink-0 text-[#848B94] transition-colors group-hover:text-[#181B1F] dark:text-[#768B94] dark:group-hover:text-[#EAF2F4]" />
                    {!isNarrow && <span className="truncate">Asisten AI</span>}
                  </button>
                </li>
              )}

              {settingsItem && (
                <li>
                  {(() => {
                    const SettingsIcon = settingsItem.icon;
                    const isSettingsActive =
                      activeRoute === settingsItem.id ||
                      Boolean(settingsItem.aliases?.includes(activeRoute));

                    return (
                      <button
                        type="button"
                        onClick={() => handleSelectRoute(settingsItem.id, isMobileDrawer)}
                        title={isNarrow ? settingsItem.label : undefined}
                        aria-current={isSettingsActive ? 'page' : undefined}
                        className={`group flex w-full items-center rounded-[10px] text-[15px] transition-all duration-150 ${
                          isNarrow ? 'mx-auto h-10 w-10 justify-center p-0' : 'gap-3 px-3 py-2.5'
                        } ${
                          isSettingsActive
                            ? 'border border-[#1B2B31]/[0.08] bg-white font-semibold text-[#181B1F] shadow-[0_1px_3px_rgba(15,23,42,0.06),0_1px_2px_rgba(15,23,42,0.03)] dark:border-white/[0.11] dark:bg-[#1E2C32] dark:text-[#F2F6F8] dark:shadow-[0_2px_8px_rgba(0,0,0,0.28)]'
                            : 'border border-transparent font-medium text-[#5A6169] hover:bg-black/[0.035] hover:text-[#181B1F] dark:text-[#96AAB2] dark:hover:bg-white/[0.05] dark:hover:text-[#EAF2F4]'
                        }`}
                      >
                        <SettingsIcon
                          className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                            isSettingsActive
                              ? 'text-[#181B1F] dark:text-white'
                              : 'text-[#848B94] group-hover:text-[#181B1F] dark:text-[#768B94] dark:group-hover:text-[#EAF2F4]'
                          }`}
                        />
                        {!isNarrow && <span className="truncate">{settingsItem.label}</span>}
                      </button>
                    );
                  })()}
                </li>
              )}
            </ul>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <aside
        className={`sg-rail hidden h-full shrink-0 border-r border-[#1B2B31]/[0.07] transition-[width] duration-200 dark:border-white/[0.08] lg:block ${
          collapsed ? 'w-[var(--width-sidebar-collapsed)]' : 'w-[236px]'
        }`}
      >
        <div className="h-full overflow-hidden">{renderSidebarContent(false)}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="sg-modal-backdrop absolute inset-0" onClick={onCloseMobile} />
          <aside
            className="sg-rail relative z-10 h-dvh w-[276px] max-w-[85vw] border-r border-[#1B2B31]/[0.08] shadow-2xl dark:border-white/[0.08]"
            style={{ paddingLeft: 'env(safe-area-inset-left)' }}
          >
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
