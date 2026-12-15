import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Award,
  BookOpen,
  CheckCircle2,
  Edit3,
  Eye,
  GraduationCap,
  HelpCircle,
  Presentation,
  Radio,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import Badge from '../components/Badge.jsx';
import Button from '../components/Button.jsx';
import Card from '../components/Card.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Loader from '../components/Loader.jsx';
import Pagination from '../components/Pagination.jsx';
import SearchBar from '../components/SearchBar.jsx';
import Select from '../components/Select.jsx';
import Table from '../components/Table.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import api, { getApiErrorMessage } from '../services/api.js';
import {
  BarChartCard,
  DashboardErrorBanner,
  DonutBreakdownCard,
  StatCard,
} from './Dashboard.jsx';

const ROLE_BADGE = {
  admin: 'secondary',
  host: 'primary',
  student: 'info',
};

const ACCOUNT_STATUS_BADGE = {
  active: 'success',
  inactive: 'default',
  suspended: 'danger',
  pending: 'warning',
};

const QUIZ_STATUS_BADGE = {
  published: 'success',
  draft: 'warning',
  archived: 'default',
};

const COMP_STATUS_BADGE = {
  waiting: 'warning',
  active: 'success',
  completed: 'default',
  cancelled: 'danger',
};

function AdminOverviewSection() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchAdminDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/admin/dashboard');
      setData(response.data?.data || null);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load admin dashboard.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAdminDashboard();
  }, [fetchAdminDashboard]);

  if (loading) {
    return <Loader fullScreen size="lg" showLabel label="Loading platform analytics..." />;
  }

  if (error) {
    return <DashboardErrorBanner message={error} onRetry={fetchAdminDashboard} />;
  }

  const stats = data?.stats || {
    totalUsers: 0,
    totalStudents: 0,
    totalHosts: 0,
    totalQuizzes: 0,
    totalAttempts: 0,
    activeCompetitions: 0,
  };

  const activityColumns = [
    { key: 'studentName', header: 'Student' },
    { key: 'quizTitle', header: 'Quiz' },
    { key: 'subject', header: 'Subject' },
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
      key: 'submittedAt',
      header: 'Submitted',
      render: (value) => (value ? new Date(value).toLocaleDateString() : '—'),
    },
  ];

  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          title="Total Users"
          value={stats.totalUsers}
          subtitle="Registered platform accounts"
          icon={Users}
          accent="indigo"
        />
        <StatCard
          title="Total Students"
          value={stats.totalStudents}
          subtitle="Learner accounts"
          icon={GraduationCap}
          accent="sky"
        />
        <StatCard
          title="Total Hosts"
          value={stats.totalHosts}
          subtitle="Quiz creators & moderators"
          icon={Presentation}
          accent="violet"
        />
        <StatCard
          title="Total Quizzes"
          value={stats.totalQuizzes}
          subtitle={`${stats.publishedQuizzes || 0} published`}
          icon={BookOpen}
          accent="emerald"
        />
        <StatCard
          title="Total Attempts"
          value={stats.totalAttempts}
          subtitle="Submitted quiz attempts"
          icon={CheckCircle2}
          accent="amber"
        />
        <StatCard
          title="Active Competitions"
          value={stats.activeCompetitions}
          subtitle="Waiting or live rooms"
          icon={Radio}
          accent="indigo"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <DonutBreakdownCard
          title="Users by Role"
          subtitle="Breakdown of registered accounts"
          items={data?.userBreakdown || []}
          emptyTitle="No users found"
          emptyDescription="Registered user counts will appear here."
        />

        <DonutBreakdownCard
          title="Quizzes by Status"
          subtitle="Published, draft, and archived quizzes"
          items={data?.quizBreakdown || []}
          emptyTitle="No quizzes created yet"
          emptyDescription="Quiz publication distribution will appear here."
        />
      </div>

      <BarChartCard
        title="Attempts by Subject"
        subtitle="Total quiz attempts across subjects"
        data={data?.attemptsBySubject || []}
        labelKey="subject"
        valueKey="attempts"
        emptyTitle="No attempts recorded yet"
        emptyDescription="Subject attempt volume will appear once students submit quizzes."
      />

      <Card title="Recent Platform Activity" subtitle="Latest quiz attempts across Quizify">
        <Table
          columns={activityColumns}
          data={data?.recentActivity || []}
          keyField="id"
          emptyTitle="No quiz attempts yet"
          emptyDescription="Recent submissions across the platform will display here."
        />
      </Card>
    </>
  );
}

