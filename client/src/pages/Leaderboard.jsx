import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Award, Clock, Radio, RefreshCw, Trophy } from 'lucide-react';
import Badge from '../components/Badge.jsx';
import Button from '../components/Button.jsx';
import Card from '../components/Card.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Loader from '../components/Loader.jsx';
import Select from '../components/Select.jsx';
import Table from '../components/Table.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import api, { getApiErrorMessage } from '../services/api.js';
import { DashboardErrorBanner } from './Dashboard.jsx';

function formatCompletionTime(seconds) {
  const safe = Math.max(0, Number(seconds) || 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.round((safe % 60) * 10) / 10;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

export default function Leaderboard() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { connect } = useSocket();

  const initialCompId = searchParams.get('competitionId') || '';

  const [competitions, setCompetitions] = useState([]);
  const [selectedId, setSelectedId] = useState(initialCompId);
  const [selectedComp, setSelectedComp] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);

  const [loading, setLoading] = useState(true);
  const [boardLoading, setBoardLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchCompetitionsList = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/live');
      const list = data?.competitions || [];
      setCompetitions(list);

      if (!selectedId && list.length > 0) {
        const firstId = list[0].id;
        setSelectedId(firstId);
        setSearchParams({ competitionId: firstId }, { replace: true });
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load competitions for leaderboard.'));
    } finally {
      setLoading(false);
    }
  }, [selectedId, setSearchParams]);

  const fetchLeaderboard = useCallback(async () => {
    if (!selectedId) {
      setLeaderboard([]);
      setSelectedComp(null);
      return;
    }

    setBoardLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/live/${selectedId}/leaderboard`);
      setSelectedComp(data.competition || null);
      setLeaderboard(data.leaderboard || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load leaderboard.'));
    } finally {
      setBoardLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    fetchCompetitionsList();
  }, [fetchCompetitionsList]);

  useEffect(() => {
    fetchLeaderboard();
  }, [fetchLeaderboard]);

  // Subscribe to live updates if selected competition is waiting or active
  useEffect(() => {
    if (!selectedId || selectedComp?.status === 'completed') {
      return undefined;
    }

    const activeSocket = connect();
    if (!activeSocket) return undefined;

    const joinForUpdates = () => {
      activeSocket.emit('joinCompetition', { competitionId: selectedId });
    };

    const onLeaderboardUpdated = (payload) => {
      if (payload?.competitionId !== selectedId) return;
      if (Array.isArray(payload.leaderboard)) {
        setLeaderboard(payload.leaderboard);
      }
    };

    const onCompetitionEnded = (payload) => {
      if (payload?.competitionId !== selectedId) return;
      setSelectedComp((prev) => (prev ? { ...prev, status: 'completed' } : prev));
      if (Array.isArray(payload.leaderboard)) {
        setLeaderboard(payload.leaderboard);
      }
    };

    activeSocket.on('connect', joinForUpdates);
    activeSocket.on('leaderboardUpdated', onLeaderboardUpdated);
    activeSocket.on('updateScores', onLeaderboardUpdated);
    activeSocket.on('competitionEnded', onCompetitionEnded);

    if (activeSocket.connected) {
      joinForUpdates();
    }

    return () => {
      activeSocket.off('connect', joinForUpdates);
      activeSocket.off('leaderboardUpdated', onLeaderboardUpdated);
      activeSocket.off('updateScores', onLeaderboardUpdated);
      activeSocket.off('competitionEnded', onCompetitionEnded);
    };
  }, [selectedId, selectedComp?.status, connect]);

  const handleCompetitionChange = (event) => {
    const nextId = event.target.value;
    setSelectedId(nextId);
    setSearchParams(nextId ? { competitionId: nextId } : {});
  };

  const competitionOptions = competitions.map((comp) => ({
    value: comp.id,
    label: `${comp.quiz?.title || 'Live Quiz'} (PIN: ${comp.pin} · ${comp.status})`,
  }));

  const columns = [
    {
      key: 'rank',
      header: 'Rank',
      render: (value) => (
        <Badge
          variant={
            value === 1
              ? 'primary'
              : value === 2
                ? 'secondary'
                : value === 3
                  ? 'success'
                  : 'default'
          }
          size="sm"
        >
          #{value}
        </Badge>
      ),
    },
    { key: 'name', header: 'Student Name' },
    {
      key: 'score',
      header: 'Score',
      render: (value) => (
        <span className="font-semibold text-slate-900">{value} pts</span>
      ),
    },
    {
      key: 'correctAnswers',
      header: 'Correct Answers',
      render: (value) => value ?? 0,
    },
    {
      key: 'completionTimeSeconds',
      header: 'Completion Time',
      render: (value) => formatCompletionTime(value),
    },
  ];

  const topThree = leaderboard.slice(0, 3);

  return (
    <DashboardLayout
      title="Competition Leaderboard"
      subtitle="Rankings sorted by score, correct answers, and completion time."
      showSocketStatus
      headerActions={
        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="outline" leftIcon={RefreshCw} onClick={fetchLeaderboard}>
            Refresh
          </Button>
          <Button leftIcon={Radio} onClick={() => navigate('/live')}>
            Live Lobby
          </Button>
        </div>
      }
    >
      {loading ? (
        <Loader fullScreen size="lg" showLabel label="Loading competitions..." />
      ) : error ? (
        <DashboardErrorBanner message={error} onRetry={fetchLeaderboard} />
      ) : competitions.length === 0 && !selectedId ? (
        <EmptyState
          icon={Trophy}
          title="No competitions to rank yet"
          description="Join or host a live quiz competition to see real-time standings and final leaderboards."
          action={<Button onClick={() => navigate('/live')}>Go to Live Lobby</Button>}
        />
      ) : (
        <div className="space-y-6">
          {competitions.length > 0 && (
            <Card padding="md">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div className="max-w-lg flex-1">
                  <Select
                    label="Select Live Competition"
                    value={selectedId}
                    onChange={handleCompetitionChange}
                    options={competitionOptions}
                  />
                </div>
                {selectedComp && (
                  <div className="flex items-center gap-2">
                    <Badge variant="primary" className="font-mono">
                      PIN: {selectedComp.pin}
                    </Badge>
                    <Badge
                      variant={selectedComp.status === 'active' ? 'success' : 'default'}
                      dot
                      className="capitalize"
                    >
                      {selectedComp.status}
                    </Badge>
                  </div>
                )}
              </div>
            </Card>
          )}

          {boardLoading ? (
            <Loader fullScreen size="md" showLabel label="Loading standings..." />
          ) : (
            <>
              {topThree.length > 0 && (
                <div className="grid gap-5 md:grid-cols-3">
                  {topThree.map((entry) => (
                    <Card key={entry.userId} padding="md" hoverable>
                      <div className="flex items-start justify-between gap-3">
                        <Badge
                          variant={entry.rank === 1 ? 'primary' : 'secondary'}
                          icon={entry.rank === 1 ? Trophy : Award}
                        >
                          Rank #{entry.rank}
                        </Badge>
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {formatCompletionTime(entry.completionTimeSeconds)}
                        </span>
                      </div>

                      <h3 className="mt-4 text-lg font-bold text-slate-900">
                        {entry.name}
                      </h3>

                      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
                        <span className="font-semibold text-indigo-600">
                          {entry.score} pts
                        </span>
                        <span className="text-slate-500">
                          {entry.correctAnswers} correct
                        </span>
                      </div>
                    </Card>
                  ))}
                </div>
              )}

              <Card
                title="Full Rankings"
                subtitle={
                  selectedComp?.quiz?.title
                    ? `Standings for ${selectedComp.quiz.title}`
                    : 'Participant standings'
                }
              >
                <Table
                  columns={columns}
                  data={leaderboard}
                  keyField="userId"
                  emptyTitle="No participants ranked yet"
                  emptyDescription="Scores will appear as participants join and submit answers."
                />
              </Card>
            </>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
