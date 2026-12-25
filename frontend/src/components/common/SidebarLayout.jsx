import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Home as HomeIcon,
  Layers,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Radio,
  Shield,
  Sparkles,
  Sun,
  Target,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useDemo } from '../../context/DemoContext';
import { PlayerAvatar } from './PlayerAvatar';

function CricketBrandLogo() {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 via-indigo-600 to-slate-900 text-white shadow-sm ring-1 ring-blue-500/30">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.6" opacity="0.35" />
          <path
            d="M15.8 5.2L18.8 8.2L10.5 16.5L7.5 13.5L15.8 5.2Z"
            fill="currentColor"
          />
          <path d="M7.5 13.5L5.2 18.8L10.5 16.5" fill="currentColor" opacity="0.75" />
          <circle cx="17.5" cy="16.5" r="2" fill="#fbbf24" />
        </svg>
      </div>
      <div>
        <div className="flex items-center gap-1.5">
          <span className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
            Krikbuzz
          </span>
          <span className="rounded-md bg-blue-600/10 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-blue-700 dark:bg-blue-500/20 dark:text-sky-300">
            Live
          </span>
        </div>
        <span className="block text-[10px] font-medium text-slate-400 dark:text-slate-500">
          Match Centre & AI
        </span>
      </div>
    </div>
  );
}

function ThemeSwitch({ isDark, onToggle }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      onClick={onToggle}
      className="relative inline-flex h-7 w-[52px] sm:h-8 sm:w-[62px] shrink-0 items-center rounded-full border border-[#d6e0f0] bg-[#eef3fb] p-1 transition-colors duration-200 hover:border-blue-400 dark:border-[#253456] dark:bg-[#131d35] dark:hover:border-blue-500/60 cursor-pointer"
    >
      {/* Background icons */}
      <span className="flex w-full items-center justify-between px-1 sm:px-1.5">
        <Sun
          className={`h-3 w-3 sm:h-3.5 sm:w-3.5 transition-opacity duration-200 ${isDark ? 'text-slate-500 opacity-60' : 'text-amber-500 opacity-0'
            }`}
        />
        <Moon
          className={`h-3 w-3 sm:h-3.5 sm:w-3.5 transition-opacity duration-200 ${isDark ? 'text-sky-300 opacity-0' : 'text-slate-400 opacity-70'
            }`}
        />
      </span>

      {/* Sliding thumb */}
      <span
        className={`absolute left-1 flex h-5 w-5 sm:h-6 sm:w-6 items-center justify-center rounded-full shadow-sm transition-all duration-200 ${isDark
          ? 'translate-x-[24px] sm:translate-x-[30px] bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-blue-500/30'
          : 'translate-x-0 bg-white text-amber-500 ring-1 ring-slate-200/80'
          }`}
      >
        {isDark ? <Moon className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> : <Sun className="h-3 w-3 sm:h-3.5 sm:w-3.5" />}
      </span>
    </button>
  );
}

