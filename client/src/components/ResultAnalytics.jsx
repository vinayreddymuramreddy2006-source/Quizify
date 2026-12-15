import {
  Award,
  BarChart3,
  CheckCircle2,
  Eye,
  LineChart as LineChartIcon,
  Target,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import Badge from './Badge.jsx';
import Button from './Button.jsx';
import Card from './Card.jsx';
import EmptyState from './EmptyState.jsx';
import Table from './Table.jsx';

export function formatDuration(seconds) {
  const safe = Math.max(0, Number(seconds) || 0);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

export function AnalyticsSummaryCards({ summary }) {
  const stats = summary || {
    totalAttempts: 0,
    averageScore: 0,
    averagePercentage: 0,
    accuracyPercentage: 0,
    highestPercentage: 0,
    bestSubject: null,
  };

  const items = [
    {
      title: 'Total Attempts',
      value: stats.totalAttempts,
      subtitle: 'Completed quizzes',
      icon: CheckCircle2,
      accent: 'bg-indigo-50 text-indigo-600',
    },
    {
      title: 'Average Score',
      value: stats.averageScore,
      subtitle: `${stats.averagePercentage}% avg percentage`,
      icon: Award,
      accent: 'bg-violet-50 text-violet-600',
    },
    {
      title: 'Accuracy Percentage',
      value: `${stats.accuracyPercentage}%`,
      subtitle: `Peak score ${stats.highestPercentage}%`,
      icon: Target,
      accent: 'bg-emerald-50 text-emerald-600',
    },
    {
      title: 'Best Subject',
      value: stats.bestSubject ? stats.bestSubject.subject : '—',
      subtitle: stats.bestSubject
        ? `${stats.bestSubject.averagePercentage}% avg · ${stats.bestSubject.attempts} attempts`
        : 'Attempt a quiz to unlock',
      icon: Trophy,
      accent: 'bg-amber-50 text-amber-600',
    },
  ];

  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Card key={item.title} padding="md" hoverable>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-500">{item.title}</p>
                <p className="mt-2 truncate text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  {item.value}
                </p>
                <p className="mt-1.5 text-xs text-slate-500">{item.subtitle}</p>
              </div>
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${item.accent}`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>
          </Card>
        );
      })}
    </div>
  );
}

function ProgressionTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-lg">
      <p className="font-semibold text-slate-900">{item.quizTitle}</p>
      <p className="text-slate-500">{item.subject}</p>
      <div className="mt-2 space-y-1">
        <p className="text-indigo-600 font-medium">
          Score: {item.score} / {item.totalMarks} ({item.percentage}%)
        </p>
        <p className="text-violet-600 font-medium">Accuracy: {item.accuracy}%</p>
        <p className="text-slate-400">
          {item.submittedAt ? new Date(item.submittedAt).toLocaleDateString() : ''}
        </p>
      </div>
    </div>
  );
}

export function ScoreProgressionChart({ data = [] }) {
  return (
    <Card
      title="Score Progression Over Time"
      subtitle="Chronological score percentage and accuracy across completed quizzes"
    >
      {data.length === 0 ? (
        <EmptyState
          icon={LineChartIcon}
          title="No progression data yet"
          description="Complete quizzes to chart your score progression over time."
          className="border-0 py-8"
        />
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={data}
              margin={{ top: 10, right: 16, left: -12, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 12, fill: '#64748b' }}
                tickLine={false}
                axisLine={{ stroke: '#cbd5e1' }}
              />
              <YAxis
                domain={[0, 100]}
                tick={{ fontSize: 12, fill: '#64748b' }}
                tickLine={false}
                axisLine={{ stroke: '#cbd5e1' }}
                unit="%"
              />
              <Tooltip content={<ProgressionTooltip />} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Line
                type="monotone"
                dataKey="percentage"
                name="Score %"
                stroke="#4f46e5"
                strokeWidth={2.5}
                dot={{ r: 4, fill: '#4f46e5' }}
                activeDot={{ r: 6 }}
              />
              <Line
                type="monotone"
                dataKey="accuracy"
                name="Accuracy %"
                stroke="#7c3aed"
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={{ r: 3.5, fill: '#7c3aed' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

function SubjectTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-lg">
      <p className="font-semibold text-slate-900">{item.subject}</p>
      <p className="text-slate-500">
        {item.attempts} {item.attempts === 1 ? 'attempt' : 'attempts'}
      </p>
      <div className="mt-2 space-y-1">
        <p className="text-indigo-600 font-medium">
          Avg Score: {item.averagePercentage}%
        </p>
        <p className="text-violet-600 font-medium">
          Avg Accuracy: {item.averageAccuracy}%
        </p>
        <p className="text-emerald-600 font-medium">
          Best: {item.bestPercentage}%
        </p>
      </div>
    </div>
  );
}

export function SubjectPerformanceChart({ data = [] }) {
  return (
    <Card
      title="Subject-wise Performance"
      subtitle="Average score percentage and accuracy grouped by subject"
    >
      {data.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No subject performance data yet"
          description="Subject-wise comparisons will appear after completing quizzes."
          className="border-0 py-8"
        />
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              margin={{ top: 10, right: 16, left: -12, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="subject"
                tick={{ fontSize: 12, fill: '#64748b' }}
                tickLine={false}
                axisLine={{ stroke: '#cbd5e1' }}
              />
              <YAxis
                domain={[0, 100]}
                tick={{ fontSize: 12, fill: '#64748b' }}
                tickLine={false}
                axisLine={{ stroke: '#cbd5e1' }}
                unit="%"
              />
              <Tooltip content={<SubjectTooltip />} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar
                dataKey="averagePercentage"
                name="Avg Score %"
                fill="#4f46e5"
                radius={[6, 6, 0, 0]}
                maxBarSize={44}
              />
              <Bar
                dataKey="averageAccuracy"
                name="Avg Accuracy %"
                fill="#8b5cf6"
                radius={[6, 6, 0, 0]}
                maxBarSize={44}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

export function BestSubjectsCard({ subjects = [] }) {
  return (
    <Card
      title="Best-Performing Subjects"
      subtitle="Top subjects ranked by average score and accuracy"
    >
      {subjects.length === 0 ? (
        <EmptyState
          icon={TrendingUp}
          title="No top subjects yet"
          description="Your strongest subjects will be highlighted as you take quizzes."
          className="border-0 py-8"
        />
      ) : (
        <div className="space-y-4">
          {subjects.map((subject, idx) => (
            <div
              key={subject.subject}
              className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Badge variant={idx === 0 ? 'primary' : 'secondary'} size="sm">
                    #{idx + 1}
                  </Badge>
                  <span className="text-sm font-semibold text-slate-900">
                    {subject.subject}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="success" size="sm">
                    {subject.averagePercentage}% avg score
                  </Badge>
                  <span className="text-xs text-slate-500">
                    {subject.attempts} {subject.attempts === 1 ? 'attempt' : 'attempts'}
                  </span>
                </div>
              </div>

              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-600"
                  style={{ width: `${Math.min(100, subject.averagePercentage)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export function RecentActivityTable({
  data = [],
  onViewResult,
  title = 'Recent Quiz Activity',
  subtitle = 'Your latest submitted quiz attempts and scores',
  emptyAction,
}) {
  const columns = [
    { key: 'quizTitle', header: 'Quiz' },
    { key: 'subject', header: 'Subject' },
    {
      key: 'score',
      header: 'Score',
      render: (value, row) => `${value} / ${row.totalMarks}`,
    },
    {
      key: 'percentage',
      header: 'Percentage',
      render: (value) => `${value}%`,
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
      key: 'timeTaken',
      header: 'Time Taken',
      render: (value) => formatDuration(value),
    },
    {
      key: 'submittedAt',
      header: 'Submitted',
      render: (value) => (value ? new Date(value).toLocaleDateString() : '—'),
    },
    {
      key: 'actions',
      header: 'Details',
      align: 'right',
      render: (_, row) => (
        <Button
          size="sm"
          variant="ghost"
          leftIcon={Eye}
          onClick={(e) => {
            e.stopPropagation();
            onViewResult?.(row.id);
          }}
        >
          View
        </Button>
      ),
    },
  ];

  return (
    <Card title={title} subtitle={subtitle}>
      <Table
        columns={columns}
        data={data}
        keyField="id"
        onRowClick={onViewResult ? (row) => onViewResult(row.id) : undefined}
        emptyTitle="No quiz activity yet"
        emptyDescription="Attempt a published quiz to see your recent scores and accuracy here."
        emptyAction={emptyAction}
      />
    </Card>
  );
}
