import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  BarChart3,
  Bot,
  Briefcase,
  Compass,
  FileText,
  FolderGit2,
  Globe,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  Trophy,
  User,
  X,
} from 'lucide-react';
import type { AppRoute, UserProfile } from '../types';

interface SidebarLayoutProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onOpenLanding: () => void;
  onSignOut: () => void;
  profile: UserProfile;
  children: ReactNode;
}

const NAV_ITEMS: { id: AppRoute; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'assessment', label: 'Career Assessment', icon: Compass },
  { id: 'roadmap', label: 'Learning Roadmap', icon: Map },
  { id: 'skill-gap', label: 'Skill Gap Analyzer', icon: BarChart3 },
  { id: 'projects', label: 'Project Recommendations', icon: FolderGit2 },
  { id: 'hackathons', label: 'Hackathon Finder', icon: Trophy },
  { id: 'internships', label: 'Internship Finder', icon: Briefcase },
  { id: 'resume-interview', label: 'Resume & Interview Prep', icon: FileText },
  { id: 'assistant', label: 'Career Assistant', icon: Bot },
];

export function SidebarLayout({
  activeRoute,
  onNavigate,
  onOpenLanding,
  onSignOut,
  profile,
  children,
}: SidebarLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const wasMobileOpen = useRef(false);

  const currentTitle =
    activeRoute === 'profile'
      ? 'Student Profile & Goals'
      : NAV_ITEMS.find((n) => n.id === activeRoute)?.label || 'Dashboard';

  useEffect(() => {
    if (mobileOpen) {
      wasMobileOpen.current = true;
      closeButtonRef.current?.focus();
    } else if (wasMobileOpen.current) {
      wasMobileOpen.current = false;
      menuButtonRef.current?.focus();
    }
  }, [mobileOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const handleNavClick = (route: AppRoute) => {
    onNavigate(route);
    setMobileOpen(false);
  };

  const renderSidebarContent = (isMobileDrawer: boolean) => (
    <div className="flex h-full flex-col justify-between bg-[#0B1021] border-r border-slate-700/80 px-4 py-5">
      <div>
        <div className="flex items-center justify-between px-2 mb-6">
          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap cursor-pointer"
          >
            CAREER OS
          </button>
          {isMobileDrawer && (
            <button
              ref={closeButtonRef}
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="lg:hidden rounded-lg p-1.5 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>

        <nav className="space-y-1" aria-label={isMobileDrawer ? 'Mobile Career OS Navigation' : 'Career OS Workspace'}>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-violet-600/25 text-white border border-violet-400/50'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white border border-transparent'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${active ? 'text-violet-300' : 'text-slate-300'}`}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="pt-4 border-t border-slate-700/80 space-y-1.5">
        <button
          type="button"
          aria-current={activeRoute === 'profile' ? 'page' : undefined}
          onClick={() => handleNavClick('profile')}
          className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
            activeRoute === 'profile'
              ? 'bg-violet-600/25 text-white border border-violet-400/50'
              : 'text-slate-200 hover:bg-slate-800/70 border border-transparent'
          }`}
        >
          <User className="h-4 w-4 shrink-0 text-violet-300" aria-hidden="true" />
          <div className="text-left min-w-0">
            <p className="truncate text-sm font-medium text-white">{profile.name}</p>
            <p className="truncate text-xs text-slate-300">{profile.careerGoal}</p>
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenLanding}
          className="w-full flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800/70 hover:text-white transition-colors cursor-pointer"
        >
          <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Overview Landing Page</span>
        </button>

        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-slate-300 hover:bg-rose-950/50 hover:text-rose-200 transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen navy-purple-canvas flex">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Desktop Fixed Sidebar */}
      <aside aria-label="Workspace sidebar" className="hidden lg:block w-[264px] shrink-0 sticky top-0 h-screen">
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          id="mobile-nav-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace Navigation"
          className="fixed inset-0 z-50 lg:hidden flex"
        >
          <div className="w-[272px] h-full">{renderSidebarContent(true)}</div>
          <div
            className="flex-1 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 border-b border-slate-800/80 bg-[#080C18]/95 backdrop-blur-md">
          <div className="flex items-center justify-between gap-4 px-5 sm:px-8 py-3.5">
            <div className="flex items-center gap-3 min-w-0">
              <button
                ref={menuButtonRef}
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                aria-expanded={mobileOpen}
                aria-controls="mobile-nav-drawer"
                className="lg:hidden rounded-lg border border-slate-600 p-2 text-slate-200 hover:text-white cursor-pointer"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
              </button>
              <div className="flex items-center gap-2 text-sm min-w-0">
                <span className="text-slate-300 hidden sm:inline whitespace-nowrap">Career OS</span>
                <span className="text-slate-400 hidden sm:inline" aria-hidden="true">
                  /
                </span>
                <h1 className="font-display font-semibold text-white truncate">{currentTitle}</h1>
              </div>
            </div>

            <div className="flex items-center gap-4 shrink-0">
              <div className="hidden sm:flex items-center gap-2 text-xs text-slate-200 font-mono tabular-nums whitespace-nowrap">
                <span>Readiness</span>
                <span className="font-semibold text-violet-300">{profile.readinessScore}/100</span>
              </div>
              <button
                type="button"
                onClick={() => handleNavClick('assistant')}
                className="rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ask Assistant
              </button>
            </div>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 px-5 sm:px-8 py-7 max-w-[1360px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
