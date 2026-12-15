import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Eye, History } from 'lucide-react';
import Badge from '../components/Badge.jsx';
import Button from '../components/Button.jsx';
import Card from '../components/Card.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Loader from '../components/Loader.jsx';
import Pagination from '../components/Pagination.jsx';
import {
  AnalyticsSummaryCards,
  formatDuration,
} from '../components/ResultAnalytics.jsx';
import SearchBar from '../components/SearchBar.jsx';
import Select from '../components/Select.jsx';
import Table from '../components/Table.jsx';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import api, { getApiErrorMessage } from '../services/api.js';
import { DashboardErrorBanner } from './Dashboard.jsx';

const DIFFICULTY_OPTIONS = [
  { value: 'all', label: 'All Difficulties' },
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
];

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'score_desc', label: 'Highest Percentage' },
  { value: 'accuracy_desc', label: 'Highest Accuracy' },
];

export default function QuizHistory() {
  const navigate = useNavigate();

  const [history, setHistory] = useState([]);
  const [summary, setSummary] = useState({
    totalAttempts: 0,
    averageScore: 0,
    averagePercentage: 0,
    accuracyPercentage: 0,
  });
  const [subjects, setSubjects] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });

  const [search, setSearch] = useState('');
  const [subject, setSubject] = useState('all');
  const [difficulty, setDifficulty] = useState('all');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/results/history', {
        params: {
          search: search.trim() || undefined,
          subject: subject !== 'all' ? subject : undefined,
          difficulty: difficulty !== 'all' ? difficulty : undefined,
          sort,
          page,
          limit: 10,
        },
      });
      setHistory(data.history || []);
      setSummary(
        data.summary || {
          totalAttempts: 0,
          averageScore: 0,
          averagePercentage: 0,
          accuracyPercentage: 0,
        }
      );
      setSubjects(data.filters?.subjects || []);
      setPagination(
        data.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 }
      );
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load quiz history.'));
    } finally {
      setLoading(false);
    }
  }, [search, subject, difficulty, sort, page]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const resetFilters = () => {
    setSearch('');
    setSubject('all');
    setDifficulty('all');
    setSort('newest');
    setPage(1);
  };

  const subjectOptions = [
    { value: 'all', label: 'All Subjects' },
    ...subjects.map((item) => ({ value: item, label: item })),
  ];

  const columns = [
    { key: 'quizTitle', header: 'Quiz' },
    { key: 'subject', header: 'Subject' },
    {
      key: 'difficulty',
      header: 'Difficulty',
      render: (value) => (
        <Badge variant="default" size="sm" className="capitalize">
          {value || 'beginner'}
        </Badge>
      ),
    },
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
      header: 'Result',
      align: 'right',
      render: (_, row) => (
        <Button
          size="sm"
          variant="outline"
          leftIcon={Eye}
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/results/${row.id}`);
          }}
        >
          Details
        </Button>
      ),
    },
  ];

  return (
    <DashboardLayout
      title="Quiz History"
      subtitle="Complete chronological log of your quiz attempts and detailed outcomes."
      userRole="student"
      headerActions={
        <Button leftIcon={BookOpen} onClick={() => navigate('/quizzes')}>
          Take a Quiz
        </Button>
      }
    >
      {loading && history.length === 0 ? (
        <Loader fullScreen size="lg" showLabel label="Loading quiz history..." />
      ) : error ? (
        <DashboardErrorBanner message={error} onRetry={fetchHistory} />
      ) : (
        <>
          <AnalyticsSummaryCards
            summary={{
              ...summary,
              highestPercentage: summary.averagePercentage,
              bestSubject: null,
            }}
          />

          <Card padding="md">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
              <div className="lg:col-span-2">
                <SearchBar
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search attempted quizzes..."
                />
              </div>

              <Select
                aria-label="Filter history by subject"
                value={subject}
                onChange={(e) => {
                  setSubject(e.target.value);
                  setPage(1);
                }}
                options={subjectOptions}
              />

              <Select
                aria-label="Filter history by difficulty"
                value={difficulty}
                onChange={(e) => {
                  setDifficulty(e.target.value);
                  setPage(1);
                }}
                options={DIFFICULTY_OPTIONS}
              />

              <Select
                aria-label="Sort quiz history"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(1);
                }}
                options={SORT_OPTIONS}
              />
            </div>
          </Card>

          {history.length === 0 ? (
            <EmptyState
              icon={History}
              title={
                summary.totalAttempts === 0
                  ? 'No quiz attempts recorded yet'
                  : 'No attempts match your filters'
              }
              description={
                summary.totalAttempts === 0
                  ? 'Once you submit a quiz, your full attempt history will be listed here.'
                  : 'Try adjusting your search query or clearing filters.'
              }
              action={
                summary.totalAttempts === 0 ? (
                  <Button onClick={() => navigate('/quizzes')}>Browse Quizzes</Button>
                ) : (
                  <Button variant="outline" onClick={resetFilters}>
                    Reset Filters
                  </Button>
                )
              }
            />
          ) : (
            <Card padding="none">
              <div className="p-5 space-y-4">
                <Table
                  columns={columns}
                  data={history}
                  keyField="id"
                  loading={loading}
                  onRowClick={(row) => navigate(`/results/${row.id}`)}
                />
                <Pagination
                  currentPage={pagination.page}
                  totalPages={pagination.totalPages}
                  totalItems={pagination.total}
                  pageSize={pagination.limit}
                  onPageChange={setPage}
                />
              </div>
            </Card>
          )}
        </>
      )}
    </DashboardLayout>
  );
}
