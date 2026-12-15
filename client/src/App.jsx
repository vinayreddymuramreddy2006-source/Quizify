import { useMemo, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import { BookOpen, Plus, Sparkles, Trash2 } from 'lucide-react';
import Badge from './components/Badge.jsx';
import Button from './components/Button.jsx';
import Card from './components/Card.jsx';
import ConfirmDialog from './components/ConfirmDialog.jsx';
import EmptyState from './components/EmptyState.jsx';
import Input from './components/Input.jsx';
import Loader from './components/Loader.jsx';
import Modal from './components/Modal.jsx';
import Pagination from './components/Pagination.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import SearchBar from './components/SearchBar.jsx';
import Select from './components/Select.jsx';
import Table from './components/Table.jsx';
import Textarea from './components/Textarea.jsx';
import { useAuth } from './context/AuthContext.jsx';
import AuthLayout from './layouts/AuthLayout.jsx';
import DashboardLayout from './layouts/DashboardLayout.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import CreateQuiz from './pages/CreateQuiz.jsx';
import Dashboard, { HostDashboard, StudentDashboard } from './pages/Dashboard.jsx';
import Home from './pages/Home.jsx';
import Leaderboard from './pages/Leaderboard.jsx';
import LiveLobby from './pages/LiveLobby.jsx';
import LiveQuiz from './pages/LiveQuiz.jsx';
import Login from './pages/Login.jsx';
import NotFound from './pages/NotFound.jsx';
import Performance from './pages/Performance.jsx';
import Profile from './pages/Profile.jsx';
import QuizAttempt from './pages/QuizAttempt.jsx';
import QuizDetails from './pages/QuizDetails.jsx';
import QuizHistory from './pages/QuizHistory.jsx';
import QuizLibrary from './pages/QuizLibrary.jsx';
import QuizResults from './pages/QuizResults.jsx';
import Register from './pages/Register.jsx';

const PREVIEW_ROWS = [
  { id: '1', title: 'React Hooks Deep Dive', category: 'Frontend', questions: 15, status: 'Published' },
  { id: '2', title: 'Node & Express Fundamentals', category: 'Backend', questions: 20, status: 'Draft' },
  { id: '3', title: 'MongoDB Aggregation Basics', category: 'Database', questions: 12, status: 'Published' },
];

function DevComponentPreview() {
  const [role, setRole] = useState('admin');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('frontend');
  const [titleInput, setTitleInput] = useState('');
  const [notes, setNotes] = useState('');
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState('title');
  const [sortOrder, setSortOrder] = useState('asc');
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [tableLoading, setTableLoading] = useState(false);
  const [showEmptyTable, setShowEmptyTable] = useState(false);

  const filteredRows = useMemo(() => {
    if (showEmptyTable) return [];
    const base = PREVIEW_ROWS.filter((row) =>
      row.title.toLowerCase().includes(search.toLowerCase())
    );
    return [...base].sort((a, b) => {
      const valA = String(a[sortBy] ?? '');
      const valB = String(b[sortBy] ?? '');
      return sortOrder === 'asc'
        ? valA.localeCompare(valB)
        : valB.localeCompare(valA);
    });
  }, [search, showEmptyTable, sortBy, sortOrder]);

  const columns = [
    { key: 'title', header: 'Quiz Title', sortable: true },
    { key: 'category', header: 'Category', sortable: true },
    { key: 'questions', header: 'Questions', align: 'center' },
    {
      key: 'status',
      header: 'Status',
      render: (value) => (
        <Badge variant={value === 'Published' ? 'success' : 'warning'} dot>
          {value}
        </Badge>
      ),
    },
  ];

  return (
    <DashboardLayout
      title="UI Component Preview"
      subtitle="Development preview verifying all reusable components, layouts, and role navigation."
      userRole={role}
      showSearch
      searchValue={search}
      onSearchChange={(e) => setSearch(e.target.value)}
      showSocketStatus
      headerActions={
        <>
          <Select
            aria-label="Preview role"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            options={[
              { value: 'student', label: 'Role: Student' },
              { value: 'host', label: 'Role: Host' },
              { value: 'admin', label: 'Role: Admin' },
            ]}
            className="w-44"
          />
          <Button leftIcon={Plus} onClick={() => setModalOpen(true)}>
            Open Modal
          </Button>
          <Button variant="danger" leftIcon={Trash2} onClick={() => setConfirmOpen(true)}>
            Confirm Dialog
          </Button>
        </>
      }
    >
      {/* Badges & Buttons */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Buttons & Loaders" subtitle="Variants, loading, and disabled states">
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary">Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Danger</Button>
            <Button loading loadingText="Saving...">
              Save
            </Button>
            <Button disabled>Disabled</Button>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-5 border-t border-slate-100 pt-4">
            <Loader size="sm" showLabel label="Spinner" />
            <Loader size="sm" variant="dots" showLabel label="Dots" />
          </div>
        </Card>

        <Card title="Badges" subtitle="Semantic status pills">
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge variant="default">Default</Badge>
            <Badge variant="primary" icon={Sparkles}>Primary</Badge>
            <Badge variant="secondary">Secondary</Badge>
            <Badge variant="success" dot>Published</Badge>
            <Badge variant="warning" dot>Draft</Badge>
            <Badge variant="danger">Blocked</Badge>
            <Badge variant="info">Student</Badge>
          </div>
        </Card>
      </div>

      {/* Form Controls */}
      <Card title="Form Controls & Validation" subtitle="Accessible labels, hints, errors, and disabled states">
        <div className="grid gap-5 md:grid-cols-2">
          <Input
            label="Quiz Title"
            placeholder="Enter quiz title"
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value)}
            required
            error={titleInput.length > 0 && titleInput.length < 4 ? 'Minimum 4 characters required.' : ''}
            hint="Use a clear, concise title for learners."
          />

          <Select
            label="Difficulty Level"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            options={[
              { value: 'frontend', label: 'Beginner' },
              { value: 'intermediate', label: 'Intermediate' },
              { value: 'advanced', label: 'Advanced' },
            ]}
            required
          />

          <Input
            label="Disabled Field"
            value="Read-only preset value"
            onChange={() => {}}
            disabled
          />

          <SearchBar
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter preview table..."
            className="self-end"
          />

          <div className="md:col-span-2">
            <Textarea
              label="Description"
              placeholder="Write instructions for quiz participants..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={200}
              showCount
              hint="Supports up to 200 characters."
            />
          </div>
        </div>
      </Card>

      {/* Table, EmptyState & Pagination */}
      <Card
        title="Responsive Table & Pagination"
        subtitle="Sorting, loading, and empty state controls"
        headerAction={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setTableLoading((prev) => !prev)}
            >
              {tableLoading ? 'Stop Loading' : 'Simulate Loading'}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowEmptyTable((prev) => !prev)}
            >
              {showEmptyTable ? 'Show Data' : 'Show Empty'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Table
            columns={columns}
            data={filteredRows}
            keyField="id"
            loading={tableLoading}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSort={(col, order) => {
              setSortBy(col);
              setSortOrder(order);
            }}
            emptyTitle="No matching quizzes"
            emptyDescription="Try clearing the search query or toggling sample rows back on."
            emptyAction={
              <Button size="sm" onClick={() => { setSearch(''); setShowEmptyTable(false); }}>
                Reset Filters
              </Button>
            }
          />
          <Pagination
            currentPage={page}
            totalPages={5}
            totalItems={48}
            pageSize={10}
            onPageChange={setPage}
          />
        </div>
      </Card>

      <EmptyState
        icon={BookOpen}
        title="Standalone EmptyState Component"
        description="Reusable empty placeholder with customizable icon, description, and action buttons."
        action={<Button size="sm">Create Item</Button>}
      />

      {/* Modals */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Reusable Modal"
        description="Supports Escape key closing, backdrop clicks, and accessible ARIA dialog attributes."
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Close
            </Button>
            <Button onClick={() => setModalOpen(false)}>Done</Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          This modal content scrolls independently when needed while locking background scroll.
        </p>
      </Modal>

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => setConfirmOpen(false)}
        title="Delete sample quiz?"
        message="This demonstrates the reusable ConfirmDialog composed on top of Modal and Button."
        confirmLabel="Yes, delete"
        variant="danger"
      />
    </DashboardLayout>
  );
}

