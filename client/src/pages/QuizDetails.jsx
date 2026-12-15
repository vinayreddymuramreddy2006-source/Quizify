import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Edit3,
  HelpCircle,
  Play,
  ShieldAlert,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import Badge from '../components/Badge.jsx';
import Button from '../components/Button.jsx';
import Card from '../components/Card.jsx';
import Loader from '../components/Loader.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import api, { getApiErrorMessage } from '../services/api.js';
import { DashboardErrorBanner, StatCard } from './Dashboard.jsx';
import { QuizParticipantsModal } from './QuizLibrary.jsx';

const DEFAULT_INSTRUCTIONS = [
  'Read each multiple-choice question carefully before selecting your answer.',
  'Each question has four options with one correct answer.',
  'The quiz timer runs continuously once you start the attempt.',
  'Review your selected answers before submitting your attempt.',
];

export default function QuizDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [quiz, setQuiz] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [participantsOpen, setParticipantsOpen] = useState(false);

  const fetchQuizDetails = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/quizzes/${id}`);
      setQuiz(data.quiz || null);
      setQuestions(data.questions || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load quiz details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchQuizDetails();
  }, [fetchQuizDetails]);

  const isOwnerOrAdmin =
    quiz &&
    (user?.role === 'admin' ||
      quiz.host?._id === user?._id ||
      quiz.host?._id === user?.id);

  return (
    <DashboardLayout
      title={quiz?.title || 'Quiz Details'}
      subtitle={quiz ? `${quiz.subject} · ${quiz.category}` : 'Review quiz overview and instructions'}
      headerActions={
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="ghost"
            leftIcon={ArrowLeft}
            onClick={() => navigate('/quizzes')}
          >
            Back to Library
          </Button>
          {isOwnerOrAdmin && (
            <>
              <Button
                variant="outline"
                leftIcon={Users}
                onClick={() => setParticipantsOpen(true)}
              >
                Participants ({quiz.participantCount || 0})
              </Button>
              <Button
                variant="secondary"
                leftIcon={Edit3}
                onClick={() => navigate(`/quizzes/${quiz._id}/edit`)}
              >
                Edit Quiz
              </Button>
            </>
          )}
        </div>
      }
    >
      {loading ? (
        <Loader fullScreen size="lg" showLabel label="Loading quiz details..." />
      ) : error ? (
        <DashboardErrorBanner message={error} onRetry={fetchQuizDetails} />
      ) : quiz ? (
        <>
          {/* Overview Card */}
          <Card padding="lg">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="primary">{quiz.subject}</Badge>
                  <Badge variant="default">{quiz.category}</Badge>
                  <Badge variant="secondary" className="capitalize">
                    {quiz.difficulty}
                  </Badge>
                  {isOwnerOrAdmin && (
                    <Badge
                      variant={quiz.publicationStatus === 'published' ? 'success' : 'warning'}
                      dot
                      className="capitalize"
                    >
                      {quiz.publicationStatus}
                    </Badge>
                  )}
                </div>

                <h2 className="text-2xl font-bold text-slate-900">{quiz.title}</h2>
                <p className="max-w-2xl text-sm leading-relaxed text-slate-600">
                  {quiz.description || 'Test your understanding with this interactive quiz.'}
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                    Hosted by {quiz.host?.name || 'Quizify Host'}
                  </span>
                  {quiz.myAttemptCount > 0 && (
                    <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Attempted {quiz.myAttemptCount}{' '}
                      {quiz.myAttemptCount === 1 ? 'time' : 'times'}
                    </span>
                  )}
                </div>
              </div>

              <div className="shrink-0">
                {quiz.myResultId ? (
                  <Button
                    size="lg"
                    variant="secondary"
                    leftIcon={CheckCircle2}
                    onClick={() => navigate(`/results/${quiz.myResultId}`)}
                  >
                    View Result
                  </Button>
                ) : (
                  <Button
                    size="lg"
                    leftIcon={Play}
                    disabled={questions.length === 0}
                    onClick={() => navigate(`/quizzes/${quiz._id}/attempt`)}
                  >
                    Start Quiz
                  </Button>
                )}
              </div>
            </div>
          </Card>

          {/* Key Stats */}
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              title="Duration"
              value={`${quiz.duration} min`}
              subtitle="Time limit"
              icon={Clock}
              accent="indigo"
            />
            <StatCard
              title="Questions"
              value={questions.length}
              subtitle="Multiple-choice items"
              icon={HelpCircle}
              accent="violet"
            />
            <StatCard
              title="Total Marks"
              value={quiz.totalMarks}
              subtitle="Maximum score"
              icon={Trophy}
              accent="amber"
            />
            <StatCard
              title="Participants"
              value={quiz.participantCount || 0}
              subtitle="Learners attempted"
              icon={Users}
              accent="emerald"
            />
          </div>

          {/* Instructions Card */}
          <Card
            title="Quiz Instructions"
            subtitle="Please review these guidelines before starting your attempt"
          >
            {quiz.instructions && (
              <div className="mb-5 rounded-xl border border-indigo-100 bg-indigo-50/70 p-4 text-sm leading-relaxed text-indigo-950">
                {quiz.instructions}
              </div>
            )}

            <ul className="space-y-3">
              {DEFAULT_INSTRUCTIONS.map((instruction) => (
                <li
                  key={instruction}
                  className="flex items-start gap-2.5 text-sm text-slate-600"
                >
                  <ShieldAlert
                    className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600"
                    aria-hidden="true"
                  />
                  <span>{instruction}</span>
                </li>
              ))}
            </ul>
          </Card>
        </>
      ) : null}

      <QuizParticipantsModal
        isOpen={participantsOpen}
        onClose={() => setParticipantsOpen(false)}
        quizId={quiz?._id}
        quizTitle={quiz?.title}
      />
    </DashboardLayout>
  );
}
