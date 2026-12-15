import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Compass,
  Menu,
  Radio,
  Sparkles,
  Users,
  X,
  Zap,
} from 'lucide-react';
import Badge from '../components/Badge.jsx';
import Card from '../components/Card.jsx';

const features = [
  {
    icon: BookOpen,
    title: 'Curated Quiz Library',
    description:
      'Explore structured topic assessments designed for deeper concept mastery across science, technology, math, and humanities.',
    accent: 'bg-indigo-50 text-indigo-600',
  },
  {
    icon: Radio,
    title: 'Real-Time Live Rooms',
    description:
      'Host synchronous quiz sessions with instant question sync, live participant lobbies, and responsive scoring.',
    accent: 'bg-violet-50 text-violet-600',
  },
  {
    icon: BarChart3,
    title: 'Actionable Insights',
    description:
      'Review accuracy breakdowns, question-level explanations, and historical progress in clean, readable reports.',
    accent: 'bg-indigo-50 text-indigo-600',
  },
  {
    icon: Award,
    title: 'Competitive Leaderboards',
    description:
      'Motivate learners through transparent rankings, milestone badges, and friendly classroom or cohort competitions.',
    accent: 'bg-violet-50 text-violet-600',
  },
];

const workflowSteps = [
  {
    step: '01',
    title: 'Pick or Build a Quiz',
    description:
      'Choose a topic from the growing quiz catalog or author custom multi-choice questions tailored to your curriculum.',
  },
  {
    step: '02',
    title: 'Practice Solo or Go Live',
    description:
      'Attempt self-paced assessments anytime or launch an interactive live lobby for students and study groups.',
  },
  {
    step: '03',
    title: 'Track Mastery Over Time',
    description:
      'Turn every attempt into measurable progress with immediate feedback, clear scores, and ranked leaderboards.',
  },
];

const subjectHighlights = [
  'Computer Science',
  'Mathematics',
  'Data & AI',
  'Physics & Chemistry',
  'Business & Economics',
  'Language Arts',
];

export default function Home() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </span>
            <span className="text-xl font-bold tracking-tight text-slate-900">
              QUIZIFY
            </span>
          </Link>

          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
            <a href="#features" className="transition-colors hover:text-indigo-600">
              Features
            </a>
            <a href="#how-it-works" className="transition-colors hover:text-indigo-600">
              How It Works
            </a>
            <a href="#subjects" className="transition-colors hover:text-indigo-600">
              Subjects
            </a>
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Link
              to="/login"
              className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              Get Started
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-700 transition-colors hover:bg-slate-100 md:hidden"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col gap-3 text-sm font-medium text-slate-700">
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 hover:bg-slate-50 hover:text-indigo-600"
              >
                Features
              </a>
              <a
                href="#how-it-works"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 hover:bg-slate-50 hover:text-indigo-600"
              >
                How It Works
              </a>
              <a
                href="#subjects"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 hover:bg-slate-50 hover:text-indigo-600"
              >
                Subjects
              </a>
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 hover:bg-slate-50 hover:text-indigo-600"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileMenuOpen(false)}
                className="mt-1 inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-slate-200/80 bg-white">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 -top-40 -z-0 flex justify-center overflow-hidden blur-3xl"
          >
            <div className="h-80 w-[44rem] rounded-full bg-gradient-to-tr from-indigo-200/60 via-violet-200/50 to-purple-100/40" />
          </div>

          <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <div className="mb-6 flex justify-center">
                <Badge variant="primary" size="md" icon={Zap}>
                  Interactive Quiz &amp; Learning Platform
                </Badge>
              </div>

              <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
                Master every concept through{' '}
                <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
                  interactive quizzes
                </span>
              </h1>

              <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
                Quizify empowers students, educators, and teams to create engaging assessments,
                host live competitive sessions, and measure learning progress with clarity.
              </p>

              <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
                <a
                  href="#features"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-3.5 text-sm font-semibold text-white shadow-md shadow-indigo-600/20 transition-all hover:from-indigo-700 hover:to-violet-700 sm:w-auto"
                >
                  Explore Capabilities
                  <ArrowRight className="h-4 w-4" />
                </a>
                <a
                  href="#how-it-works"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-semibold text-slate-700 shadow-xs transition-colors hover:border-slate-300 hover:bg-slate-50 sm:w-auto"
                >
                  <Compass className="h-4 w-4 text-indigo-600" />
                  See How It Works
                </a>
              </div>

              <div className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm text-slate-500">
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-indigo-600" />
                  Self-paced &amp; live modes
                </span>
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-violet-600" />
                  Instant feedback &amp; scoring
                </span>
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-indigo-600" />
                  Built for classrooms &amp; cohorts
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              Platform Capabilities
            </span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Designed for focused learning and live engagement
            </h2>
            <p className="mt-4 text-base text-slate-600">
              Everything educators and learners need in a clean, distraction-free workspace.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <Card key={feature.title} hoverable padding="md">
                  <div
                    className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${feature.accent}`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-5 text-lg font-semibold text-slate-900">
                    {feature.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                    {feature.description}
                  </p>
                </Card>
              );
            })}
          </div>
        </section>

        {/* How It Works Section */}
        <section
          id="how-it-works"
          className="border-y border-slate-200/80 bg-white py-16 sm:py-20"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="max-w-2xl">
                <span className="text-xs font-semibold uppercase tracking-wider text-violet-600">
                  Simple Workflow
                </span>
                <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                  From question bank to mastery in three steps
                </h2>
              </div>
              <p className="max-w-md text-sm text-slate-600">
                Built with responsive layouts so learners can join from laptops, tablets, or phones without friction.
              </p>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {workflowSteps.map((item) => (
                <div
                  key={item.step}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-7"
                >
                  <span className="inline-flex h-9 items-center rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-3 text-xs font-bold tracking-wider text-white">
                    STEP {item.step}
                  </span>
                  <h3 className="mt-5 text-lg font-semibold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Subjects Banner */}
        <section id="subjects" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-700 px-6 py-12 text-white shadow-lg sm:px-12 sm:py-14">
            <div className="grid items-center gap-8 lg:grid-cols-2">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-indigo-100">
                  <Users className="h-3.5 w-3.5" />
                  Built for Every Discipline
                </div>
                <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
                  Structured assessments across core subjects
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-indigo-100 sm:text-base">
                  Whether preparing for technical interviews, university exams, or team knowledge checks, Quizify adapts to your learning goals.
                </p>
              </div>

              <div className="flex flex-wrap gap-3 lg:justify-end">
                {subjectHighlights.map((subject) => (
                  <span
                    key={subject}
                    className="rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-medium text-white backdrop-blur-xs"
                  >
                    {subject}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 font-semibold text-slate-800">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            QUIZIFY
          </div>
          <p className="text-center sm:text-right">
            Interactive Quiz &amp; Learning Platform &middot; Built with React, Vite &amp; Tailwind CSS
          </p>
        </div>
      </footer>
    </div>
  );
}
