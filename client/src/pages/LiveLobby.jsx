import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  Hash,
  Play,
  Plus,
  Radio,
  Trophy,
  Users,
} from 'lucide-react';
import Badge from '../components/Badge.jsx';
import Button from '../components/Button.jsx';
import Card from '../components/Card.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Input from '../components/Input.jsx';
import Loader from '../components/Loader.jsx';
import Select from '../components/Select.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import api, { getApiErrorMessage } from '../services/api.js';
import { DashboardErrorBanner } from './Dashboard.jsx';

const STATUS_BADGE = {
  waiting: 'warning',
  active: 'success',
  completed: 'default',
  cancelled: 'danger',
};

export default function LiveLobby() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const isHostOrAdmin = user?.role === 'host' || user?.role === 'admin';

  // Host creation state
  const [publishedQuizzes, setPublishedQuizzes] = useState([]);
  const [selectedQuizId, setSelectedQuizId] = useState('');
  const [maxParticipants, setMaxParticipants] = useState(50);
  const [questionTimeLimit, setQuestionTimeLimit] = useState(30);
  const [creating, setCreating] = useState(false);

  // Student PIN join state
  const [pinInput, setPinInput] = useState('');
  const [joining, setJoining] = useState(false);

  // Competitions list
  const [competitions, setCompetitions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [copiedPin, setCopiedPin] = useState('');

  const loadLobbyData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const requests = [api.get('/live')];
      if (isHostOrAdmin) {
        requests.push(
          api.get('/quizzes', {
            params: {
              scope: user?.role === 'admin' ? 'all' : 'mine',
              status: 'published',
              limit: 50,
            },
          })
        );
      }

      const [liveRes, quizzesRes] = await Promise.all(requests);
      setCompetitions(liveRes.data?.competitions || []);

      if (quizzesRes) {
        const list = (quizzesRes.data?.quizzes || []).filter(
          (q) => (q.questionCount || 0) > 0
        );
        setPublishedQuizzes(list);
        if (list.length > 0 && !selectedQuizId) {
          setSelectedQuizId(list[0]._id);
        }
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load live competitions.'));
    } finally {
      setLoading(false);
    }
  }, [isHostOrAdmin, selectedQuizId, user?.role]);

  useEffect(() => {
    loadLobbyData();
  }, [loadLobbyData]);

  const handleCreateCompetition = async (event) => {
    event.preventDefault();
    setActionError('');

    if (!selectedQuizId) {
      setActionError('Please select a published quiz with questions.');
      return;
    }

    setCreating(true);
    try {
      const { data } = await api.post('/live', {
        quizId: selectedQuizId,
        maxParticipants: Number(maxParticipants),
        questionTimeLimit: Number(questionTimeLimit),
      });
      const createdId = data?.competition?._id || data?.competition?.id;
      if (createdId) {
        navigate(`/live/${createdId}`);
      } else {
        await loadLobbyData();
      }
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Failed to create competition.'));
    } finally {
      setCreating(false);
    }
  };

  const handleJoinByPin = async (event) => {
    event.preventDefault();
    setActionError('');

    const cleanedPin = pinInput.toUpperCase().trim();
    if (!/^[A-Z0-9]{4,10}$/.test(cleanedPin)) {
      setActionError('Please enter a valid 4–10 character competition PIN.');
      return;
    }

    setJoining(true);
    try {
      const { data } = await api.post('/live/validate-pin', { pin: cleanedPin });
      const compId = data?.competition?.id;
      if (compId) {
        navigate(`/live/${compId}`);
      }
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Invalid or unavailable competition PIN.'));
    } finally {
      setJoining(false);
    }
  };

  const handleCopyPin = async (pin) => {
    try {
      await navigator.clipboard.writeText(pin);
      setCopiedPin(pin);
      setTimeout(() => setCopiedPin(''), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const quizSelectOptions = publishedQuizzes.map((quiz) => ({
    value: quiz._id,
    label: `${quiz.title} (${quiz.questionCount} Qs · ${quiz.subject})`,
  }));

  return (
    <DashboardLayout
      title={isHostOrAdmin ? 'Live Competitions' : 'Live Quiz Lobby'}
      subtitle={
        isHostOrAdmin
          ? 'Create real-time quiz rooms, generate PINs, and moderate live sessions.'
          : 'Enter a competition PIN to join a live quiz room and compete in real time.'
      }
      showSocketStatus
    >
      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      {loading ? (
        <Loader fullScreen size="lg" showLabel label="Loading live lobby..." />
      ) : error ? (
        <DashboardErrorBanner message={error} onRetry={loadLobbyData} />
      ) : (
        <div className="space-y-6">
          {isHostOrAdmin ? (
            <Card
              title="Create Live Competition"
              subtitle="Select one of your published quizzes and configure room settings"
            >
              {publishedQuizzes.length === 0 ? (
                <EmptyState
                  icon={Radio}
                  title="No published quizzes available"
                  description="Publish a quiz with at least one question before creating a live competition."
                  action={
                    <Button onClick={() => navigate('/quizzes/create')}>
                      Create Quiz
                    </Button>
                  }
                  className="border-0 py-6"
                />
              ) : (
                <form
                  onSubmit={handleCreateCompetition}
                  className="grid gap-4 md:grid-cols-4 md:items-end"
                >
                  <div className="md:col-span-2">
                    <Select
                      label="Select Quiz"
                      value={selectedQuizId}
                      onChange={(e) => setSelectedQuizId(e.target.value)}
                      options={quizSelectOptions}
                      required
                    />
                  </div>

                  <Input
                    label="Participant Limit"
                    type="number"
                    min={2}
                    max={500}
                    value={maxParticipants}
                    onChange={(e) => setMaxParticipants(e.target.value)}
                    required
                  />

                  <Input
                    label="Seconds / Question"
                    type="number"
                    min={10}
                    max={300}
                    value={questionTimeLimit}
                    onChange={(e) => setQuestionTimeLimit(e.target.value)}
                    required
                  />

                  <div className="md:col-span-4 flex justify-end pt-1">
                    <Button type="submit" leftIcon={Plus} loading={creating}>
                      Create Competition &amp; Generate PIN
                    </Button>
                  </div>
                </form>
              )}
            </Card>
          ) : (
            <Card
              title="Join a Live Competition"
              subtitle="Ask your host for the room PIN to enter the waiting lobby"
              className="mx-auto max-w-xl"
            >
              <form onSubmit={handleJoinByPin} className="space-y-4">
                <Input
                  label="Competition PIN"
                  placeholder="Enter PIN (e.g., A7K9M2)"
                  leftIcon={Hash}
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value.toUpperCase());
                    if (actionError) setActionError('');
                  }}
                  inputClassName="uppercase tracking-widest font-mono text-base"
                  required
                />
                <Button
                  type="submit"
                  fullWidth
                  size="lg"
                  rightIcon={ArrowRight}
                  loading={joining}
                  loadingText="Validating PIN..."
                >
                  Join Competition
                </Button>
              </form>
            </Card>
          )}

          {/* Competitions History / Active Rooms */}
          <Card
            title={isHostOrAdmin ? 'Your Competitions' : 'Your Joined Competitions'}
            subtitle="Open active rooms or inspect completed leaderboards"
          >
            {competitions.length === 0 ? (
              <EmptyState
                icon={Radio}
                title="No live competitions yet"
                description={
                  isHostOrAdmin
                    ? 'Create a competition above to generate a join PIN for participants.'
                    : 'Join a competition using a host PIN above to see it listed here.'
                }
                className="border-0 py-8"
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {competitions.map((comp) => (
                  <Card key={comp.id} padding="sm" hoverable className="bg-slate-50/50">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyPin(comp.pin)}
                        title="Copy PIN"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 font-mono text-xs font-bold tracking-wider text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                      >
                        <span>PIN: {comp.pin}</span>
                        {copiedPin === comp.pin ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>

                      <Badge
                        variant={STATUS_BADGE[comp.status] || 'default'}
                        size="sm"
                        dot
                        className="capitalize"
                      >
                        {comp.status}
                      </Badge>
                    </div>

                    <h3 className="mt-3 text-base font-bold text-slate-900">
                      {comp.quiz?.title || 'Live Quiz'}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {comp.quiz?.subject || 'General'} &middot; {comp.questionTimeLimit}s/question
                    </p>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-200/70 pt-3">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                        <Users className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                        {comp.participantCount} / {comp.maxParticipants}
                      </span>

                      <div className="flex items-center gap-2">
                        {comp.status !== 'completed' && comp.status !== 'cancelled' ? (
                          <Button
                            size="sm"
                            leftIcon={Play}
                            onClick={() => navigate(`/live/${comp.id}`)}
                          >
                            Enter Room
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            leftIcon={Trophy}
                            onClick={() =>
                              navigate(`/leaderboard?competitionId=${comp.id}`)
                            }
                          >
                            Leaderboard
                          </Button>
                        )}
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </DashboardLayout>
  );
}