function DevAuthPreview() {
  return (
    <AuthLayout
      title="Auth Layout Preview"
      subtitle="Reusable authentication layout with brand panel and responsive form card."
      footerText="Already have an account?"
      footerLinkLabel="Go to Component Preview"
      footerLinkTo="/dev/components"
    >
      <div className="space-y-4">
        <Input label="Email Address" type="email" placeholder="you@example.com" required />
        <Input label="Password" type="password" placeholder="Enter your password" required />
        <Button fullWidth>Continue</Button>
      </div>
    </AuthLayout>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* Role-aware default dashboard entry */}
      <Route element={<ProtectedRoute allowedRoles={['student', 'host', 'admin']} />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/quizzes" element={<QuizLibrary />} />
        <Route path="/quizzes/:id" element={<QuizDetails />} />
        <Route path="/quizzes/:id/attempt" element={<QuizAttempt />} />
        <Route path="/results" element={<QuizResults />} />
        <Route path="/results/:id" element={<QuizResults />} />
        <Route path="/live" element={<LiveLobby />} />
        <Route path="/live/:id" element={<LiveQuiz />} />
        <Route path="/leaderboard" element={<Leaderboard />} />
        <Route path="/profile" element={<Profile />} />
      </Route>

      {/* Student-only routes */}
      <Route element={<ProtectedRoute allowedRoles={['student']} fallbackPath="/dashboard" />}>
        <Route path="/student/dashboard" element={<StudentDashboard />} />
        <Route path="/history" element={<QuizHistory />} />
        <Route path="/performance" element={<Performance />} />
      </Route>

      {/* Host & Admin Quiz Authoring */}
      <Route element={<ProtectedRoute allowedRoles={['host', 'admin']} fallbackPath="/dashboard" />}>
        <Route path="/quizzes/create" element={<CreateQuiz />} />
        <Route path="/quizzes/:id/edit" element={<CreateQuiz />} />
      </Route>

      {/* Host-only routes */}
      <Route element={<ProtectedRoute allowedRoles={['host']} fallbackPath="/dashboard" />}>
        <Route path="/host/dashboard" element={<HostDashboard />} />
        <Route path="/question-bank" element={<QuizLibrary />} />
      </Route>

      {/* Admin-only routes */}
      <Route element={<ProtectedRoute allowedRoles={['admin']} fallbackPath="/dashboard" />}>
        <Route path="/admin" element={<AdminDashboard section="overview" />} />
        <Route path="/admin/users" element={<AdminDashboard section="users" />} />
        <Route path="/admin/hosts" element={<AdminDashboard section="hosts" />} />
        <Route path="/admin/quizzes" element={<AdminDashboard section="quizzes" />} />
        <Route path="/admin/stats" element={<AdminDashboard section="stats" />} />
        <Route path="/admin/settings" element={<AdminDashboard section="settings" />} />
      </Route>

      {import.meta.env.DEV && (
        <>
          <Route path="/dev/components" element={<DevComponentPreview />} />
          <Route path="/dev/auth-preview" element={<DevAuthPreview />} />
          <Route
            path="/dev/protected"
            element={
              <ProtectedRoute redirectTo="/dev/auth-preview">
                <DevComponentPreview />
              </ProtectedRoute>
            }
          />
        </>
      )}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
