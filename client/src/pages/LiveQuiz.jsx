import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Play,
  Radio,
  Square,
  Trophy,
  Users,
  XCircle,
} from 'lucide-react';
import Badge from '../components/Badge.jsx';
import Button from '../components/Button.jsx';
import Card from '../components/Card.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Loader from '../components/Loader.jsx';
import Table from '../components/Table.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import DashboardLayout from '../layouts/DashboardLayout.jsx';

export default function LiveQuiz() {
  const { id: competitionId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { socket, isConnected, connect } = useSocket();

  const [competition, setCompetition] = useState(null);
  const [isHost, setIsHost] = useState(false);
  const [participants, setParticipants] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [remainingSeconds, setRemainingSeconds] = useState(0);

  const [selectedAnswer, setSelectedAnswer] = useState('');
  const [answerFeedback, setAnswerFeedback] = useState(null);
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [controlBusy, setControlBusy] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedPin, setCopiedPin] = useState(false);

  const joinRoom = useCallback(
    (activeSocket) => {
      if (!activeSocket) return;
      activeSocket.emit('joinCompetition', { competitionId }, (response) => {
        setLoading(false);
        if (!response?.success) {
          setError(response?.message || 'Unable to join live competition.');
          return;
        }
        setError('');
        setIsHost(Boolean(response.isHost));
        const comp = response.competition;
        setCompetition(comp);
        setParticipants(comp.participants || []);
        setLeaderboard(comp.leaderboard || []);
        setCurrentQuestion(comp.currentQuestion || null);
        setRemainingSeconds(comp.currentQuestion?.remainingSeconds ?? 0);

        if (comp.alreadyAnsweredCurrent) {
          setAnswerFeedback({
            locked: true,
            message: 'Answer submitted for this question.',
            totalScore: comp.myScore ?? 0,
          });
        } else {
          setAnswerFeedback(null);
          setSelectedAnswer('');
        }
      });
    },
    [competitionId]
  );

  useEffect(() => {
    const activeSocket = connect();
    if (!activeSocket) return undefined;

    const onConnect = () => {
      joinRoom(activeSocket);
    };

    const onParticipantJoined = (payload) => {
      if (payload?.competitionId !== competitionId) return;
      if (Array.isArray(payload.participants)) {
        setParticipants(payload.participants);
      }
    };

    const onStartCompetition = (payload) => {
      if (payload?.competitionId !== competitionId) return;
      setCompetition((prev) =>
        prev
          ? {
              ...prev,
              status: 'active',
              startedAt: payload.startedAt,
              totalQuestions: payload.totalQuestions,
            }
          : prev
      );
    };

    const onNewQuestion = (payload) => {
      if (payload?.competitionId !== competitionId || !payload.question) return;
      setCompetition((prev) =>
        prev
          ? {
              ...prev,
              status: 'active',
              currentQuestionIndex: payload.question.index,
              totalQuestions: payload.question.totalQuestions,
            }
          : prev
      );
      setCurrentQuestion(payload.question);
      setRemainingSeconds(payload.question.remainingSeconds ?? payload.question.timeLimit);
      setSelectedAnswer('');
      setAnswerFeedback(null);
    };

    const onScoresUpdated = (payload) => {
      if (payload?.competitionId !== competitionId) return;
      if (Array.isArray(payload.leaderboard)) {
        setLeaderboard(payload.leaderboard);
      }
    };

    const onCompetitionEnded = (payload) => {
      if (payload?.competitionId !== competitionId) return;
      setCompetition((prev) =>
        prev
          ? {
              ...prev,
              status: 'completed',
              endedAt: payload.endedAt,
            }
          : prev
      );
      if (Array.isArray(payload.leaderboard)) {
        setLeaderboard(payload.leaderboard);
      }
      setCurrentQuestion(null);
      setRemainingSeconds(0);
    };

    activeSocket.on('connect', onConnect);
    activeSocket.on('participantJoined', onParticipantJoined);
    activeSocket.on('startCompetition', onStartCompetition);
    activeSocket.on('newQuestion', onNewQuestion);
    activeSocket.on('updateScores', onScoresUpdated);
    activeSocket.on('leaderboardUpdated', onScoresUpdated);
    activeSocket.on('competitionEnded', onCompetitionEnded);

    if (activeSocket.connected) {
      joinRoom(activeSocket);
    }

    return () => {
      activeSocket.off('connect', onConnect);
      activeSocket.off('participantJoined', onParticipantJoined);
      activeSocket.off('startCompetition', onStartCompetition);
      activeSocket.off('newQuestion', onNewQuestion);
      activeSocket.off('updateScores', onScoresUpdated);
      activeSocket.off('leaderboardUpdated', onScoresUpdated);
      activeSocket.off('competitionEnded', onCompetitionEnded);
    };
  }, [competitionId, connect, joinRoom]);

  // Synchronized local countdown ticker
  useEffect(() => {
    if (competition?.status !== 'active' || !currentQuestion || remainingSeconds <= 0) {
      return undefined;
    }

    const timer = setInterval(() => {
      setRemainingSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => clearInterval(timer);
  }, [competition?.status, currentQuestion, remainingSeconds]);

  const handleStartCompetition = () => {
    if (!socket || controlBusy) return;
    setControlBusy(true);
    setError('');
    socket.emit('startCompetition', { competitionId }, (response) => {
      setControlBusy(false);
      if (!response?.success) {
        setError(response?.message || 'Failed to start competition.');
      }
    });
  };

  const handleNextQuestion = () => {
    if (!socket || controlBusy) return;
    setControlBusy(true);
    setError('');
    socket.emit('nextQuestion', { competitionId }, (response) => {
      setControlBusy(false);
      if (!response?.success) {
        setError(response?.message || 'Failed to advance to next question.');
      }
    });
  };

  const handleEndCompetition = () => {
    if (!socket || controlBusy) return;
    setControlBusy(true);
    setError('');
    socket.emit('endCompetition', { competitionId }, (response) => {
      setControlBusy(false);
      if (!response?.success) {
        setError(response?.message || 'Failed to end competition.');
      }
    });
  };

  const handleSubmitAnswer = () => {
    if (!socket || !currentQuestion || !selectedAnswer || submittingAnswer) return;
    setSubmittingAnswer(true);
    setError('');
    socket.emit(
      'submitAnswer',
      {
        competitionId,
        questionId: currentQuestion.id,
        selectedAnswer,
      },
      (response) => {
        setSubmittingAnswer(false);
        if (!response?.success) {
          setError(response?.message || 'Could not submit answer.');
          return;
        }
        setAnswerFeedback({
          locked: true,
          isCorrect: response.isCorrect,
          marksAwarded: response.marksAwarded,
          totalScore: response.totalScore,
          message: response.isCorrect
            ? `Correct! +${response.marksAwarded} marks`
            : 'Submitted! Waiting for next question.',
        });
      }
    );
  };

  const handleCopyPin = async () => {
    if (!competition?.pin) return;
    try {
      await navigator.clipboard.writeText(competition.pin);
      setCopiedPin(true);
      setTimeout(() => setCopiedPin(false), 1800);
    } catch {
      // Ignore
    }
  };

  const leaderboardColumns = [
    {
      key: 'rank',
      header: 'Rank',
      render: (value) => (
        <Badge variant={value === 1 ? 'primary' : 'default'} size="sm">
          #{value}
        </Badge>
      ),
    },
    { key: 'name', header: 'Participant' },
    { key: 'score', header: 'Score' },
    { key: 'correctAnswers', header: 'Correct' },
    {
      key: 'completionTimeSeconds',
      header: 'Time',
      render: (value) => `${value || 0}s`,
    },
  ];

  return (
    <DashboardLayout
      title={competition?.quiz?.title || 'Live Quiz Room'}
      subtitle={
        competition
          ? `PIN: ${competition.pin} · ${competition.quiz?.subject || 'Live Session'}`
          : 'Connecting to live competition room'
      }
      showSocketStatus
      headerActions={
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="ghost"
            leftIcon={ArrowLeft}
            onClick={() => navigate('/live')}
          >
            Back to Lobby
          </Button>
          {competition?.pin && (
            <Button
              variant="outline"
              size="sm"
              leftIcon={copiedPin ? Check : Copy}
              onClick={handleCopyPin}
            >
              {copiedPin ? 'Copied PIN' : `PIN: ${competition.pin}`}
            </Button>
          )}
        </div>
      }
    >
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <Loader fullScreen size="lg" showLabel label="Joining live room..." />
      ) : !competition ? (
        <EmptyState
          icon={Radio}
          title="Competition room unavailable"
          description={error || 'Unable to connect to this competition.'}
          action={<Button onClick={() => navigate('/live')}>Return to Lobby</Button>}
        />
      ) : competition.status === 'waiting' ? (
        /* WAITING ROOM */
        <div className="grid gap-6 lg:grid-cols-12">
          <Card
            className="lg:col-span-7"
            title="Waiting Room"
            subtitle={
              isHost
                ? 'Share the PIN below so students can join before you start.'
                : 'You are in! Waiting for the host to start the competition.'
            }
            headerAction={
              <Badge variant="warning" dot>
                Waiting for Start
              </Badge>
            }
          >
            <div className="space-y-6">
              <div className="flex flex-col items-center justify-center rounded-2xl border border-indigo-100 bg-indigo-50/70 p-6 text-center">
                <span className="text-xs font-semibold uppercase tracking-widest text-indigo-600">
                  Competition Join PIN
                </span>
                <p className="mt-2 font-mono text-4xl font-extrabold tracking-widest text-indigo-950">
                  {competition.pin}
                </p>
                <p className="mt-2 text-xs text-slate-600">
                  {competition.totalQuestions} questions &middot;{' '}
                  {competition.questionTimeLimit}s per question &middot; Limit{' '}
                  {competition.maxParticipants} participants
                </p>
              </div>

              {isHost ? (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <p className="text-sm text-slate-600">
                    {participants.length}{' '}
                    {participants.length === 1 ? 'participant' : 'participants'} ready
                  </p>
                  <Button
                    size="lg"
                    leftIcon={Play}
                    loading={controlBusy}
                    onClick={handleStartCompetition}
                  >
                    Start Competition
                  </Button>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                  <Loader size="sm" />
                  <span>
                    {isConnected
                      ? 'Connected. Questions will appear automatically when the host starts.'
                      : 'Reconnecting to live room...'}
                  </span>
                </div>
              )}
            </div>
          </Card>

          <Card
            className="lg:col-span-5"
            title={`Joined Participants (${participants.length}/${competition.maxParticipants})`}
            subtitle="Updates in real time as learners enter"
          >
            {participants.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No participants yet"
                description="Students who join with the PIN will appear here immediately."
                className="border-0 py-8"
              />
            ) : (
              <ul className="divide-y divide-slate-100">
                {participants.map((p) => (
                  <li
                    key={p.userId}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm"
                  >
                    <span className="font-medium text-slate-800">
                      {p.name}
                      {p.userId === user?._id && (
                        <span className="ml-1.5 text-xs text-indigo-600">(You)</span>
                      )}
                    </span>
                    <Badge
                      variant={p.isConnected ? 'success' : 'default'}
                      size="sm"
                      dot
                    >
                      {p.isConnected ? 'Online' : 'Offline'}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      ) : competition.status === 'active' ? (
        /* ACTIVE LIVE QUIZ */
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            {currentQuestion ? (
              <Card
                padding="lg"
                title={`Question ${currentQuestion.index + 1} of ${currentQuestion.totalQuestions}`}
                subtitle={`${currentQuestion.marks} ${
                  Number(currentQuestion.marks) === 1 ? 'mark' : 'marks'
                }`}
                headerAction={
                  <Badge
                    variant={remainingSeconds <= 5 ? 'danger' : 'primary'}
                    size="lg"
                    icon={Clock}
                    className="font-mono"
                  >
                    {remainingSeconds}s
                  </Badge>
                }
              >
                <div className="space-y-5">
                  <h2 className="text-lg font-semibold leading-relaxed text-slate-900">
                    {currentQuestion.questionText}
                  </h2>

                  <div className="space-y-3">
                    {(currentQuestion.options || []).map((option, idx) => {
                      const isSelected = selectedAnswer === option;
                      const locked = Boolean(answerFeedback?.locked) || isHost || remainingSeconds <= 0;

                      return (
                        <button
                          key={`${currentQuestion.id}-opt-${idx}`}
                          type="button"
                          disabled={locked || submittingAnswer}
                          onClick={() => setSelectedAnswer(option)}
                          className={`flex w-full items-center gap-3.5 rounded-2xl border p-4 text-left transition-all cursor-pointer disabled:cursor-not-allowed ${
                            isSelected
                              ? 'border-indigo-600 bg-indigo-50 ring-2 ring-indigo-600/20'
                              : 'border-slate-200 bg-white hover:border-indigo-300 hover:bg-slate-50'
                          }`}
                        >
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                              isSelected
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {String.fromCharCode(65 + idx)}
                          </span>
                          <span className="flex-1 text-sm font-medium text-slate-800">
                            {option}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {answerFeedback && (
                    <div
                      role="status"
                      className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${
                        answerFeedback.isCorrect === true
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : answerFeedback.isCorrect === false
                            ? 'border-rose-200 bg-rose-50 text-rose-800'
                            : 'border-indigo-200 bg-indigo-50 text-indigo-800'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        {answerFeedback.isCorrect === true ? (
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        ) : answerFeedback.isCorrect === false ? (
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        )}
                        {answerFeedback.message}
                      </span>
                      <Badge variant="primary" size="sm">
                        Score: {answerFeedback.totalScore}
                      </Badge>
                    </div>
                  )}

                  {isHost ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                      <Button
                        variant="danger"
                        leftIcon={Square}
                        loading={controlBusy}
                        onClick={handleEndCompetition}
                      >
                        End Competition
                      </Button>

                      <Button
                        rightIcon={ArrowRight}
                        loading={controlBusy}
                        onClick={handleNextQuestion}
                      >
                        {currentQuestion.index + 1 >= currentQuestion.totalQuestions
                          ? 'Finish & Show Leaderboard'
                          : 'Next Question'}
                      </Button>
                    </div>
                  ) : (
                    !answerFeedback?.locked && (
                      <div className="flex justify-end border-t border-slate-100 pt-4">
                        <Button
                          size="lg"
                          disabled={!selectedAnswer || remainingSeconds <= 0}
                          loading={submittingAnswer}
                          onClick={handleSubmitAnswer}
                        >
                          {remainingSeconds <= 0 ? 'Time Expired' : 'Submit Answer'}
                        </Button>
                      </div>
                    )
                  )}
                </div>
              </Card>
            ) : (
              <Loader fullScreen size="md" showLabel label="Loading current question..." />
            )}
          </div>

          <Card
            className="lg:col-span-5"
            title="Live Standings"
            subtitle="Scores update immediately as answers are evaluated"
          >
            <Table
              columns={leaderboardColumns}
              data={leaderboard}
              keyField="userId"
              emptyTitle="No participants yet"
              emptyDescription="Live scores will appear once participants submit answers."
            />
          </Card>
        </div>
      ) : (
        /* COMPLETED COMPETITION */
        <div className="space-y-6">
          <Card padding="lg">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div className="space-y-1.5">
                <Badge variant="success" dot>
                  Competition Completed
                </Badge>
                <h2 className="text-2xl font-bold text-slate-900">
                  Final Results &middot; {competition.quiz?.title}
                </h2>
                <p className="text-sm text-slate-500">
                  PIN: {competition.pin} &middot; {leaderboard.length} participants ranked
                </p>
              </div>
              <Button
                leftIcon={Trophy}
                onClick={() => navigate(`/leaderboard?competitionId=${competition.id}`)}
              >
                Open Full Leaderboard
              </Button>
            </div>
          </Card>

          <Card title="Final Standings">
            <Table
              columns={leaderboardColumns}
              data={leaderboard}
              keyField="userId"
              emptyTitle="No participant scores recorded"
            />
          </Card>
        </div>
      )}
    </DashboardLayout>
  );
}
