import { useMemo, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';
import Navbar from '../components/Navbar.jsx';
import Sidebar from '../components/Sidebar.jsx';

const ROUTE_LABELS = {
  dashboard: 'Dashboard',
  student: 'Student',
  host: 'Host',
  quizzes: 'Quiz Library',
  create: 'Create Quiz',
  edit: 'Edit Quiz',
  attempt: 'Attempt Quiz',
  results: 'Results',
  history: 'Quiz History',
  performance: 'Performance',
  'question-bank': 'Question Bank',
  leaderboard: 'Leaderboard',
  live: 'Live Competitions',
  profile: 'Profile',
  admin: 'Admin',
  users: 'User Management',
  hosts: 'Host Management',
  stats: 'Platform Statistics',
  settings: 'Settings',
  dev: 'Developer',
  components: 'Component Preview',
};

function buildBreadcrumbs(pathname) {
  const segments = pathname.split('/').filter(Boolean);
  let currentPath = '';

  return segments.map((segment) => {
    currentPath += `/${segment}`;
    const label =
      ROUTE_LABELS[segment] ||
      (/^[a-f0-9]{24}$/i.test(segment)
        ? 'Details'
        : segment
            .replace(/-/g, ' ')
            .replace(/\b\w/g, (char) => char.toUpperCase()));

    return { label, to: currentPath };
  });
}

export default function DashboardLayout({
  children,
  title,
  subtitle,
  breadcrumbs,
  headerActions,
  userRole,
  showSearch = false,
  searchValue = '',
  onSearchChange,
  showSocketStatus = false,
}) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  const resolvedBreadcrumbs = useMemo(
    () => breadcrumbs || buildBreadcrumbs(location.pathname),
    [breadcrumbs, location.pathname]
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        userRole={userRole}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div
        className={`flex min-h-screen flex-col transition-all duration-200 ${
          sidebarCollapsed ? 'lg:pl-20' : 'lg:pl-64'
        }`}
      >
        <Navbar
          onMenuClick={() => setMobileMenuOpen(true)}
          showSearch={showSearch}
          searchValue={searchValue}
          onSearchChange={onSearchChange}
          showSocketStatus={showSocketStatus}
        />

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl space-y-6">
            {/* Breadcrumbs */}
            {resolvedBreadcrumbs.length > 0 && (
              <nav aria-label="Breadcrumb" className="flex items-center overflow-x-auto">
                <ol className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <li>
                    <Link
                      to="/"
                      aria-label="Home"
                      className="inline-flex items-center rounded-md p-1 text-slate-400 transition-colors hover:bg-white hover:text-indigo-600"
                    >
                      <Home className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </li>
                  {resolvedBreadcrumbs.map((crumb, index) => {
                    const isLast = index === resolvedBreadcrumbs.length - 1;
                    return (
                      <li key={crumb.to || crumb.label} className="flex items-center gap-1.5">
                        <ChevronRight className="h-3.5 w-3.5 text-slate-300" aria-hidden="true" />
                        {isLast || !crumb.to ? (
                          <span
                            aria-current={isLast ? 'page' : undefined}
                            className="font-semibold text-slate-700"
                          >
                            {crumb.label}
                          </span>
                        ) : (
                          <Link
                            to={crumb.to}
                            className="transition-colors hover:text-indigo-600"
                          >
                            {crumb.label}
                          </Link>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </nav>
            )}

            {/* Page Header */}
            {(title || subtitle || headerActions) && (
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  {title && (
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                      {title}
                    </h1>
                  )}
                  {subtitle && (
                    <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
                  )}
                </div>

                {headerActions && (
                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    {headerActions}
                  </div>
                )}
              </div>
            )}

            {/* Main Content */}
            <div className="space-y-6">{children || <Outlet />}</div>
          </div>
        </main>
      </div>
    </div>
  );
}
