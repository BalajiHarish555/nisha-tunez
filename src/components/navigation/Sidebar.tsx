import React, { useState } from 'react';
import { Home, Library, User, Compass, Settings, Search, Clapperboard } from 'lucide-react';
import { cn } from '../../utils/cn';
import { useT } from '../../i18n/useT';

interface NavItemProps {
  icon: React.ElementType;
  label: string;
  active?: boolean;
  onClick?: () => void;
}

const NavItem = ({ icon: Icon, label, active, onClick }: NavItemProps) => (
  <button
    onClick={onClick}
    className={cn(
      "nav-item nav-link sidebar-menu-item flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-300 w-full group",
      active ? "active text-primary bg-white/5" : "text-secondary hover:text-primary hover:bg-white/5"
    )}
  >
    <Icon className={cn("w-5 h-5 transition-transform group-hover:scale-110", active ? "text-primary" : "text-secondary")} />
    <span className="text-sm font-medium">{label}</span>
  </button>
);

export const Sidebar = ({ activePage, setPage }: { activePage: string, setPage: (p: string) => void }) => {
  const [logoOk, setLogoOk] = useState(true);
  const t = useT();
  return (
    <div className="w-64 h-full flex flex-col p-6 bg-base border-r border-border hidden md:flex">
      <div className="sidebar-logo-container flex items-center gap-2 mb-10 px-4">
        {logoOk ? (
          <img
            src="/logo.png"
            alt="Yazh Isai"
            className="w-8 h-8 rounded-lg object-cover"
            onError={() => setLogoOk(false)}
          />
        ) : (
          <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center">
            <div className="w-4 h-4 bg-black rounded-full animate-pulse" />
          </div>
        )}
        <span className="sidebar-brand-name text-xl font-bold tracking-tight">Yazh Isai</span>
      </div>

      <nav className="space-y-1 flex-1">
        <div className="text-xs font-semibold text-secondary uppercase tracking-wider px-4 mb-3">{t('nav_menu')}</div>
        <NavItem icon={Home} label={t('nav_home')} active={activePage === 'home'} onClick={() => setPage('home')} />
        <NavItem icon={Compass} label={t('nav_discover')} active={activePage === 'discover'} onClick={() => setPage('discover')} />
        <NavItem icon={Clapperboard} label={t('nav_reels')} active={activePage === 'reels'} onClick={() => setPage('reels')} />
        <NavItem icon={Library} label={t('nav_library')} active={activePage === 'library'} onClick={() => setPage('library')} />
        <NavItem icon={Search} label={t('nav_search')} active={activePage === 'search'} onClick={() => setPage('search')} />
      </nav>

      <div className="mt-auto space-y-1">
        <NavItem icon={Settings} label={t('nav_settings')} active={activePage === 'settings'} onClick={() => setPage('settings')} />
        <NavItem icon={User} label={t('nav_profile')} active={activePage === 'profile'} onClick={() => setPage('profile')} />
      </div>
    </div>
  );
};

export const BottomNav = ({ activePage, setPage }: { activePage: string, setPage: (p: string) => void }) => {
  const t = useT();
  // Floating tab pill: centered, icon-only tabs with an active pill.
  // Lives in the shrink-0 bottom stack in App (below the mini pill).
  // env(safe-area-inset-bottom) needs viewport-fit=cover in the meta tag;
  // it covers both gesture-nav (small inset) and 3-button-nav (~48px inset).
  const tabs = [
    { id: 'home', label: t('nav_home'), Icon: Home },
    { id: 'discover', label: t('nav_discover'), Icon: Compass },
    { id: 'reels', label: t('nav_reels'), Icon: Clapperboard },
    { id: 'library', label: t('nav_library'), Icon: Library },
    { id: 'search', label: t('nav_search'), Icon: Search },
    { id: 'profile', label: t('nav_profile'), Icon: User },
    { id: 'settings', label: t('nav_settings'), Icon: Settings },
  ] as const;
  return (
    <div
      className="md:hidden flex justify-center px-4 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
    >
      <nav
        aria-label="Primary"
        className="flex items-center gap-0.5 rounded-full bg-surface/90 backdrop-blur-xl border border-border/50 shadow-2xl px-1.5 py-1.5 w-full max-w-[420px] justify-around"
      >
        {tabs.map(({ id, label, Icon }) => {
          const active = activePage === id;
          return (
            <button
              key={id}
              onClick={() => setPage(id)}
              title={label}
              aria-label={label}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'w-12 h-11 rounded-full flex items-center justify-center transition-all duration-200 active:scale-95 min-w-[44px] min-h-[44px]',
                active ? 'bg-white text-black shadow-lg' : 'text-secondary hover:text-primary hover:bg-white/10',
              )}
            >
              <Icon className="w-[21px] h-[21px]" strokeWidth={active ? 2.2 : 1.8} />
            </button>
          );
        })}
      </nav>
    </div>
  );
};
