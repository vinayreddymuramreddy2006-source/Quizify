import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  FilePlus2,
  Layers,
  RefreshCw,
  Target,
  TrendingUp,
  Users,
} from 'lucide-react';
import Badge from '../components/Badge.jsx';
import Button from '../components/Button.jsx';
import Card from '../components/Card.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Loader from '../components/Loader.jsx';
import Table from '../components/Table.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import api, { getApiErrorMessage } from '../services/api.js';

const ACCENT_MAP = {
  indigo: 'bg-indigo-50 text-indigo-600',
  violet: 'bg-violet-50 text-violet-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  sky: 'bg-sky-50 text-sky-600',
};

const DONUT_COLORS = ['#4f46e5', '#7c3aed', '#10b981', '#f59e0b', '#64748b'];

export function StatCard({ title, value, subtitle, icon: Icon, accent = 'indigo' }) {
  return (
    <Card padding="md" hoverable>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            {value}
          </p>
          {subtitle && (
            <p className="mt-1.5 text-xs text-slate-500">{subtitle}</p>
          )}
        </div>
        {Icon && (
          <span
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
              ACCENT_MAP[accent] || ACCENT_MAP.indigo
            }`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
        )}
      </div>
    </Card>
  );
}

export function BarChartCard({
  title,
  subtitle,
  data = [],
  labelKey = 'label',
  valueKey = 'value',
  maxValue,
  valueSuffix = '',
  emptyTitle = 'No chart data yet',
  emptyDescription = 'Data will appear here once activity is recorded.',
}) {
  const computedMax =
    maxValue ??
    Math.max(
      1,
      ...data.map((item) => Number(item[valueKey]) || 0)
    );

  return (
    <Card title={title} subtitle={subtitle}>
      {data.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title={emptyTitle}
          description={emptyDescription}
          className="border-0 py-8"
        />
      ) : (
        <div className="space-y-4">
          <div
            className="flex h-52 items-end gap-3 overflow-x-auto pt-4 pb-2"
            role="img"
            aria-label={`${title} bar chart`}
          >
            {data.map((item, idx) => {
              const rawValue = Number(item[valueKey]) || 0;
              const heightPercent = Math.max(
                rawValue > 0 ? 8 : 2,
                Math.round((rawValue / computedMax) * 100)
              );
              const label = String(item[labelKey] || `Item ${idx + 1}`);

              return (
                <div
                  key={`${label}-${idx}`}
                  className="flex min-w-14 flex-1 flex-col items-center gap-2"
                >
                  <span className="text-xs font-semibold text-slate-700">
                    {rawValue}
                    {valueSuffix}
                  </span>
                  <div className="flex h-36 w-full max-w-12 items-end rounded-xl bg-slate-100 p-1">
                    <div
                      className="w-full rounded-lg bg-gradient-to-t from-indigo-600 to-violet-500 transition-all duration-300"
                      style={{ height: `${heightPercent}%` }}
                      title={`${label}: ${rawValue}${valueSuffix}`}
                    />
                  </div>
                  <span
                    className="w-full truncate text-center text-xs font-medium text-slate-500"
                    title={label}
                  >
                    {label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Card>
  );
}

export function DonutBreakdownCard({
  title,
  subtitle,
  items = [],
  emptyTitle = 'No breakdown data yet',
  emptyDescription = 'Distribution will appear once records exist.',
}) {
  const total = items.reduce((sum, item) => sum + (Number(item.count) || 0), 0);
  const radius = 52;
  const circumference = 2 * Math.PI * radius;

  let cumulativePercent = 0;

  return (
    <Card title={title} subtitle={subtitle}>
      {total === 0 ? (
        <EmptyState
          icon={Layers}
          title={emptyTitle}
          description={emptyDescription}
          className="border-0 py-8"
        />
      ) : (
        <div className="flex flex-col items-center gap-6 sm:flex-row">
          <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
            <svg
              viewBox="0 0 140 140"
              className="h-36 w-36 -rotate-90"
              role="img"
              aria-label={`${title} distribution chart`}
            >
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="#f1f5f9"
                strokeWidth="16"
              />
              {items.map((item, idx) => {
                const count = Number(item.count) || 0;
                if (count === 0) return null;
                const fraction = count / total;
                const dashLength = fraction * circumference;
                const dashOffset = -cumulativePercent * circumference;
                cumulativePercent += fraction;

                return (
                  <circle
                    key={item.label}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke={DONUT_COLORS[idx % DONUT_COLORS.length]}
                    strokeWidth="16"
                    strokeDasharray={`${dashLength} ${circumference}`}
                    strokeDashoffset={dashOffset}
                  />
                );
              })}
            </svg>
            <div className="absolute text-center">
              <p className="text-2xl font-bold text-slate-900">{total}</p>
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                Total
              </p>
            </div>
          </div>

          <ul className="w-full space-y-2.5">
            {items.map((item, idx) => {
              const count = Number(item.count) || 0;
              const pct = total > 0 ? Math.round((count / total) * 100) : 0;
              return (
                <li
                  key={item.label}
                  className="flex items-center justify-between gap-3 text-sm"
                >
                  <span className="flex items-center gap-2 text-slate-600">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{
                        backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length],
                      }}
                      aria-hidden="true"
                    />
                    {item.label}
                  </span>
                  <span className="font-semibold text-slate-900">
                    {count}{' '}
                    <span className="text-xs font-normal text-slate-400">
                      ({pct}%)
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Card>
  );
}

export function DashboardErrorBanner({ message, onRetry }) {
  return (
    <Card padding="md" className="border-rose-200 bg-rose-50/70">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3 text-rose-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold">Could not load dashboard data</p>
            <p className="mt-0.5 text-xs text-rose-600">{message}</p>
          </div>
        </div>
        <Button variant="outline" size="sm" leftIcon={RefreshCw} onClick={onRetry}>
          Retry
        </Button>
      </div>
    </Card>
  );
}

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function StudentDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/results/dashboard/student');
      setData(response.data?.data || null);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load student dashboard.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const stats = data?.stats || {
    totalQuizzesAttempted: 0,
    averageScore: 0,
    accuracyPercentage: 0,
  };
  const recentActivities = data?.recentActivities || [];
  const recommendedQuizzes = data?.recommendedQuizzes || [];
  const subjectProgress = data?.subjectProgress || [];
  const performanceTrend = data?.performanceTrend || [];

  const activityColumns = [
    { key: 'quizTitle', header: 'Quiz' },
    { key: 'subject', header: 'Subject' },
    {
      key: 'score',
      header: 'Score',
      render: (value, row) => `${value} / ${row.totalMarks}`,
    },
    {
      key: 'accuracy',
      header: 'Accuracy',
      render: (value) => (
        <Badge variant={value >= 75 ? 'success' : value >= 50 ? 'warning' : 'danger'}>
          {value}%
        </Badge>
      ),
    },
    {
      key: 'submittedAt',
      header: 'Submitted',
      render: (value) => formatDate(value),
    },
  ];

  return (
    <DashboardLayout
      title={user?.name ? `Welcome back, ${user.name}` : 'Student Dashboard'}
      subtitle="Track your quiz attempts, accuracy, and subject-wise mastery."
      userRole="student"
      headerActions={
        <Button leftIcon={BookOpen} onClick={() => navigate('/quizzes')}>
          Browse Quizzes
        </Button>
      }
    >
      {loading ? (
        <Loader fullScreen size="lg" showLabel label="Loading your learning overview..." />
      ) : error ? (
        <DashboardErrorBanner message={error} onRetry={fetchDashboard} />
      ) : (
        <>
          {/* KPI Metrics */}
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard
              title="Total Quizzes Attempted"
              value={stats.totalQuizzesAttempted}
              subtitle="Completed assessments"
              icon={BookOpen}
              accent="indigo"
            />
            <StatCard
              title="Average Score"
              value={stats.averageScore}
              subtitle="Points per attempt"
              icon={Award}
              accent="violet"
            />
            <StatCard
              title="Accuracy Percentage"
              value={`${stats.accuracyPercentage}%`}
              subtitle="Across all attempts"
              icon={Target}
              accent="emerald"
            />
          </div>

          {/* Performance Chart & Subject Progress */}
          <div className="grid gap-6 lg:grid-cols-2">
            <BarChartCard
              title="Recent Accuracy Trend"
              subtitle="Accuracy across your most recent quiz attempts"
              data={performanceTrend}
              labelKey="label"
              valueKey="accuracy"
              maxValue={100}
              valueSuffix="%"
              emptyTitle="No performance trend yet"
              emptyDescription="Complete a quiz to visualize your accuracy trend."
            />

            <Card
              title="Subject-wise Progress"
              subtitle="Average accuracy and attempts per subject"
            >
              {subjectProgress.length === 0 ? (
                <EmptyState
                  icon={TrendingUp}
                  title="No subject progress yet"
                  description="Your subject-level breakdown will appear after your first quiz."
                  className="border-0 py-8"
                />
              ) : (
                <div className="space-y-4">
                  {subjectProgress.map((item) => (
                    <div key={item.subject} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-semibold text-slate-800">
                          {item.subject}
                        </span>
                        <span className="text-xs text-slate-500">
                          {item.attempts} {item.attempts === 1 ? 'attempt' : 'attempts'} &middot;{' '}
                          <span className="font-semibold text-indigo-600">
                            {item.accuracyPercentage}%
                          </span>
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 transition-all duration-300"
                          style={{ width: `${Math.min(100, item.accuracyPercentage)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* Recent Activities */}
          <Card title="Recent Activities" subtitle="Your latest quiz submissions">
            <Table
              columns={activityColumns}
              data={recentActivities}
              keyField="id"
              emptyTitle="No recent quiz attempts"
              emptyDescription="Start a quiz from the library to see your attempt history here."
              emptyAction={
                <Button size="sm" onClick={() => navigate('/quizzes')}>
                  Explore Quiz Library
                </Button>
              }
            />
          </Card>

          {/* Recommended Quizzes */}
          <Card
            title="Recommended Quizzes"
            subtitle="Published quizzes you haven't attempted yet"
            headerAction={
              <Link
                to="/quizzes"
                className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
              >
                View all
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            }
          >
            {recommendedQuizzes.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title="No new recommendations right now"
                description="Published quizzes that you haven't tried yet will appear here."
                className="border-0 py-8"
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {recommendedQuizzes.map((quiz) => (
                  <Card key={quiz.id} padding="sm" hoverable className="bg-slate-50/50">
                    <div className="flex items-start justify-between gap-2">
                      <Badge variant="primary" size="sm">
                        {quiz.subject}
                      </Badge>
                      <Badge variant="default" size="sm" className="capitalize">
                        {quiz.difficulty}
                      </Badge>
                    </div>
                    <h4 className="mt-3 text-base font-semibold text-slate-900">
                      {quiz.title}
                    </h4>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                      {quiz.description || `Hosted by ${quiz.hostName}`}
                    </p>
                    <div className="mt-4 flex items-center justify-between border-t border-slate-200/70 pt-3 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {quiz.duration} min
                      </span>
                      <span>{quiz.totalMarks} marks</span>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </DashboardLayout>
  );
}

export function HostDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/quizzes/dashboard/host');
      setData(response.data?.data || null);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load host dashboard.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const stats = data?.stats || {
    totalQuizzesCreated: 0,
    publishedQuizzes: 0,
    totalParticipants: 0,
    averageScore: 0,
    averageAccuracy: 0,
  };
  const quizPerformance = data?.quizPerformance || [];
  const publicationBreakdown = data?.publicationBreakdown || [];
  const recentActivities = data?.recentActivities || [];

  return (
    <DashboardLayout
      title={user?.name ? `Welcome back, ${user.name}` : 'Host Dashboard'}
      subtitle="Manage your quizzes, monitor participation, and review learner scores."
      userRole="host"
      headerActions={
        <Button leftIcon={FilePlus2} onClick={() => navigate('/quizzes/create')}>
          Create Quiz
        </Button>
      }
    >
      {loading ? (
        <Loader fullScreen size="lg" showLabel label="Loading host workspace..." />
      ) : error ? (
        <DashboardErrorBanner message={error} onRetry={fetchDashboard} />
      ) : (
        <>
          {/* KPI Metrics */}
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Total Quizzes Created"
              value={stats.totalQuizzesCreated}
              subtitle="Across all statuses"
              icon={BookOpen}
              accent="indigo"
            />
            <StatCard
              title="Published Quizzes"
              value={stats.publishedQuizzes}
              subtitle="Live for students"
              icon={CheckCircle2}
              accent="emerald"
            />
            <StatCard
              title="Total Participants"
              value={stats.totalParticipants}
              subtitle={`${stats.totalAttempts || 0} total attempts`}
              icon={Users}
              accent="violet"
            />
            <StatCard
              title="Average Score"
              value={stats.averageScore}
              subtitle={`${stats.averageAccuracy}% average accuracy`}
              icon={Award}
              accent="amber"
            />
          </div>

          {/* Actual Data Charts */}
          <div className="grid gap-6 lg:grid-cols-2">
            <BarChartCard
              title="Quiz Performance Overview"
              subtitle="Average accuracy per quiz"
              data={quizPerformance}
              labelKey="title"
              valueKey="averageAccuracy"
              maxValue={100}
              valueSuffix="%"
              emptyTitle="No quiz performance data yet"
              emptyDescription="Scores will chart here once participants submit your quizzes."
            />

            <DonutBreakdownCard
              title="Quiz Publication Breakdown"
              subtitle="Distribution by publication status"
              items={publicationBreakdown}
              emptyTitle="No quizzes created yet"
              emptyDescription="Create your first quiz to see status distribution."
            />
          </div>

          {/* Recent Activities */}
          <Card title="Recent Activities" subtitle="Latest participant submissions and quiz updates">
            {recentActivities.length === 0 ? (
              <EmptyState
                icon={Clock}
                title="No recent activity yet"
                description="Participant attempts and quiz updates will appear here."
                action={
                  <Button size="sm" onClick={() => navigate('/quizzes/create')}>
                    Create Your First Quiz
                  </Button>
                }
                className="border-0 py-8"
              />
            ) : (
              <ul className="divide-y divide-slate-100">
                {recentActivities.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-col justify-between gap-2 py-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {item.subject} &middot; {formatDate(item.timestamp)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {item.type === 'attempt' ? (
                        <>
                          <Badge variant="primary" size="sm">
                            {item.score} / {item.totalMarks}
                          </Badge>
                          <Badge
                            variant={item.accuracy >= 70 ? 'success' : 'warning'}
                            size="sm"
                          >
                            {item.accuracy}%
                          </Badge>
                        </>
                      ) : (
                        <Badge variant="default" size="sm" className="capitalize">
                          {item.publicationStatus}
                        </Badge>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </DashboardLayout>
  );
}

export default function Dashboard({ forcedRole }) {
  const { user } = useAuth();
  const role = (forcedRole || user?.role || 'student').toLowerCase();

  if (role === 'admin') {
    return <Navigate to="/admin" replace />;
  }

  if (role === 'host') {
    return forcedRole === 'host' ? (
      <HostDashboard />
    ) : (
      <Navigate to="/host/dashboard" replace />
    );
  }

  return <StudentDashboard />;
}
