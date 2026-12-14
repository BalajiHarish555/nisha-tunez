import React, { useState } from 'react';
import { Home, Library, User, Compass, Settings, Search, Clapperboard, Menu, X as XIcon, Users } from 'lucide-react';
import { cn } from '../../utils/cn';
import { useT } from '../../i18n/useT';

interface NavItemProps {
  icon: React.ElementType;
  label: string;
  active?: boolean;
  isOpen: boolean;
  onClick?: () => void;
}

const NavItem = ({ icon: Icon, label, active, isOpen, onClick }: NavItemProps) => (
  <button
    onClick={onClick}
    className={cn(
      "nav-item nav-link sidebar-menu-item flex items-center transition-all duration-300 w-full group relative py-3 rounded-xl overflow-hidden",
      isOpen ? "gap-3 px-4" : "justify-center px-0",
      active ? "active text-white bg-primary/20 font-bold shadow-[0_0_25px_var(--accent,#1db954)]" : "text-secondary hover:text-primary hover:bg-white/5"
    )}
  >
    {active && (
      <span className="absolute left-2 top-1/2 -translate-y-1/2 w-1 h-2.5 rounded-full bg-primary shadow-[0_0_6px_var(--accent,#1db954)]" />
    )}
    <Icon className={cn("w-5 h-5 transition-transform group-hover:scale-110 shrink-0", active ? "text-white drop-shadow-[0_0_12px_var(--accent,#1db954)]" : "text-secondary")} />
    {isOpen && <span className="text-sm font-semibold truncate">{label}</span>}
    {!isOpen && (
      <div className="hidden md:group-hover:block absolute left-full ml-3 px-2.5 py-1 bg-[#1a1a1e] border border-white/10 text-white text-xs rounded-md pointer-events-none whitespace-nowrap z-50 shadow-xl">
        {label}
      </div>
    )}
  </button>
);

export const Sidebar = ({ activePage, setPage }: { activePage: string, setPage: (p: string) => void }) => {
  const [isOpen, setIsOpen] = useState(true);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [logoOk, setLogoOk] = useState(true);
  const t = useT();

  return (
    <>
      <div className="md:hidden fixed top-4 left-4 z-50">
        <button
          onClick={() => setIsMobileOpen(!isMobileOpen)}
          aria-label="Toggle mobile menu"
          className="bg-surface text-primary p-2.5 rounded-xl shadow-xl border border-border/50"
        >
          <Menu className="w-5 h-5" />
        </button>
      </div>

      {isMobileOpen && (
        <div
          onClick={() => setIsMobileOpen(false)}
          className="fixed inset-0 bg-black/60 z-40 md:hidden backdrop-blur-sm"
        />
      )}

      <aside className={cn(
        "fixed md:static inset-y-0 left-0 z-50 bg-base border-r border-border flex flex-col justify-between transition-all duration-300 ease-in-out p-5 select-none",
        isMobileOpen ? "translate-x-0 w-64" : "-translate-x-full md:translate-x-0",
        isOpen ? "md:w-64" : "md:w-20"
      )}>
        <div>
          <div className={cn("flex items-center mb-8", isOpen ? "justify-between px-3 pt-1" : "md:justify-center pt-1")}>
            {isOpen && (
              <div className="flex items-center gap-2 overflow-hidden">
                {logoOk ? (
                  <img
                    src="/logo.png"
                    alt="Nisha Tunez"
                    className="w-8 h-8 rounded-lg object-contain bg-surface shrink-0"
                    onError={() => setLogoOk(false)}
                  />
                ) : (
                  <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center shrink-0">
                    <div className="w-4 h-4 bg-black rounded-full animate-pulse" />
                  </div>
                )}
                <span className="sidebar-brand-name text-xl font-bold tracking-tight shrink-0 whitespace-nowrap text-white relative z-50">Nisha Tunez</span>
              </div>
            )}
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="hidden md:block text-secondary hover:text-primary p-1.5 rounded-lg hover:bg-white/10 transition"
              title={isOpen ? "Collapse Menu" : "Expand Menu"}
              aria-label={isOpen ? "Collapse Menu" : "Expand Menu"}
            >
              {isOpen ? "◀" : "▶"}
            </button>
            <button
              onClick={() => setIsMobileOpen(false)}
              aria-label="Close mobile menu"
              className="md:hidden text-secondary hover:text-primary p-1.5"
            >
              <XIcon className="w-5 h-5" />
            </button>
          </div>

          <nav className="space-y-1">
            {isOpen && <div className="text-xs font-semibold text-secondary uppercase tracking-wider px-4 mb-3">{t('nav_menu')}</div>}
            <NavItem icon={Home} label={t('nav_home')} active={activePage === 'home'} isOpen={isOpen} onClick={() => { setPage('home'); setIsMobileOpen(false); }} />
            <NavItem icon={Compass} label={t('nav_discover')} active={activePage === 'discover'} isOpen={isOpen} onClick={() => { setPage('discover'); setIsMobileOpen(false); }} />
            <NavItem icon={Clapperboard} label={t('nav_reels')} active={activePage === 'reels'} isOpen={isOpen} onClick={() => { setPage('reels'); setIsMobileOpen(false); }} />
            <NavItem icon={Library} label={t('nav_library')} active={activePage === 'library'} isOpen={isOpen} onClick={() => { setPage('library'); setIsMobileOpen(false); }} />
            <NavItem icon={Search} label={t('nav_search')} active={activePage === 'search'} isOpen={isOpen} onClick={() => { setPage('search'); setIsMobileOpen(false); }} />
            <NavItem icon={Users} label="Rooms" active={activePage.startsWith('rooms')} isOpen={isOpen} onClick={() => { setPage('rooms'); setIsMobileOpen(false); }} />
          </nav>
        </div>

        <div className="space-y-1 border-t border-border pt-4">
          <NavItem icon={Settings} label={t('nav_settings')} active={activePage === 'settings'} isOpen={isOpen} onClick={() => { setPage('settings'); setIsMobileOpen(false); }} />
          <NavItem icon={User} label={t('nav_profile')} active={activePage === 'profile'} isOpen={isOpen} onClick={() => { setPage('profile'); setIsMobileOpen(false); }} />
        </div>
      </aside>
    </>
  );
};

export const BottomNav = ({ activePage, setPage }: { activePage: string, setPage: (p: string) => void }) => {
  const t = useT();
  const tabs = [
    { id: 'home', label: t('nav_home'), Icon: Home },
    { id: 'discover', label: t('nav_discover'), Icon: Compass },
    { id: 'reels', label: t('nav_reels'), Icon: Clapperboard },
    { id: 'library', label: t('nav_library'), Icon: Library },
    { id: 'search', label: t('nav_search'), Icon: Search },
    { id: 'rooms', label: 'Rooms', Icon: Users },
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
