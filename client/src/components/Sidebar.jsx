import { useEffect } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  Award,
  BarChart3,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Database,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  LogOut,
  PlusCircle,
  Radio,
  Settings,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Trophy,
  UserCircle,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import Badge from './Badge.jsx';

export const SIDEBAR_NAV_BY_ROLE = {
  student: [
    { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
    { label: 'Quiz Library', to: '/quizzes', icon: BookOpen },
    { label: 'Live Lobby', to: '/live', icon: Radio },
    { label: 'Leaderboard', to: '/leaderboard', icon: Trophy },
    { label: 'My Results', to: '/results', icon: Award },
    { label: 'Quiz History', to: '/history', icon: History },
    { label: 'Performance', to: '/performance', icon: TrendingUp },
    { label: 'Profile', to: '/profile', icon: UserCircle },
  ],
  host: [
    { label: 'Dashboard', to: '/host/dashboard', icon: LayoutDashboard },
    { label: 'Create Quiz', to: '/quizzes/create', icon: PlusCircle },
    { label: 'My Quizzes', to: '/quizzes', icon: BookOpen },
    { label: 'Question Bank', to: '/question-bank', icon: Database },
    { label: 'Results', to: '/results', icon: FileSpreadsheet },
    { label: 'Live Competitions', to: '/live', icon: Radio },
    { label: 'Leaderboard', to: '/leaderboard', icon: Trophy },
    { label: 'Profile', to: '/profile', icon: UserCircle },
  ],
  admin: [
    { label: 'Dashboard', to: '/admin', icon: LayoutDashboard },
    { label: 'User Management', to: '/admin/users', icon: Users },
    { label: 'Host Management', to: '/admin/hosts', icon: UserCog },
    { label: 'Quiz Management', to: '/admin/quizzes', icon: ShieldCheck },
    { label: 'Platform Statistics', to: '/admin/stats', icon: BarChart3 },
    { label: 'Settings', to: '/admin/settings', icon: Settings },
  ],
};

const roleBadgeVariant = {
  admin: 'secondary',
  host: 'primary',
  student: 'info',
};

export default function Sidebar({
  userRole,
  collapsed = false,
  onToggleCollapse,
  mobileOpen = false,
  onCloseMobile,
  navigationItems,
}) {
  const { user, logout } = useAuth();
  const effectiveRole = (userRole || user?.role || 'student').toLowerCase();

  const items =
    navigationItems ||
    SIDEBAR_NAV_BY_ROLE[effectiveRole] ||
    SIDEBAR_NAV_BY_ROLE.student;

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onCloseMobile?.();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const renderNavContent = (isMobile = false) => {
    const isCompact = collapsed && !isMobile;

    return (
      <div className="flex h-full flex-col bg-white">
        {/* Brand Header */}
        <div className="flex h-16 items-center justify-between border-b border-slate-200/80 px-4">
          <Link
            to="/"
            onClick={isMobile ? onCloseMobile : undefined}
            className="flex items-center gap-2.5 overflow-hidden"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </span>
            {!isCompact && (
              <span className="text-lg font-bold tracking-tight text-slate-900">
                QUIZIFY
              </span>
            )}
          </Link>

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-indigo-600 cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          ) : (
            onToggleCollapse && (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-expanded={!collapsed}
                className="hidden rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-indigo-600 lg:inline-flex cursor-pointer"
              >
                {collapsed ? (
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            )
          )}
        </div>

        {/* Role indicator */}
        {!isCompact && (
          <div className="border-b border-slate-100 px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Workspace
              </span>
              <Badge
                variant={roleBadgeVariant[effectiveRole] || 'default'}
                size="sm"
                className="capitalize"
              >
                {effectiveRole}
              </Badge>
            </div>
          </div>
        )}

        {/* Navigation Links */}
        <nav aria-label="Sidebar navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/admin' || item.to === '/dashboard' || item.to === '/host/dashboard'}
                onClick={isMobile ? onCloseMobile : undefined}
                title={isCompact ? item.label : undefined}
                aria-label={isCompact ? item.label : undefined}
                className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all focus-visible:outline-2 focus-visible:outline-indigo-600 ${
                    isCompact ? 'justify-center' : ''
                  } ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700 shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`h-5 w-5 shrink-0 ${
                        isActive
                          ? 'text-indigo-600'
                          : 'text-slate-400 group-hover:text-slate-600'
                      }`}
                      aria-hidden="true"
                    />
                    {!isCompact && <span className="truncate">{item.label}</span>}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Footer / User action */}
        <div className="border-t border-slate-200/80 p-3">
          {user && !isCompact && (
            <div className="mb-2 rounded-xl bg-slate-50 px-3 py-2.5">
              <p className="truncate text-sm font-semibold text-slate-800">
                {user.name}
              </p>
              {user.email && (
                <p className="truncate text-xs text-slate-500">{user.email}</p>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              logout();
              if (isMobile) onCloseMobile?.();
            }}
            title={isCompact ? 'Logout' : undefined}
            aria-label="Logout"
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-2 focus-visible:outline-indigo-600 cursor-pointer ${
              isCompact ? 'justify-center' : ''
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!isCompact && <span>Logout</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 hidden border-r border-slate-200/90 bg-white transition-all duration-200 lg:block ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        {renderNavContent(false)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            aria-hidden="true"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] border-r border-slate-200 bg-white shadow-xl">
            {renderNavContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