function AdminUsersSection({ fixedRole = null }) {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState(fixedRole || 'all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  useEffect(() => {
    setRoleFilter(fixedRole || 'all');
    setPage(1);
  }, [fixedRole]);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/admin/users', {
        params: {
          search: search.trim() || undefined,
          role: (fixedRole || roleFilter) !== 'all' ? fixedRole || roleFilter : undefined,
          status: statusFilter !== 'all' ? statusFilter : undefined,
          page,
          limit: 12,
        },
      });
      setUsers(data.users || []);
      setPagination(data.pagination || { page: 1, limit: 12, total: 0, totalPages: 1 });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load users.'));
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, fixedRole, statusFilter, page]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleConfirmStatusChange = async () => {
    if (!confirmTarget) return;
    setUpdatingStatus(true);
    setError('');
    try {
      await api.patch(`/admin/users/${confirmTarget.user.id}/status`, {
        accountStatus: confirmTarget.nextStatus,
      });
      setConfirmTarget(null);
      await fetchUsers();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update account status.'));
      setConfirmTarget(null);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const columns = [
    { key: 'name', header: 'Name' },
    { key: 'email', header: 'Email' },
    {
      key: 'role',
      header: 'Role',
      render: (value) => (
        <Badge variant={ROLE_BADGE[value] || 'default'} size="sm" className="capitalize">
          {value}
        </Badge>
      ),
    },
    {
      key: 'activity',
      header: 'Activity',
      render: (_, row) =>
        row.role === 'host'
          ? `${row.quizzesCreated} quizzes`
          : row.role === 'student'
            ? `${row.attemptsCount} attempts`
            : 'Administrator',
    },
    {
      key: 'accountStatus',
      header: 'Status',
      render: (value) => (
        <Badge
          variant={ACCOUNT_STATUS_BADGE[value] || 'default'}
          size="sm"
          dot
          className="capitalize"
        >
          {value}
        </Badge>
      ),
    },
    {
      key: 'createdAt',
      header: 'Joined',
      render: (value) => (value ? new Date(value).toLocaleDateString() : '—'),
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (_, row) => {
        const isSelf = row.id === currentUser?._id || row.id === currentUser?.id;
        const isActive = row.accountStatus === 'active';
        return (
          <Button
            size="sm"
            variant={isActive ? 'outline' : 'secondary'}
            disabled={isSelf}
            leftIcon={isActive ? UserX : UserCheck}
            onClick={() =>
              setConfirmTarget({
                user: row,
                nextStatus: isActive ? 'inactive' : 'active',
              })
            }
          >
            {isSelf ? 'Current Admin' : isActive ? 'Deactivate' : 'Activate'}
          </Button>
        );
      },
    },
  ];

  return (
    <div className="space-y-5">
      <Card padding="md">
        <div className="grid gap-4 md:grid-cols-3">
          <SearchBar
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by name or email..."
          />

          {!fixedRole && (
            <Select
              aria-label="Filter users by role"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'All Roles' },
                { value: 'student', label: 'Students' },
                { value: 'host', label: 'Hosts' },
                { value: 'admin', label: 'Admins' },
              ]}
            />
          )}

          <Select
            aria-label="Filter users by account status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
              { value: 'suspended', label: 'Suspended' },
            ]}
          />
        </div>
      </Card>

      {error && <DashboardErrorBanner message={error} onRetry={fetchUsers} />}

      <Card padding="none">
        <div className="space-y-4 p-5">
          <Table
            columns={columns}
            data={users}
            keyField="id"
            loading={loading}
            emptyTitle="No matching users found"
            emptyDescription="Try clearing the search query or adjusting role/status filters."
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

      <ConfirmDialog
        isOpen={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={handleConfirmStatusChange}
        loading={updatingStatus}
        variant={confirmTarget?.nextStatus === 'inactive' ? 'warning' : 'primary'}
        title={
          confirmTarget?.nextStatus === 'inactive'
            ? 'Deactivate account?'
            : 'Activate account?'
        }
        message={
          confirmTarget
            ? `Are you sure you want to set ${confirmTarget.user.name} (${confirmTarget.user.email}) to ${confirmTarget.nextStatus}?`
            : ''
        }
        confirmLabel={
          confirmTarget?.nextStatus === 'inactive' ? 'Deactivate' : 'Activate'
        }
      />
    </div>
  );
}

