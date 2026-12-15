import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  HelpCircle,
  MinusCircle,
  Percent,
  Target,
  XCircle,
} from 'lucide-react';
import Badge from '../components/Badge.jsx';
import Button from '../components/Button.jsx';
import Card from '../components/Card.jsx';
import Loader from '../components/Loader.jsx';
import Table from '../components/Table.jsx';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import api, { getApiErrorMessage } from '../services/api.js';
import { DashboardErrorBanner, StatCard } from './Dashboard.jsx';

function formatTimeTaken(seconds) {
  const safe = Math.max(0, Number(seconds) || 0);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

const STATUS_BADGE = {
  correct: { variant: 'success', label: 'Correct', icon: CheckCircle2 },
  incorrect: { variant: 'danger', label: 'Incorrect', icon: XCircle },
  unanswered: { variant: 'warning', label: 'Unanswered', icon: MinusCircle },
};

export default function QuizResults() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [result, setResult] = useState(null);
  const [resultsList, setResultsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (id) {
        const { data } = await api.get(`/results/${id}`);
        setResult(data.result || null);
      } else {
        const { data } = await api.get('/results/my');
        setResultsList(data.results || []);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load quiz results.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // List view at /results
  if (!id) {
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
        render: (value) => formatTimeTaken(value),
      },
      {
        key: 'submittedAt',
        header: 'Submitted',
        render: (value) => (value ? new Date(value).toLocaleDateString() : '—'),
      },
    ];

    return (
      <DashboardLayout
        title="My Results"
        subtitle="Review scores, accuracy, and detailed answer summaries for completed quizzes."
        headerActions={
          <Button leftIcon={BookOpen} onClick={() => navigate('/quizzes')}>
            Browse Quiz Library
          </Button>
        }
      >
        {error ? (
          <DashboardErrorBanner message={error} onRetry={fetchData} />
        ) : (
          <Table
            columns={columns}
            data={resultsList}
            keyField="id"
            loading={loading}
            onRowClick={(row) => navigate(`/results/${row.id}`)}
            emptyTitle="No submitted quiz results yet"
            emptyDescription="Complete a quiz from the library to view your evaluated score and answer breakdown."
            emptyAction={
              <Button size="sm" onClick={() => navigate('/quizzes')}>
                Explore Quizzes
              </Button>
            }
          />
        )}
      </DashboardLayout>
    );
  }

  // Single result detail screen at /results/:id
  return (
    <DashboardLayout
      title={result?.quiz?.title ? `Result · ${result.quiz.title}` : 'Quiz Result'}
      subtitle={
        result?.quiz
          ? `${result.quiz.subject} · ${result.quiz.category}`
          : 'Detailed evaluation summary'
      }
      headerActions={
        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="ghost" leftIcon={ArrowLeft} onClick={() => navigate('/results')}>
            All Results
          </Button>
          <Button variant="outline" onClick={() => navigate('/quizzes')}>
            Quiz Library
          </Button>
          <Button onClick={() => navigate('/dashboard')}>Dashboard</Button>
        </div>
      }
    >
      {loading ? (
        <Loader fullScreen size="lg" showLabel label="Loading result summary..." />
      ) : error ? (
        <DashboardErrorBanner message={error} onRetry={fetchData} />
      ) : result ? (
        <>
          {/* Outcome Header Banner */}
          <Card padding="lg">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={result.timedOut ? 'warning' : 'success'} dot>
                    {result.timedOut ? 'Auto-Submitted (Time Expired)' : 'Submitted'}
                  </Badge>
                  <Badge variant="primary" className="capitalize">
                    {result.quiz?.difficulty || 'beginner'}
                  </Badge>
                </div>
                <h2 className="text-2xl font-bold text-slate-900">
                  {result.quiz?.title || 'Quiz Summary'}
                </h2>
                <p className="text-xs text-slate-500">
                  Submitted on{' '}
                  {result.submittedAt
                    ? new Date(result.submittedAt).toLocaleString()
                    : '—'}
                </p>
              </div>

              <div className="rounded-2xl border border-indigo-100 bg-indigo-50/70 px-6 py-4 text-center">
                <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                  Final Score
                </p>
                <p className="mt-1 text-3xl font-extrabold text-indigo-950">
                  {result.obtainedMarks} / {result.totalMarks}
                </p>
              </div>
            </div>
          </Card>

          {/* Primary Metrics */}
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              title="Obtained Marks"
              value={`${result.obtainedMarks} / ${result.totalMarks}`}
              subtitle="Backend-verified score"
              icon={Award}
              accent="indigo"
            />
            <StatCard
              title="Percentage"
              value={`${result.percentage}%`}
              subtitle="Based on total marks"
              icon={Percent}
              accent="violet"
            />
            <StatCard
              title="Accuracy"
              value={`${result.accuracy}%`}
              subtitle="Questions answered correctly"
              icon={Target}
              accent="emerald"
            />
            <StatCard
              title="Time Taken"
              value={formatTimeTaken(result.timeTaken)}
              subtitle={`Out of ${result.quiz?.duration || 0} min`}
              icon={Clock}
              accent="amber"
            />
          </div>

          {/* Question Breakdown Metrics */}
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              title="Total Questions"
              value={result.totalQuestions}
              icon={HelpCircle}
              accent="indigo"
            />
            <StatCard
              title="Correct Answers"
              value={result.correctAnswers}
              icon={CheckCircle2}
              accent="emerald"
            />
            <StatCard
              title="Incorrect Answers"
              value={result.incorrectAnswers}
              icon={XCircle}
              accent="amber"
            />
            <StatCard
              title="Unanswered Questions"
              value={result.unansweredQuestions}
              icon={MinusCircle}
              accent="sky"
            />
          </div>

          {/* Answer Summary */}
          <Card
            title="Answer Summary"
            subtitle="Question-by-question review with your selected options and correct answers"
          >
            <div className="space-y-4">
              {(result.answerSummary || []).map((item) => {
                const badgeConfig = STATUS_BADGE[item.status] || STATUS_BADGE.unanswered;
                return (
                  <div
                    key={item.questionId}
                    className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="primary" size="sm">
                            Q{item.order}
                          </Badge>
                          <Badge
                            variant={badgeConfig.variant}
                            size="sm"
                            icon={badgeConfig.icon}
                          >
                            {badgeConfig.label}
                          </Badge>
                          <Badge variant="default" size="sm">
                            {item.marksAwarded} / {item.marks} marks
                          </Badge>
                        </div>
                        <p className="mt-2.5 text-sm font-semibold text-slate-900">
                          {item.questionText}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 grid gap-2 sm:grid-cols-2">
                      {(item.options || []).map((option, optIdx) => {
                        const isCorrectOpt = option === item.correctAnswer;
                        const isSelectedOpt = option === item.selectedAnswer;

                        let styleClass = 'border-slate-200 bg-white text-slate-700';
                        if (isCorrectOpt) {
                          styleClass =
                            'border-emerald-300 bg-emerald-50 font-semibold text-emerald-900';
                        } else if (isSelectedOpt && !isCorrectOpt) {
                          styleClass =
                            'border-rose-300 bg-rose-50 font-semibold text-rose-900';
                        }

                        return (
                          <div
                            key={`${item.questionId}-opt-${optIdx}`}
                            className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${styleClass}`}
                          >
                            <span>
                              {String.fromCharCode(65 + optIdx)}. {option}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {isSelectedOpt && (
                                <Badge variant={isCorrectOpt ? 'success' : 'danger'} size="sm">
                                  Your Answer
                                </Badge>
                              )}
                              {isCorrectOpt && !isSelectedOpt && (
                                <Badge variant="success" size="sm">
                                  Correct Answer
                                </Badge>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {item.explanation && (
                      <p className="mt-3 rounded-xl border border-indigo-100 bg-indigo-50/60 px-3.5 py-2.5 text-xs text-indigo-950">
                        <span className="font-semibold">Explanation:</span> {item.explanation}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        </>
      ) : null}
    </DashboardLayout>
  );
}
