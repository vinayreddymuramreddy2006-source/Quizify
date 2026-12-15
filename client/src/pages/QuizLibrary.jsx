import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Clock,
  Edit3,
  Eye,
  FilePlus2,
  HelpCircle,
  Send,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import Badge from '../components/Badge.jsx';
import Button from '../components/Button.jsx';
import Card from '../components/Card.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Loader from '../components/Loader.jsx';
import Modal from '../components/Modal.jsx';
import Pagination from '../components/Pagination.jsx';
import SearchBar from '../components/SearchBar.jsx';
import Select from '../components/Select.jsx';
import Table from '../components/Table.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import api, { getApiErrorMessage } from '../services/api.js';
import { DashboardErrorBanner } from './Dashboard.jsx';

const DIFFICULTY_OPTIONS = [
  { value: 'all', label: 'All Difficulties' },
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
];

const STATUS_OPTIONS = [
  { value: 'all', label: 'All Statuses' },
  { value: 'published', label: 'Published' },
  { value: 'draft', label: 'Draft' },
  { value: 'archived', label: 'Archived' },
];

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'title_asc', label: 'Title (A–Z)' },
  { value: 'title_desc', label: 'Title (Z–A)' },
  { value: 'duration_asc', label: 'Shortest Duration' },
  { value: 'duration_desc', label: 'Longest Duration' },
  { value: 'marks_desc', label: 'Highest Marks' },
];

const DIFFICULTY_VARIANT = {
  beginner: 'success',
  intermediate: 'warning',
  advanced: 'danger',
};

const STATUS_VARIANT = {
  published: 'success',
  draft: 'warning',
  archived: 'default',
};

function formatDurationSeconds(seconds) {
  const secs = Number(seconds) || 0;
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return mins > 0 ? `${mins}m ${rem}s` : `${rem}s`;
}