function AdminQuizzesSection() {
  const navigate = useNavigate();
  const [quizzes, setQuizzes] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [difficultyFilter, setDifficultyFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchQuizzes = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/admin/quizzes', {
        params: {
          search: search.trim() || undefined,
          status: statusFilter !== 'all' ? statusFilter : undefined,
          difficulty: difficultyFilter !== 'all' ? difficultyFilter : undefined,
          page,
          limit: 12,
        },
      });
      setQuizzes(data.quizzes || []);
      setPagination(data.pagination || { page: 1, limit: 12, total: 0, totalPages: 1 });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load quizzes.'));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, difficultyFilter, page]);

  useEffect(() => {
    fetchQuizzes();
  }, [fetchQuizzes]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/quizzes/${deleteTarget._id}`);
      setDeleteTarget(null);
      await fetchQuizzes();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete quiz.'));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    { key: 'title', header: 'Quiz Title' },
    { key: 'subject', header: 'Subject' },
    {
      key: 'host',
      header: 'Host',
      render: (value) => value?.name || 'Host',
    },
    {
      key: 'questionCount',
      header: 'Questions',
      align: 'center',
    },
    {
      key: 'attemptCount',
      header: 'Attempts',
      align: 'center',
    },
    {
      key: 'publicationStatus',
      header: 'Status',
      render: (value) => (
        <Badge
          variant={QUIZ_STATUS_BADGE[value] || 'default'}
          size="sm"
          dot
          className="capitalize"
        >
          {value}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (_, row) => (
        <div className="inline-flex items-center gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            leftIcon={Eye}
            onClick={() => navigate(`/quizzes/${row._id}`)}
          >
            View
          </Button>
          <Button
            size="sm"
            variant="outline"
            leftIcon={Edit3}
            onClick={() => navigate(`/quizzes/${row._id}/edit`)}
          >
            Edit
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-label={`Delete ${row.title}`}
            onClick={() => setDeleteTarget(row)}
            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <Card padding="md">
        <div className="grid gap-4 md:grid-cols-3">
          <SearchBar
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search quizzes by title, subject, or category..."
          />
          <Select
            aria-label="Filter quizzes by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'published', label: 'Published' },
              { value: 'draft', label: 'Draft' },
              { value: 'archived', label: 'Archived' },
            ]}
          />
          <Select
            aria-label="Filter quizzes by difficulty"
            value={difficultyFilter}
            onChange={(e) => {
              setDifficultyFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Difficulties' },
              { value: 'beginner', label: 'Beginner' },
              { value: 'intermediate', label: 'Intermediate' },
              { value: 'advanced', label: 'Advanced' },
            ]}
          />
        </div>
      </Card>

      {error && <DashboardErrorBanner message={error} onRetry={fetchQuizzes} />}

      <Card padding="none">
        <div className="space-y-4 p-5">
          <Table
            columns={columns}
            data={quizzes}
            keyField="_id"
            loading={loading}
            emptyTitle="No quizzes found"
            emptyDescription="No platform quizzes match your current filters."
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

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        variant="danger"
        title="Delete quiz?"
        message={`Permanently delete "${deleteTarget?.title || ''}" and all associated questions and attempt records?`}
        confirmLabel="Delete Quiz"
      />
    </div>
  );
}

function AdminStatsSection() {
  const [statsData, setStatsData] = useState(null);
  const [competitions, setCompetitions] = useState([]);
  const [compStatusFilter, setCompStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchStats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [statsRes, compsRes] = await Promise.all([
        api.get('/admin/stats'),
        api.get('/admin/competitions', {
          params: {
            status: compStatusFilter !== 'all' ? compStatusFilter : undefined,
            limit: 20,
          },
        }),
      ]);
      setStatsData(statsRes.data?.data || null);
      setCompetitions(compsRes.data?.competitions || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load platform statistics.'));
    } finally {
      setLoading(false);
    }
  }, [compStatusFilter]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  if (loading) {
    return <Loader fullScreen size="lg" showLabel label="Loading platform statistics..." />;
  }

  if (error) {
    return <DashboardErrorBanner message={error} onRetry={fetchStats} />;
  }

  const totals = statsData?.totals || {};
  const attemptsBySubject = statsData?.attemptsBySubject || [];
  const topQuizzes = statsData?.topQuizzes || [];
  const recentQuizActivities = statsData?.recentQuizActivities || [];

  const competitionColumns = [
    {
      key: 'pin',
      header: 'PIN',
      render: (value) => (
        <Badge variant="primary" size="sm" className="font-mono">
          {value}
        </Badge>
      ),
    },
    { key: 'quizTitle', header: 'Quiz' },
    { key: 'hostName', header: 'Host' },
    {
      key: 'participantCount',
      header: 'Participants',
      render: (value, row) => `${value} / ${row.maxParticipants}`,
    },
    {
      key: 'status',
      header: 'Status',
      render: (value) => (
        <Badge variant={COMP_STATUS_BADGE[value] || 'default'} size="sm" dot className="capitalize">
          {value}
        </Badge>
      ),
    },
    {
      key: 'createdAt',
      header: 'Created',
      render: (value) => (value ? new Date(value).toLocaleDateString() : '—'),
    },
  ];

  const quizActivityColumns = [
    { key: 'studentName', header: 'Student' },
    { key: 'quizTitle', header: 'Quiz' },
    { key: 'subject', header: 'Subject' },
    {
      key: 'score',
      header: 'Score',
      render: (value, row) => `${value} / ${row.totalMarks}`,
    },
    {
      key: 'accuracy',
      header: 'Accuracy',
      render: (value) => `${value}%`,
    },
    {
      key: 'submittedAt',
      header: 'Submitted',
      render: (value) => (value ? new Date(value).toLocaleDateString() : '—'),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Active Users"
          value={totals.activeUsers || 0}
          subtitle={`${totals.inactiveUsers || 0} inactive/suspended`}
          icon={Users}
          accent="indigo"
        />
        <StatCard
          title="Total Questions"
          value={totals.totalQuestions || 0}
          subtitle={`Across ${totals.totalQuizzes || 0} quizzes`}
          icon={HelpCircle}
          accent="violet"
        />
        <StatCard
          title="Platform Avg Accuracy"
          value={`${totals.averagePlatformAccuracy || 0}%`}
          subtitle={`${totals.totalAttempts || 0} total attempts`}
          icon={Award}
          accent="emerald"
        />
        <StatCard
          title="Live Competitions"
          value={totals.totalCompetitions || 0}
          subtitle={`${totals.activeCompetitions || 0} currently active`}
          icon={Radio}
          accent="amber"
        />
      </div>

      {/* Subject Attempts Recharts BarChart & Top Quizzes */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          title="Attempts & Accuracy by Subject"
          subtitle="Platform-wide engagement across subjects"
        >
          {attemptsBySubject.length === 0 ? (
            <EmptyState
              icon={Activity}
              title="No subject attempts yet"
              description="Subject chart will populate as students submit quizzes."
              className="border-0 py-8"
            />
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={attemptsBySubject} margin={{ top: 10, right: 16, left: -12, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="subject" tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="attempts" name="Attempts" fill="#4f46e5" radius={[6, 6, 0, 0]} maxBarSize={44} />
                  <Bar dataKey="averageAccuracy" name="Avg Accuracy %" fill="#8b5cf6" radius={[6, 6, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card title="Most Attempted Quizzes" subtitle="Top quizzes by student submissions">
          {topQuizzes.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No quiz attempts recorded"
              description="Popular quizzes will rank here once attempts are submitted."
              className="border-0 py-8"
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {topQuizzes.map((qz, idx) => (
                <li key={qz.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      #{idx + 1} · {qz.title}
                    </p>
                    <p className="text-xs text-slate-500">
                      {qz.subject} · Avg score {qz.avgScore}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant="primary" size="sm">
                      {qz.attempts} attempts
                    </Badge>
                    <Badge variant="success" size="sm">
                      {qz.avgAccuracy}%
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Live Competition Activity Monitor */}
      <Card
        title="Competition Activities"
        subtitle="Real-time and completed live competition rooms"
        headerAction={
          <div className="w-44">
            <Select
              aria-label="Filter competitions by status"
              value={compStatusFilter}
              onChange={(e) => setCompStatusFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Statuses' },
                { value: 'waiting', label: 'Waiting' },
                { value: 'active', label: 'Active' },
                { value: 'completed', label: 'Completed' },
              ]}
            />
          </div>
        }
      >
        <Table
          columns={competitionColumns}
          data={competitions}
          keyField="id"
          emptyTitle="No live competitions found"
          emptyDescription="Live competitions created by hosts will appear here."
        />
      </Card>

      {/* Quiz Activities */}
      <Card title="Recent Quiz Activities" subtitle="Latest evaluated student submissions">
        <Table
          columns={quizActivityColumns}
          data={recentQuizActivities}
          keyField="id"
          emptyTitle="No recent quiz activities"
        />
      </Card>
    </div>
  );
}

function AdminSettingsSection() {
  const navigate = useNavigate();
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Card
        title="Platform Security Policies"
        subtitle="Active authentication and authorization safeguards"
      >
        <ul className="space-y-3 text-sm text-slate-600">
          <li className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <span>Public Admin Registration</span>
            <Badge variant="danger">Disabled</Badge>
          </li>
          <li className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <span>JWT Session Storage</span>
            <Badge variant="success">HTTP-Only Cookie</Badge>
          </li>
          <li className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <span>CSRF Protection</span>
            <Badge variant="success">Double-Submit Token</Badge>
          </li>
          <li className="flex items-center justify-between">
            <span>Backend Quiz Evaluation</span>
            <Badge variant="primary">Enforced</Badge>
          </li>
        </ul>
      </Card>

      <Card title="Quick Admin Shortcuts" subtitle="Jump directly to management workspaces">
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" leftIcon={Users} onClick={() => navigate('/admin/users')}>
            User Management
          </Button>
          <Button variant="outline" leftIcon={ShieldCheck} onClick={() => navigate('/admin/hosts')}>
            Host Management
          </Button>
          <Button variant="outline" leftIcon={BookOpen} onClick={() => navigate('/admin/quizzes')}>
            Quiz Management
          </Button>
          <Button variant="primary" leftIcon={Activity} onClick={() => navigate('/admin/stats')}>
            Platform Statistics
          </Button>
        </div>
      </Card>
    </div>
  );
}

const SECTION_META = {
  overview: {
    title: 'Admin Dashboard',
    subtitle: 'Platform-wide overview and activity',
  },
  users: {
    title: 'User Management',
    subtitle: 'View, search, filter, activate, and deactivate student and host accounts.',
  },
  hosts: {
    title: 'Host Management',
    subtitle: 'Manage quiz hosts, monitor authored quizzes, and control account status.',
  },
  quizzes: {
    title: 'Quiz Management',
    subtitle: 'Inspect, edit, and moderate all quizzes across the platform.',
  },
  stats: {
    title: 'Platform Statistics',
    subtitle: 'Monitor quiz submissions, subject trends, and live competition activities.',
  },
  settings: {
    title: 'Platform Settings',
    subtitle: 'Security configuration overview and administrative controls.',
  },
};

export default function AdminDashboard({ section = 'overview' }) {
  const { user } = useAuth();
  const [refreshTick, setRefreshTick] = useState(0);
  const meta = SECTION_META[section] || SECTION_META.overview;

  return (
    <DashboardLayout
      title={meta.title}
      subtitle={
        section === 'overview' && user?.name
          ? `Signed in as ${user.name} · ${meta.subtitle}`
          : meta.subtitle
      }
      userRole="admin"
      headerActions={
        <Button
          variant="outline"
          leftIcon={RefreshCw}
          onClick={() => setRefreshTick((prev) => prev + 1)}
        >
          Refresh
        </Button>
      }
    >
      {section === 'overview' && <AdminOverviewSection key={`ov-${refreshTick}`} />}
      {section === 'users' && <AdminUsersSection key={`usr-${refreshTick}`} />}
      {section === 'hosts' && (
        <AdminUsersSection key={`hst-${refreshTick}`} fixedRole="host" />
      )}
      {section === 'quizzes' && <AdminQuizzesSection key={`qz-${refreshTick}`} />}
      {section === 'stats' && <AdminStatsSection key={`st-${refreshTick}`} />}
      {section === 'settings' && <AdminSettingsSection />}
    </DashboardLayout>
  );
}
