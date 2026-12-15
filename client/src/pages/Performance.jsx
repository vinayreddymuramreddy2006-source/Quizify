import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, RefreshCw } from 'lucide-react';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Loader from '../components/Loader.jsx';
import {
  AnalyticsSummaryCards,
  BestSubjectsCard,
  RecentActivityTable,
  ScoreProgressionChart,
  SubjectPerformanceChart,
} from '../components/ResultAnalytics.jsx';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import api, { getApiErrorMessage } from '../services/api.js';
import { DashboardErrorBanner } from './Dashboard.jsx';

export default function Performance() {
  const navigate = useNavigate();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/results/analytics');
      setAnalytics(data?.data || null);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load performance analytics.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const summary = analytics?.summary || {
    totalAttempts: 0,
    averageScore: 0,
    averagePercentage: 0,
    accuracyPercentage: 0,
    highestPercentage: 0,
    bestSubject: null,
  };
  const scoreProgression = analytics?.scoreProgression || [];
  const subjectPerformance = analytics?.subjectPerformance || [];
  const bestSubjects = analytics?.bestSubjects || [];
  const recentActivity = analytics?.recentActivity || [];

  return (
    <DashboardLayout
      title="Performance Analytics"
      subtitle="Track your score progression, subject mastery, and quiz-wise accuracy."
      userRole="student"
      headerActions={
        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="outline" leftIcon={RefreshCw} onClick={fetchAnalytics}>
            Refresh
          </Button>
          <Button leftIcon={BookOpen} onClick={() => navigate('/quizzes')}>
            Browse Quizzes
          </Button>
        </div>
      }
    >
      {loading ? (
        <Loader fullScreen size="lg" showLabel label="Loading performance analytics..." />
      ) : error ? (
        <DashboardErrorBanner message={error} onRetry={fetchAnalytics} />
      ) : summary.totalAttempts === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No completed quiz attempts yet"
          description="Complete your first quiz to unlock score progression charts, subject performance breakdowns, and accuracy tracking."
          action={
            <Button onClick={() => navigate('/quizzes')}>
              Start a Quiz
            </Button>
          }
        />
      ) : (
        <>
          <AnalyticsSummaryCards summary={summary} />

          <div className="grid gap-6 lg:grid-cols-2">
            <ScoreProgressionChart data={scoreProgression} />
            <SubjectPerformanceChart data={subjectPerformance} />
          </div>

          <BestSubjectsCard subjects={bestSubjects} />

          <RecentActivityTable
            data={recentActivity}
            onViewResult={(resultId) => navigate(`/results/${resultId}`)}
            emptyAction={
              <Button size="sm" onClick={() => navigate('/quizzes')}>
                Explore Quizzes
              </Button>
            }
          />
        </>
      )}
    </DashboardLayout>
  );
}
