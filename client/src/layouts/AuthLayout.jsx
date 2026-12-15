import { Link, Outlet } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Sparkles } from 'lucide-react';

const highlights = [
  'Interactive self-paced and live quiz sessions',
  'Instant score breakdowns and question review',
  'Role-aware workspaces for learners and educators',
];

export default function AuthLayout({
  children,
  title,
  subtitle,
  footerText,
  footerLinkLabel,
  footerLinkTo,
}) {
  return (
    <div className="min-h-screen grid bg-slate-50 lg:grid-cols-12">
      {/* Brand Side Panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-700 p-10 text-white lg:col-span-5 lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-white/10 blur-3xl"
        />

        <div className="relative z-10">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white backdrop-blur-xs">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-xl font-bold tracking-tight">QUIZIFY</span>
          </Link>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <h2 className="text-3xl font-bold leading-tight tracking-tight">
            Turn every quiz into measurable learning momentum.
          </h2>
          <p className="text-sm leading-relaxed text-indigo-100">
            Access your personalized learning dashboard, live competition rooms, and curated topic assessments in one workspace.
          </p>

          <ul className="space-y-3 pt-2 text-sm text-indigo-50">
            {highlights.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-violet-200" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative z-10 text-xs text-indigo-200">
          QUIZIFY &middot; Interactive Quiz &amp; Learning Platform
        </p>
      </aside>

      {/* Auth Form Area */}
      <div className="flex flex-col justify-between px-4 py-6 sm:px-8 lg:col-span-7 lg:px-12">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 transition-colors hover:text-indigo-600"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to home</span>
          </Link>

          <Link to="/" className="flex items-center gap-2 lg:hidden">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 text-white">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-base font-bold tracking-tight text-slate-900">
              QUIZIFY
            </span>
          </Link>
        </div>

        <main className="mx-auto my-8 w-full max-w-md">
          <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-8">
            {(title || subtitle) && (
              <div className="mb-6">
                {title && (
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                    {title}
                  </h1>
                )}
                {subtitle && (
                  <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>
                )}
              </div>
            )}

            {children || <Outlet />}

            {footerText && footerLinkLabel && footerLinkTo && (
              <p className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-500">
                {footerText}{' '}
                <Link
                  to={footerLinkTo}
                  className="font-semibold text-indigo-600 transition-colors hover:text-indigo-700"
                >
                  {footerLinkLabel}
                </Link>
              </p>
            )}
          </div>
        </main>

        <div className="text-center text-xs text-slate-400">
          Secure authentication workspace
        </div>
      </div>
    </div>
  );
}
