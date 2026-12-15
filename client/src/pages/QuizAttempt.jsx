import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  Clock,
  Send,
} from 'lucide-react';
import Badge from '../components/Badge.jsx';
import Button from '../components/Button.jsx';
import Card from '../components/Card.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Loader from '../components/Loader.jsx';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import api, { getApiErrorMessage } from '../services/api.js';
import { DashboardErrorBanner } from './Dashboard.jsx';

function formatTimer(totalSeconds) {
  const safe = Math.max(0, Number(totalSeconds) || 0);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function QuizAttempt() {
  const { id: quizId } = useParams();
  const navigate = useNavigate();

  const [quiz, setQuiz] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [attemptMeta, setAttemptMeta] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [remainingSeconds, setRemainingSeconds] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [alreadySubmittedResultId, setAlreadySubmittedResultId] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const autoSubmitTriggeredRef = useRef(false);
  const answersRef = useRef(answers);
  answersRef.current = answers;

  const storageKey = attemptMeta?.id ? `quizify_attempt_answers_${attemptMeta.id}` : null;

  const startAttempt = useCallback(async () => {
    setLoading(true);
    setError('');
    setAlreadySubmittedResultId(null);

    try {
      const { data } = await api.post(`/results/quizzes/${quizId}/start`);
      setQuiz(data.quiz);
      setQuestions(data.questions || []);
      setAttemptMeta(data.attempt);
      setRemainingSeconds(data.attempt?.remainingSeconds ?? (data.quiz?.duration || 15) * 60);

      if (data.attempt?.id) {
        try {
          const saved = sessionStorage.getItem(`quizify_attempt_answers_${data.attempt.id}`);
          if (saved) {
            setAnswers(JSON.parse(saved));
          }
        } catch {
          // Ignore storage errors
        }
      }
    } catch (err) {
      if (err?.response?.status === 409 && err?.response?.data?.existingResultId) {
        setAlreadySubmittedResultId(err.response.data.existingResultId);
        setError(err.response.data.message || 'You have already submitted this quiz.');
      } else {
        setError(getApiErrorMessage(err, 'Unable to start quiz attempt.'));
      }
    } finally {
      setLoading(false);
    }
  }, [quizId]);

  useEffect(() => {
    startAttempt();
  }, [startAttempt]);

  useEffect(() => {
    if (!storageKey) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(answers));
    } catch {
      // Ignore storage errors
    }
  }, [answers, storageKey]);

  const submitAttempt = useCallback(
    async ({ timedOut = false } = {}) => {
      if (submitting) return;
      setSubmitting(true);
      setSubmitError('');

      try {
        const formattedAnswers = questions.map((question) => ({
          questionId: question._id,
          selectedAnswer: answersRef.current[question._id] || '',
        }));

        const { data } = await api.post(`/results/quizzes/${quizId}/submit`, {
          answers: formattedAnswers,
          timedOut,
        });

        if (storageKey) {
          try {
            sessionStorage.removeItem(storageKey);
          } catch {
            // Ignore
          }
        }

        const resultId = data?.result?.id;
        navigate(resultId ? `/results/${resultId}` : '/results', { replace: true });
      } catch (err) {
        if (err?.response?.status === 409 && err?.response?.data?.existingResultId) {
          navigate(`/results/${err.response.data.existingResultId}`, { replace: true });
          return;
        }
        setSubmitError(getApiErrorMessage(err, 'Failed to submit quiz. Please try again.'));
        setConfirmOpen(false);
        setSubmitting(false);
      }
    },
    [navigate, questions, quizId, storageKey, submitting]
  );

  // Countdown timer + automatic submission when time expires
  useEffect(() => {
    if (loading || error || remainingSeconds === null || submitting) {
      return undefined;
    }

    if (remainingSeconds <= 0) {
      if (!autoSubmitTriggeredRef.current) {
        autoSubmitTriggeredRef.current = true;
        setConfirmOpen(false);
        submitAttempt({ timedOut: true });
      }
      return undefined;
    }

    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev === null) return null;
        return Math.max(0, prev - 1);
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [loading, error, remainingSeconds, submitting, submitAttempt]);

  const answeredCount = useMemo(
    () => questions.filter((q) => Boolean(answers[q._id])).length,
    [questions, answers]
  );
  const unansweredCount = Math.max(0, questions.length - answeredCount);
  const currentQuestion = questions[currentIndex];

  const handleSelectOption = (questionId, optionValue) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: optionValue,
    }));
  };

  const handleClearOption = (questionId) => {
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[questionId];
      return next;
    });
  };

  const timerVariant =
    remainingSeconds !== null && remainingSeconds <= 30
      ? 'danger'
      : remainingSeconds !== null && remainingSeconds <= 120
        ? 'warning'
        : 'primary';

  return (
    <DashboardLayout
      title={quiz?.title || 'Quiz Attempt'}
      subtitle={
        quiz
          ? `${quiz.subject} · ${quiz.category} · ${quiz.totalMarks} total marks`
          : 'Complete your quiz attempt'
      }
      headerActions={
        !loading &&
        !error &&
        questions.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            <Badge
              variant={timerVariant}
              size="lg"
              icon={Clock}
              className={remainingSeconds <= 30 ? 'animate-pulse font-mono' : 'font-mono'}
            >
              {formatTimer(remainingSeconds)}
            </Badge>
            <Button
              variant="primary"
              leftIcon={Send}
              loading={submitting}
              onClick={() => setConfirmOpen(true)}
            >
              Submit Quiz
            </Button>
          </div>
        )
      }
    >
      {loading ? (
        <Loader fullScreen size="lg" showLabel label="Preparing your quiz..." />
      ) : alreadySubmittedResultId ? (
        <Card padding="lg" className="mx-auto max-w-xl text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-slate-900">
            Attempt Already Submitted
          </h2>
          <p className="mt-2 text-sm text-slate-600">{error}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button variant="outline" onClick={() => navigate('/quizzes')}>
              Back to Library
            </Button>
            <Button onClick={() => navigate(`/results/${alreadySubmittedResultId}`)}>
              View Your Result
            </Button>
          </div>
        </Card>
      ) : error ? (
        <DashboardErrorBanner message={error} onRetry={startAttempt} />
      ) : (
        <div className="space-y-5">
          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{submitError}</span>
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Active Question Area */}
            <div className="space-y-5 lg:col-span-8">
              {currentQuestion && (
                <Card
                  padding="lg"
                  title={`Question ${currentIndex + 1} of ${questions.length}`}
                  subtitle={`${answeredCount} answered · ${unansweredCount} remaining`}
                  headerAction={
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">
                        {currentQuestion.marks}{' '}
                        {Number(currentQuestion.marks) === 1 ? 'mark' : 'marks'}
                      </Badge>
                      <Badge
                        variant={answers[currentQuestion._id] ? 'success' : 'warning'}
                        dot
                      >
                        {answers[currentQuestion._id] ? 'Answered' : 'Unanswered'}
                      </Badge>
                    </div>
                  }
                  footer={
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <Button
                        variant="outline"
                        leftIcon={ArrowLeft}
                        disabled={currentIndex === 0 || submitting}
                        onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
                      >
                        Previous
                      </Button>

                      <div className="flex items-center gap-2">
                        {answers[currentQuestion._id] && (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={submitting}
                            onClick={() => handleClearOption(currentQuestion._id)}
                          >
                            Clear Choice
                          </Button>
                        )}

                        {currentIndex < questions.length - 1 ? (
                          <Button
                            variant="primary"
                            rightIcon={ArrowRight}
                            disabled={submitting}
                            onClick={() =>
                              setCurrentIndex((prev) =>
                                Math.min(questions.length - 1, prev + 1)
                              )
                            }
                          >
                            Next
                          </Button>
                        ) : (
                          <Button
                            variant="primary"
                            leftIcon={Send}
                            loading={submitting}
                            onClick={() => setConfirmOpen(true)}
                          >
                            Finish &amp; Submit
                          </Button>
                        )}
                      </div>
                    </div>
                  }
                >
                  <div className="space-y-6">
                    <h2 className="text-lg font-semibold leading-relaxed text-slate-900">
                      {currentQuestion.questionText}
                    </h2>

                    <div
                      role="radiogroup"
                      aria-label={`Options for question ${currentIndex + 1}`}
                      className="space-y-3"
                    >
                      {(currentQuestion.options || []).map((option, optIdx) => {
                        const isSelected = answers[currentQuestion._id] === option;
                        const optionLetter = String.fromCharCode(65 + optIdx);

                        return (
                          <label
                            key={`${currentQuestion._id}-opt-${optIdx}`}
                            className={`flex cursor-pointer items-center gap-3.5 rounded-2xl border p-4 transition-all ${
                              isSelected
                                ? 'border-indigo-600 bg-indigo-50/80 ring-2 ring-indigo-600/20'
                                : 'border-slate-200 bg-white hover:border-indigo-300 hover:bg-slate-50/70'
                            } ${submitting ? 'pointer-events-none opacity-60' : ''}`}
                          >
                            <input
                              type="radio"
                              name={`question-${currentQuestion._id}`}
                              value={option}
                              checked={isSelected}
                              disabled={submitting}
                              onChange={() =>
                                handleSelectOption(currentQuestion._id, option)
                              }
                              className="sr-only"
                            />

                            <span
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                                isSelected
                                  ? 'bg-indigo-600 text-white'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {optionLetter}
                            </span>

                            <span
                              className={`flex-1 text-sm ${
                                isSelected
                                  ? 'font-semibold text-indigo-950'
                                  : 'font-medium text-slate-700'
                              }`}
                            >
                              {option}
                            </span>

                            {isSelected ? (
                              <CheckCircle2
                                className="h-5 w-5 shrink-0 text-indigo-600"
                                aria-hidden="true"
                              />
                            ) : (
                              <Circle
                                className="h-5 w-5 shrink-0 text-slate-300"
                                aria-hidden="true"
                              />
                            )}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </Card>
              )}
            </div>

            {/* Question Navigator Sidebar */}
            <div className="space-y-5 lg:col-span-4">
              <Card
                title="Question Navigator"
                subtitle="Jump to any question directly"
              >
                <div className="grid grid-cols-5 gap-2.5 sm:grid-cols-6 lg:grid-cols-4 xl:grid-cols-5">
                  {questions.map((question, idx) => {
                    const isCurrent = idx === currentIndex;
                    const isAnswered = Boolean(answers[question._id]);

                    return (
                      <button
                        key={question._id}
                        type="button"
                        disabled={submitting}
                        onClick={() => setCurrentIndex(idx)}
                        aria-label={`Question ${idx + 1} (${
                          isAnswered ? 'Answered' : 'Unanswered'
                        })`}
                        aria-current={isCurrent ? 'step' : undefined}
                        className={`flex h-10 items-center justify-center rounded-xl border text-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-indigo-600 cursor-pointer ${
                          isCurrent
                            ? 'border-indigo-600 bg-indigo-600 text-white ring-2 ring-indigo-600/25'
                            : isAnswered
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>

                {/* Legend */}
                <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded-sm bg-emerald-500" aria-hidden="true" />
                      Answered
                    </span>
                    <span className="font-semibold text-slate-900">{answeredCount}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-sm border border-slate-300 bg-white"
                        aria-hidden="true"
                      />
                      Unanswered
                    </span>
                    <span className="font-semibold text-slate-900">{unansweredCount}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded-sm bg-indigo-600" aria-hidden="true" />
                      Current Question
                    </span>
                    <span className="font-semibold text-slate-900">#{currentIndex + 1}</span>
                  </div>
                </div>

                <div className="mt-5 border-t border-slate-100 pt-4">
                  <Button
                    fullWidth
                    variant="secondary"
                    leftIcon={Send}
                    loading={submitting}
                    onClick={() => setConfirmOpen(true)}
                  >
                    Submit Quiz Now
                  </Button>
                </div>
              </Card>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => submitAttempt({ timedOut: false })}
        loading={submitting}
        variant={unansweredCount > 0 ? 'warning' : 'primary'}
        title="Submit quiz attempt?"
        message={
          unansweredCount > 0
            ? `You have answered ${answeredCount} of ${questions.length} questions (${unansweredCount} unanswered). Once submitted, answers cannot be changed.`
            : `You have answered all ${questions.length} questions. Submit now to evaluate your score?`
        }
        confirmLabel="Confirm & Submit"
      />
    </DashboardLayout>
  );
}
