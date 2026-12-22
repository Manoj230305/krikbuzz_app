import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, Moon, Shield, Sun, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { PlayerAvatar } from './PlayerAvatar';

export function Navbar() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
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

  const navItems = [
    { to: '/', label: 'Home' },
    { to: '/match/demo', label: 'Live Match' },
    { to: '/match/demo?section=predictions', label: 'Predictions' },
    { to: '/match/demo?section=leaderboard', label: 'Rankings' },
    { to: '/match/demo?section=chat', label: 'Fan Chat' },
    { to: '/match/demo?section=ask', label: 'Ask AI' },
    { to: '/profile', label: 'Profile' },
  ];

  if (isAdmin) {
    navItems.push({ to: '/admin', label: 'Admin', isAdminLink: true });
  }

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0f2035] text-white border-b border-[#1b314d] dark:bg-[#080d16] dark:border-[#1a2436] transition-colors">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
        {/* Brand (CREX clean flat mark) */}
        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-white text-[#0f2035] font-black text-xs tracking-tight">
            KB
          </span>
          <span className="text-base font-bold tracking-tight text-white">
            KRIKBUZZ
          </span>
        </Link>

        {/* Clean Flat Navigation Links */}
        <nav className="hidden lg:flex items-center gap-1 h-full" aria-label="Main navigation">
          {navItems.map((item) => {
            const active = isNavItemActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`relative flex items-center gap-1.5 h-full px-3.5 text-[13px] transition-colors ${
                  active
                    ? 'font-bold text-white'
                    : 'font-medium text-slate-300 hover:text-white'
                }`}
              >
                {item.isAdminLink && <Shield className="h-3.5 w-3.5 text-amber-300" />}
                <span>{item.label}</span>
                {active && (
                  <span className="absolute inset-x-3 bottom-0 h-[2px] bg-white rounded-t-full" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Top-Right: Theme Toggle + User Profile + Auth */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/15 transition-colors cursor-pointer"
          >
            {isDark ? (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-300" />
                <span className="hidden sm:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-slate-200" />
                <span className="hidden sm:inline">Dark</span>
              </>
            )}
          </button>

          <div className="hidden lg:flex items-center gap-2">
            {isAuthenticated ? (
              <>
                <Link
                  to="/profile"
                  className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 pl-1 pr-3 py-1 hover:bg-white/15 transition-colors"
                >
                  <PlayerAvatar
                    name={user.name}
                    size="xs"
                    ringColor="ring-white/60"
                  />
                  <span className="text-xs font-semibold text-white max-w-[100px] truncate">
                    {user.name}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Logout"
                  className="inline-flex items-center gap-1 rounded-full border border-white/20 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Logout</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-full px-3 py-1.5 text-xs font-medium text-slate-200 hover:text-white transition-colors"
                >
                  Login
                </Link>
                <Link
                  to="/signup"
                  className="rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#0f2035] hover:bg-slate-100 transition-colors"
                >
                  Sign Up
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="lg:hidden rounded-lg border border-white/20 bg-white/10 p-1.5 text-white"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-white/10 bg-[#0c1a2c] dark:bg-[#080d16] px-4 py-3 space-y-1">
          {navItems.map((item) => {
            const active = isNavItemActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={`block rounded-lg px-3 py-2 text-sm font-medium ${
                  active
                    ? 'bg-white text-[#0f2035] font-bold'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <div className="pt-2 mt-2 border-t border-white/10 flex items-center gap-2">
            {isAuthenticated ? (
              <button
                type="button"
                onClick={handleLogout}
                className="w-full rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold text-white"
              >
                Logout ({user.name})
              </button>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center rounded-lg border border-white/25 px-3 py-2 text-sm font-semibold text-white"
                >
                  Login
                </Link>
                <Link
                  to="/signup"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center rounded-lg bg-white px-3 py-2 text-sm font-bold text-[#0f2035]"
                >
                  Sign Up
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