export function QuizParticipantsModal({ isOpen, onClose, quizId, quizTitle }) {
  const [participants, setParticipants] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchParticipants = useCallback(async () => {
    if (!quizId || !isOpen) return;
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/quizzes/${quizId}/participants`);
      setParticipants(data.participants || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load quiz participants.'));
    } finally {
      setLoading(false);
    }
  }, [quizId, isOpen]);

  useEffect(() => {
    fetchParticipants();
  }, [fetchParticipants]);

  const columns = [
    { key: 'name', header: 'Participant' },
    { key: 'email', header: 'Email' },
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
      key: 'timeTaken',
      header: 'Time Taken',
      render: (value) => formatDurationSeconds(value),
    },
    {
      key: 'submittedAt',
      header: 'Submitted',
      render: (value) =>
        value ? new Date(value).toLocaleDateString() : '—',
    },
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      title={`Participants${quizTitle ? ` · ${quizTitle}` : ''}`}
      description="Learners who have submitted attempts for this quiz."
      footer={
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
      }
    >
      {error ? (
        <DashboardErrorBanner message={error} onRetry={fetchParticipants} />
      ) : (
        <Table
          columns={columns}
          data={participants}
          keyField="id"
          loading={loading}
          emptyTitle="No participants yet"
          emptyDescription="Once learners complete this quiz, their scores and accuracy will appear here."
        />
      )}
    </Modal>
  );
}

export default function QuizLibrary() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const isHostOrAdmin = user?.role === 'host' || user?.role === 'admin';
  const [scope, setScope] = useState(
    user?.role === 'host' ? 'mine' : user?.role === 'admin' ? 'all' : 'published'
  );

  const [quizzes, setQuizzes] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0, limit: 9 });

  const [search, setSearch] = useState('');
  const [subject, setSubject] = useState('all');
  const [category, setCategory] = useState('all');
  const [difficulty, setDifficulty] = useState('all');
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionBusyId, setActionBusyId] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [participantsModalQuiz, setParticipantsModalQuiz] = useState(null);

  const fetchQuizzes = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        search: search.trim() || undefined,
        subject: subject !== 'all' ? subject : undefined,
        category: category !== 'all' ? category : undefined,
        difficulty: difficulty !== 'all' ? difficulty : undefined,
        status: isHostOrAdmin && scope !== 'published' && status !== 'all' ? status : undefined,
        sort,
        scope: isHostOrAdmin ? scope : undefined,
        page,
        limit: 9,
      };

      const { data } = await api.get('/quizzes', { params });
      setQuizzes(data.quizzes || []);
      setSubjects(data.filters?.subjects || []);
      setCategories(data.filters?.categories || []);
      setPagination(data.pagination || { page: 1, totalPages: 1, total: 0, limit: 9 });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load quizzes.'));
    } finally {
      setLoading(false);
    }
  }, [search, subject, category, difficulty, status, sort, scope, page, isHostOrAdmin]);

  useEffect(() => {
    fetchQuizzes();
  }, [fetchQuizzes]);

  const resetFilters = () => {
    setSearch('');
    setSubject('all');
    setCategory('all');
    setDifficulty('all');
    setStatus('all');
    setSort('newest');
    setPage(1);
  };

  const handleTogglePublish = async (quiz) => {
    const nextStatus = quiz.publicationStatus === 'published' ? 'draft' : 'published';
    setActionBusyId(quiz._id);
    setError('');
    try {
      await api.put(`/quizzes/${quiz._id}`, { publicationStatus: nextStatus });
      await fetchQuizzes();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update publication status.'));
    } finally {
      setActionBusyId(null);
    }
  };

  const handleDeleteQuiz = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      await api.delete(`/quizzes/${deleteTarget._id}`);
      setDeleteTarget(null);
      await fetchQuizzes();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete quiz.'));
    } finally {
      setDeleting(false);
    }
  };

  const subjectSelectOptions = [
    { value: 'all', label: 'All Subjects' },
    ...subjects.map((item) => ({ value: item, label: item })),
  ];

  const categorySelectOptions = [
    { value: 'all', label: 'All Categories' },
    ...categories.map((item) => ({ value: item, label: item })),
  ];

  const pageTitle =
    user?.role === 'host' && scope === 'mine'
      ? 'My Quizzes'
      : user?.role === 'admin'
        ? 'Quiz Management'
        : 'Quiz Library';

  const pageSubtitle =
    user?.role === 'host' && scope === 'mine'
      ? 'Create, edit, publish, and monitor participant results for your quizzes.'
      : 'Browse published quizzes, filter by topic or difficulty, and start learning.';

  return (
    <DashboardLayout
      title={pageTitle}
      subtitle={pageSubtitle}
      headerActions={
        isHostOrAdmin && (
          <div className="flex flex-wrap items-center gap-2.5">
            {user?.role === 'host' && (
              <Button
                variant="outline"
                onClick={() => {
                  setScope((prev) => (prev === 'mine' ? 'published' : 'mine'));
                  setPage(1);
                }}
              >
                {scope === 'mine' ? 'Browse Public Library' : 'View My Quizzes'}
              </Button>
            )}
            <Button leftIcon={FilePlus2} onClick={() => navigate('/quizzes/create')}>
              Create Quiz
            </Button>
          </div>
        )
      }
    >
      {/* Search, Filters & Sort */}
      <Card padding="md">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <SearchBar
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search quizzes by title, subject, or topic..."
            />
          </div>

          <Select
            aria-label="Filter by subject"
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value);
              setPage(1);
            }}
            options={subjectSelectOptions}
          />

          <Select
            aria-label="Filter by category"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            options={categorySelectOptions}
          />

          <Select
            aria-label="Filter by difficulty"
            value={difficulty}
            onChange={(e) => {
              setDifficulty(e.target.value);
              setPage(1);
            }}
            options={DIFFICULTY_OPTIONS}
          />

          <Select
            aria-label="Sort quizzes"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            options={SORT_OPTIONS}
          />
        </div>

        {isHostOrAdmin && scope !== 'published' && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <div className="w-48">
              <Select
                aria-label="Filter by publication status"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
                options={STATUS_OPTIONS}
              />
            </div>
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              Reset Filters
            </Button>
          </div>
        )}
      </Card>

      {error && <DashboardErrorBanner message={error} onRetry={fetchQuizzes} />}

      {loading ? (
        <Loader fullScreen size="lg" showLabel label="Loading quizzes..." />
      ) : quizzes.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No quizzes match your filters"
          description={
            isHostOrAdmin && scope === 'mine'
              ? 'Create a new quiz or adjust your search and filter criteria.'
              : 'No published quizzes matched your search. Try resetting the filters.'
          }
          action={
            isHostOrAdmin && scope === 'mine' ? (
              <Button leftIcon={FilePlus2} onClick={() => navigate('/quizzes/create')}>
                Create Quiz
              </Button>
            ) : (
              <Button variant="outline" onClick={resetFilters}>
                Reset Filters
              </Button>
            )
          }
        />
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {quizzes.map((quiz) => {
              const ownsQuiz =
                user?.role === 'admin' ||
                quiz.host?._id === user?._id ||
                quiz.host?._id === user?.id;

              return (
                <Card
                  key={quiz._id}
                  hoverable
                  padding="md"
                  className="flex flex-col justify-between"
                  bodyClassName="flex flex-1 flex-col justify-between space-y-5"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="primary" size="sm">
                          {quiz.subject}
                        </Badge>
                        <Badge variant="default" size="sm">
                          {quiz.category}
                        </Badge>
                      </div>
                      <Badge
                        variant={DIFFICULTY_VARIANT[quiz.difficulty] || 'default'}
                        size="sm"
                        className="capitalize"
                      >
                        {quiz.difficulty}
                      </Badge>
                    </div>

                    <h3 className="mt-3.5 text-lg font-bold text-slate-900">
                      {quiz.title}
                    </h3>

                    <p className="mt-1.5 line-clamp-2 text-sm text-slate-500">
                      {quiz.description || 'No description provided.'}
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                      <div className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                        <span>{quiz.duration} min</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <HelpCircle className="h-3.5 w-3.5 text-violet-600" aria-hidden="true" />
                        <span>{quiz.questionCount || 0} Qs</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Trophy className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                        <span>{quiz.totalMarks} pts</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>Host: {quiz.host?.name || 'Quizify Host'}</span>
                      {ownsQuiz && (
                        <Badge
                          variant={STATUS_VARIANT[quiz.publicationStatus] || 'default'}
                          size="sm"
                          dot
                          className="capitalize"
                        >
                          {quiz.publicationStatus}
                        </Badge>
                      )}
                    </div>

                    {ownsQuiz && scope !== 'published' ? (
                      <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                        <Button
                          size="sm"
                          variant="outline"
                          leftIcon={Edit3}
                          onClick={() => navigate(`/quizzes/${quiz._id}/edit`)}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant={
                            quiz.publicationStatus === 'published'
                              ? 'secondary'
                              : 'primary'
                          }
                          leftIcon={Send}
                          loading={actionBusyId === quiz._id}
                          onClick={() => handleTogglePublish(quiz)}
                        >
                          {quiz.publicationStatus === 'published'
                            ? 'Unpublish'
                            : 'Publish'}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          leftIcon={Users}
                          onClick={() => setParticipantsModalQuiz(quiz)}
                        >
                          {quiz.participantCount || 0}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Delete ${quiz.title}`}
                          onClick={() => setDeleteTarget(quiz)}
                          className="ml-auto text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 border-t border-slate-100 pt-3">
                        <Button
                          fullWidth
                          rightIcon={ArrowRight}
                          leftIcon={Eye}
                          onClick={() => navigate(`/quizzes/${quiz._id}`)}
                        >
                          View Details
                        </Button>
                      </div>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>

          <Pagination
            currentPage={pagination.page}
            totalPages={pagination.totalPages}
            totalItems={pagination.total}
            pageSize={pagination.limit}
            onPageChange={setPage}
          />
        </>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteQuiz}
        loading={deleting}
        title="Delete quiz?"
        message={`This will permanently delete "${deleteTarget?.title || ''}" along with its questions and attempt records.`}
        confirmLabel="Delete Quiz"
        variant="danger"
      />

      <QuizParticipantsModal
        isOpen={Boolean(participantsModalQuiz)}
        onClose={() => setParticipantsModalQuiz(null)}
        quizId={participantsModalQuiz?._id}
        quizTitle={participantsModalQuiz?.title}
      />
    </DashboardLayout>
  );
}