export function SidebarLayout({ children }) {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { demoRunning, demoCompleted } = useDemo();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const isNavItemActive = (to) => {
    const [targetPath, targetSearch] = to.split('?');
    if (location.pathname !== targetPath) return false;
    if (targetSearch) {
      return location.search === `?${targetSearch}`;
    }
    return location.search === '';
  };

  const matchNavItems = [
    { to: '/', label: 'Home', icon: HomeIcon },
    { to: '/match/demo', label: 'Live Match', icon: Radio },
    { to: '/matches', label: 'All Matches', icon: Layers },
    { to: '/match/demo?section=predictions', label: 'Predictions', icon: Target },
    { to: '/match/demo?section=leaderboard', label: 'Leaderboard', icon: Trophy },
    { to: '/match/demo?section=chat', label: 'Fan Chat', icon: MessageSquare },
    { to: '/match/demo?section=ask', label: 'Ask AI', icon: Sparkles },
  ];

  const accountNavItems = [{ to: '/profile', label: 'Profile', icon: User }];
  if (isAdmin) {
    accountNavItems.push({ to: '/admin', label: 'Admin Console', icon: Shield });
  }

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/');
  };

  const renderNavLink = (item) => {
    const Icon = item.icon;
    const active = isNavItemActive(item.to);
    return (
      <Link
        key={item.to}
        to={item.to}
        onClick={() => setMobileOpen(false)}
        className={`group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all ${active
          ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-600/20'
          : 'text-slate-600 hover:bg-slate-100/90 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/[0.06] dark:hover:text-white'
          }`}
      >
        <Icon
          className={`h-4 w-4 shrink-0 transition-colors ${active
            ? 'text-white'
            : 'text-slate-400 group-hover:text-blue-600 dark:text-slate-400 dark:group-hover:text-sky-400'
            }`}
        />
        <span className="truncate">{item.label}</span>
      </Link>
    );
  };

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between px-4 py-5">
      <div>
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="block px-1.5 pb-5 mb-5 border-b border-slate-200/80 dark:border-[#1a2540]"
        >
          <CricketBrandLogo />
        </Link>

        <div className="space-y-5">
          <div>
            <p className="px-3.5 mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
              Match Centre
            </p>
            <nav className="space-y-1" aria-label="Match navigation">
              {matchNavItems.map(renderNavLink)}
            </nav>
          </div>

          <div>
            <p className="px-3.5 mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
              Account
            </p>
            <nav className="space-y-1" aria-label="Account navigation">
              {accountNavItems.map(renderNavLink)}
            </nav>
          </div>
        </div>
      </div>

      {/* Refined Theme-Aware Bottom Card */}
      <div className="mt-6 rounded-2xl border border-blue-200/80 bg-gradient-to-br from-blue-50 via-indigo-50/70 to-white p-4 text-center shadow-xs dark:border-blue-500/20 dark:from-[#16223d] dark:via-[#111b33] dark:to-[#0d1527]">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/20 text-amber-600 dark:text-amber-300 ring-1 ring-amber-400/30">
          <Trophy className="h-5 w-5" />
        </div>
        <p className="mt-2.5 text-[13px] font-extrabold text-slate-900 dark:text-white">
          Predict • Chat • Win
        </p>
        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
          Climb the live match leaderboard
        </p>
        <Link
          to={isAuthenticated ? '/match/demo?section=predictions' : '/signup'}
          onClick={() => setMobileOpen(false)}
          className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-700 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200 transition-colors shadow-xs"
        >
          <span>{isAuthenticated ? 'Predict Now' : 'Join Now'}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-gradient-to-br from-[#eef4fc] via-[#f4f7fc] to-[#eaf1fb] text-slate-900 dark:bg-none dark:bg-[#080d1a] dark:text-slate-100 transition-colors">
      {/* Desktop Fixed Left Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-[#dce6f5] bg-white/95 backdrop-blur-md dark:border-[#18233d] dark:bg-[#0b1120] sticky top-0 h-screen overflow-y-auto">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] bg-white dark:bg-[#0b1120] border-r border-[#dce6f5] dark:border-[#18233d] h-full overflow-y-auto">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-4 z-20 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 sm:h-[60px] items-center justify-between gap-2 border-b border-[#dce6f5] bg-white/95 px-2.5 sm:px-6 backdrop-blur-md dark:border-[#18233d] dark:bg-[#0b1120]/95">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden shrink-0 rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-700 dark:border-[#243252] dark:bg-[#131d33] dark:text-slate-200"
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link
              to="/match/demo"
              className="group inline-flex items-center gap-2 rounded-full sm:border sm:border-slate-200/80 sm:bg-slate-50/80 sm:pl-1.5 sm:pr-3 sm:py-1 hover:border-blue-300 sm:hover:bg-white dark:sm:border-[#1f2c47] dark:sm:bg-[#111a2e]/80 dark:hover:border-blue-500/40 dark:sm:hover:bg-[#142038] transition-all min-w-0"
            >
              {demoCompleted ? (
                <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-amber-500/15 border border-amber-500/30 px-2 sm:px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                  Completed
                </span>
              ) : demoRunning ? (
                <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-emerald-500/15 border border-emerald-500/35 px-2 sm:px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live
                </span>
              ) : (
                <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-slate-200/70 border border-slate-300/70 px-2 sm:px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-600 dark:bg-slate-700/40 dark:border-slate-600/50 dark:text-slate-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                  Paused
                </span>
              )}
              <span className="hidden sm:inline-flex items-center gap-1.5 truncate text-xs font-bold text-slate-800 group-hover:text-blue-700 dark:text-slate-100 dark:group-hover:text-sky-300 transition-colors">
                <span>India vs Australia</span>
                <span className="rounded-md bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-[#1a2642] dark:text-slate-400">
                  T20I
                </span>
              </span>
            </Link>
          </div>

          {/* Top-Right: Theme Switch | User Profile + Auth */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <ThemeSwitch isDark={isDark} onToggle={toggleTheme} />

            <div
              className="hidden sm:block h-5 w-px bg-slate-200 dark:bg-[#1f2c47]"
              aria-hidden="true"
            />

            {isAuthenticated ? (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <Link
                  to="/profile"
                  title={user.name}
                  className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full border border-[#d6e0f0] bg-white p-0.5 min-[430px]:pl-1 min-[430px]:pr-2.5 sm:pr-3 min-[430px]:py-1 hover:border-blue-400 dark:border-[#243252] dark:bg-[#141f36] dark:hover:border-blue-500 transition-colors"
                >
                  <PlayerAvatar
                    name={user.name}
                    size="xs"
                    ringColor={isAdmin ? 'ring-amber-400' : 'ring-blue-500'}
                  />
                  <span className="hidden min-[430px]:inline text-xs font-semibold text-slate-800 dark:text-white max-w-[84px] sm:max-w-[115px] truncate">
                    {user.name}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Logout"
                  title="Sign out"
                  className="inline-flex items-center justify-center rounded-full border border-[#d6e0f0] bg-white h-7 w-7 sm:h-8 sm:w-8 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:border-[#243252] dark:bg-[#141f36] dark:text-slate-400 dark:hover:bg-[#1b2947] dark:hover:text-white transition-colors cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <Link
                  to="/login"
                  className="whitespace-nowrap rounded-full px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#141f36]"
                >
                  Login
                </Link>
                <Link
                  to="/signup"
                  className="whitespace-nowrap rounded-full bg-slate-900 px-3 sm:px-4 py-1.5 text-xs font-bold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200 transition-colors"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 px-3 py-4 pb-20 sm:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
