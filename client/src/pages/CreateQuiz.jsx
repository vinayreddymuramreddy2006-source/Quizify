import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Edit3,
  Plus,
  Save,
  Send,
  Trash2,
  Users,
} from 'lucide-react';
import Badge from '../components/Badge.jsx';
import Button from '../components/Button.jsx';
import Card from '../components/Card.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Input from '../components/Input.jsx';
import Loader from '../components/Loader.jsx';
import Modal from '../components/Modal.jsx';
import Select from '../components/Select.jsx';
import Textarea from '../components/Textarea.jsx';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import api, { getApiErrorMessage } from '../services/api.js';
import { QuizParticipantsModal } from './QuizLibrary.jsx';

const createEmptyQuestionForm = () => ({
  questionText: '',
  options: ['', '', '', ''],
  correctAnswer: '',
  marks: 1,
  explanation: '',
});

const createClientQuestionKey = () =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const DIFFICULTY_OPTIONS = [
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
];

export default function CreateQuiz() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEditMode = Boolean(id);

  const [quizForm, setQuizForm] = useState({
    title: '',
    description: '',
    instructions: '',
    subject: '',
    category: '',
    difficulty: 'beginner',
    duration: 15,
    publicationStatus: 'draft',
  });
  const [questions, setQuestions] = useState([]);

  const [loading, setLoading] = useState(isEditMode);
  const [saving, setSaving] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Question modal state
  const [questionModalOpen, setQuestionModalOpen] = useState(false);
  const [editingQuestionIndex, setEditingQuestionIndex] = useState(null);
  const [questionForm, setQuestionForm] = useState(createEmptyQuestionForm);
  const [questionErrors, setQuestionErrors] = useState({});
  const [questionBusy, setQuestionBusy] = useState(false);

  // Delete question / quiz confirmations
  const [deleteQuestionTarget, setDeleteQuestionTarget] = useState(null);
  const [deleteQuizConfirmOpen, setDeleteQuizConfirmOpen] = useState(false);
  const [deletingQuiz, setDeletingQuiz] = useState(false);
  const [participantsOpen, setParticipantsOpen] = useState(false);

  const totalMarks = useMemo(
    () => questions.reduce((sum, q) => sum + (Number(q.marks) || 0), 0),
    [questions]
  );

  const loadQuiz = useCallback(async () => {
    if (!isEditMode) return;
    setLoading(true);
    setServerError('');
    try {
      const { data } = await api.get(`/quizzes/${id}`);
      const qz = data.quiz;
      setQuizForm({
        title: qz.title || '',
        description: qz.description || '',
        instructions: qz.instructions || '',
        subject: qz.subject || '',
        category: qz.category || '',
        difficulty: qz.difficulty || 'beginner',
        duration: qz.duration || 15,
        publicationStatus: qz.publicationStatus || 'draft',
      });
      setQuestions(data.questions || []);
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Failed to load quiz details.'));
    } finally {
      setLoading(false);
    }
  }, [id, isEditMode]);

  useEffect(() => {
    loadQuiz();
  }, [loadQuiz]);

  const handleQuizFieldChange = (field) => (event) => {
    const value = event.target.value;
    setQuizForm((prev) => ({ ...prev, [field]: value }));
    if (formErrors[field]) {
      setFormErrors((prev) => ({ ...prev, [field]: '' }));
    }
    if (serverError) setServerError('');
  };

  const validateQuizDetails = (targetStatus) => {
    const errors = {};
    if (!quizForm.title.trim() || quizForm.title.trim().length < 3) {
      errors.title = 'Title must be at least 3 characters.';
    }
    if (!quizForm.subject.trim()) {
      errors.subject = 'Subject is required.';
    }
    if (!quizForm.category.trim()) {
      errors.category = 'Category is required.';
    }
    const durationNum = Number(quizForm.duration);
    if (!Number.isFinite(durationNum) || durationNum < 1 || durationNum > 300) {
      errors.duration = 'Duration must be between 1 and 300 minutes.';
    }

    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return false;

    if (targetStatus === 'published' && questions.length === 0) {
      setServerError('Please add at least one question before publishing this quiz.');
      return false;
    }

    return true;
  };

  const handleSaveQuiz = async (targetStatus) => {
    setServerError('');
    setSuccessMessage('');

    if (!validateQuizDetails(targetStatus)) return;

    setSaving(true);
    try {
      const payload = {
        ...quizForm,
        title: quizForm.title.trim(),
        description: quizForm.description.trim(),
        instructions: quizForm.instructions.trim(),
        subject: quizForm.subject.trim(),
        category: quizForm.category.trim(),
        duration: Number(quizForm.duration),
        publicationStatus: targetStatus,
      };

      if (isEditMode) {
        const { data } = await api.put(`/quizzes/${id}`, payload);
        setQuizForm((prev) => ({
          ...prev,
          publicationStatus: data.quiz?.publicationStatus || targetStatus,
        }));
        setSuccessMessage(
          targetStatus === 'published'
            ? 'Quiz published successfully!'
            : 'Quiz saved as draft.'
        );
      } else {
        const { data } = await api.post('/quizzes', {
          ...payload,
          questions: questions.map(({ _clientKey, ...questionData }) => questionData),
        });
        setSuccessMessage(
          targetStatus === 'published'
            ? 'Quiz created and published!'
            : 'Quiz draft saved!'
        );
        navigate(`/quizzes/${data.quiz._id}/edit`, { replace: true });
      }
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Failed to save quiz.'));
    } finally {
      setSaving(false);
    }
  };

  // Question builder handlers
  const handleCloseQuestionModal = useCallback(() => {
    if (!questionBusy) {
      setQuestionModalOpen(false);
    }
  }, [questionBusy]);

  const openAddQuestionModal = () => {
    setEditingQuestionIndex(null);
    setQuestionForm(createEmptyQuestionForm());
    setQuestionErrors({});
    setQuestionModalOpen(true);
  };

  const openEditQuestionModal = (index) => {
    const target = questions[index];
    const opts = Array.isArray(target.options) ? [...target.options] : ['', '', '', ''];
    while (opts.length < 4) opts.push('');
    setEditingQuestionIndex(index);
    setQuestionForm({
      questionText: target.questionText || '',
      options: opts.slice(0, 4),
      correctAnswer: target.correctAnswer || '',
      marks: target.marks || 1,
      explanation: target.explanation || '',
    });
    setQuestionErrors({});
    setQuestionModalOpen(true);
  };

  const handleOptionChange = (idx, value) => {
    setQuestionForm((prev) => {
      const previousOpt = prev.options[idx];
      const nextOptions = [...prev.options];
      nextOptions[idx] = value;

      const nextCorrect =
        prev.correctAnswer !== '' && prev.correctAnswer === previousOpt
          ? value
          : prev.correctAnswer;

      return {
        ...prev,
        options: nextOptions,
        correctAnswer: nextCorrect,
      };
    });
    if (questionErrors.options) {
      setQuestionErrors((prev) => ({ ...prev, options: '' }));
    }
  };

  const validateQuestionForm = () => {
    const errs = {};
    if (!questionForm.questionText.trim() || questionForm.questionText.trim().length < 3) {
      errs.questionText = 'Question text must be at least 3 characters.';
    }

    const trimmedOptions = questionForm.options.map((o) => o.trim());
    if (trimmedOptions.some((o) => !o)) {
      errs.options = 'All 4 answer options are required.';
    } else if (new Set(trimmedOptions).size !== 4) {
      errs.options = 'All 4 answer options must be unique.';
    }

    const trimmedCorrect = questionForm.correctAnswer.trim();
    if (!trimmedCorrect || !trimmedOptions.includes(trimmedCorrect)) {
      errs.correctAnswer = 'Select the correct answer from the 4 options.';
    }

    const marksNum = Number(questionForm.marks);
    if (!Number.isFinite(marksNum) || marksNum < 1 || marksNum > 100) {
      errs.marks = 'Marks must be between 1 and 100.';
    }

    setQuestionErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSaveQuestion = async () => {
    if (!validateQuestionForm()) return;

    const payload = {
      questionText: questionForm.questionText.trim(),
      options: questionForm.options.map((o) => o.trim()),
      correctAnswer: questionForm.correctAnswer.trim(),
      marks: Number(questionForm.marks),
      explanation: questionForm.explanation.trim(),
    };

    if (isEditMode) {
      setQuestionBusy(true);
      setServerError('');
      try {
        if (editingQuestionIndex !== null) {
          const existing = questions[editingQuestionIndex];
          const { data } = await api.put(
            `/quizzes/${id}/questions/${existing._id}`,
            payload
          );
          setQuestions((prev) =>
            prev.map((q, idx) => (idx === editingQuestionIndex ? data.question : q))
          );
        } else {
          const { data } = await api.post(`/quizzes/${id}/questions`, payload);
          setQuestions((prev) => [...prev, data.question]);
        }
        setQuestionModalOpen(false);
      } catch (err) {
        setQuestionErrors({
          submit: getApiErrorMessage(err, 'Failed to save question.'),
        });
      } finally {
        setQuestionBusy(false);
      }
    } else {
      if (editingQuestionIndex !== null) {
        setQuestions((prev) =>
          prev.map((q, idx) =>
            idx === editingQuestionIndex
              ? { ...payload, _clientKey: q._clientKey || createClientQuestionKey() }
              : q
          )
        );
      } else {
        setQuestions((prev) => [
          ...prev,
          { ...payload, _clientKey: createClientQuestionKey() },
        ]);
      }
      setQuestionModalOpen(false);
    }
  };

  const handleConfirmDeleteQuestion = async () => {
    if (deleteQuestionTarget === null) return;
    const target = questions[deleteQuestionTarget];

    if (isEditMode && target?._id) {
      setQuestionBusy(true);
      setServerError('');
      try {
        await api.delete(`/quizzes/${id}/questions/${target._id}`);
        setQuestions((prev) => prev.filter((_, idx) => idx !== deleteQuestionTarget));
        setDeleteQuestionTarget(null);
      } catch (err) {
        setServerError(getApiErrorMessage(err, 'Failed to delete question.'));
        setDeleteQuestionTarget(null);
      } finally {
        setQuestionBusy(false);
      }
    } else {
      setQuestions((prev) => prev.filter((_, idx) => idx !== deleteQuestionTarget));
      setDeleteQuestionTarget(null);
    }
  };

  const handleDeleteQuiz = async () => {
    if (!isEditMode) return;
    setDeletingQuiz(true);
    try {
      await api.delete(`/quizzes/${id}`);
      navigate('/quizzes', { replace: true });
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Failed to delete quiz.'));
      setDeleteQuizConfirmOpen(false);
    } finally {
      setDeletingQuiz(false);
    }
  };

  const validOptionChoices = questionForm.options
    .map((opt) => opt.trim())
    .filter(Boolean)
    .map((opt) => ({ value: opt, label: opt }));

  return (
    <DashboardLayout
      title={isEditMode ? 'Edit Quiz' : 'Create Quiz'}
      subtitle={
        isEditMode
          ? 'Update quiz details, manage multiple-choice questions, or review participants.'
          : 'Configure quiz metadata, add 4-option multiple-choice questions, and save or publish.'
      }
      headerActions={
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="ghost"
            leftIcon={ArrowLeft}
            onClick={() => navigate('/quizzes')}
          >
            Back to Quizzes
          </Button>
          {isEditMode && (
            <>
              <Button
                variant="outline"
                leftIcon={Users}
                onClick={() => setParticipantsOpen(true)}
              >
                Participants
              </Button>
              <Button
                variant="danger"
                leftIcon={Trash2}
                onClick={() => setDeleteQuizConfirmOpen(true)}
              >
                Delete Quiz
              </Button>
            </>
          )}
        </div>
      }
    >
      {loading ? (
        <Loader fullScreen size="lg" showLabel label="Loading quiz editor..." />
      ) : (
        <div className="space-y-6">
          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{serverError}</span>
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-700"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Quiz Details */}
          <Card
            title="Quiz Details"
            subtitle="Configure general information, duration, and publication status"
            headerAction={
              <div className="flex items-center gap-2">
                <Badge
                  variant={
                    quizForm.publicationStatus === 'published' ? 'success' : 'warning'
                  }
                  dot
                  className="capitalize"
                >
                  {quizForm.publicationStatus}
                </Badge>
                <Badge variant="primary">{totalMarks} total marks</Badge>
              </div>
            }
            footer={
              <div className="flex flex-wrap items-center justify-end gap-3">
                <Button
                  variant="outline"
                  leftIcon={Save}
                  loading={saving}
                  onClick={() => handleSaveQuiz('draft')}
                >
                  Save Draft
                </Button>
                <Button
                  variant="primary"
                  leftIcon={Send}
                  loading={saving}
                  onClick={() => handleSaveQuiz('published')}
                >
                  Publish Quiz
                </Button>
              </div>
            }
          >
            <div className="grid gap-5 md:grid-cols-2">
              <Input
                label="Quiz Title"
                placeholder="e.g., Data Structures & Algorithms Basics"
                value={quizForm.title}
                onChange={handleQuizFieldChange('title')}
                error={formErrors.title}
                required
              />

              <Input
                label="Subject"
                placeholder="e.g., Computer Science"
                value={quizForm.subject}
                onChange={handleQuizFieldChange('subject')}
                error={formErrors.subject}
                required
              />

              <Input
                label="Category"
                placeholder="e.g., Algorithms"
                value={quizForm.category}
                onChange={handleQuizFieldChange('category')}
                error={formErrors.category}
                required
              />

              <div className="grid grid-cols-2 gap-4">
                <Select
                  label="Difficulty"
                  value={quizForm.difficulty}
                  onChange={handleQuizFieldChange('difficulty')}
                  options={DIFFICULTY_OPTIONS}
                  required
                />

                <Input
                  label="Duration (minutes)"
                  type="number"
                  min={1}
                  max={300}
                  value={quizForm.duration}
                  onChange={handleQuizFieldChange('duration')}
                  error={formErrors.duration}
                  required
                />
              </div>

              <div className="md:col-span-2">
                <Textarea
                  label="Description"
                  placeholder="Briefly describe what topics this quiz covers..."
                  rows={3}
                  value={quizForm.description}
                  onChange={handleQuizFieldChange('description')}
                />
              </div>

              <div className="md:col-span-2">
                <Textarea
                  label="Instructions for Students"
                  placeholder="Optional guidelines shown on the Quiz Details page before starting..."
                  rows={3}
                  value={quizForm.instructions}
                  onChange={handleQuizFieldChange('instructions')}
                />
              </div>
            </div>
          </Card>

          {/* Questions Section */}
          <Card
            title={`Questions (${questions.length})`}
            subtitle="Each multiple-choice question includes 4 answer options, 1 correct answer, and marks."
            headerAction={
              <Button size="sm" leftIcon={Plus} onClick={openAddQuestionModal}>
                Add Question
              </Button>
            }
          >
            {questions.length === 0 ? (
              <EmptyState
                title="No questions added yet"
                description="Add multiple-choice questions with 4 options before publishing your quiz."
                action={
                  <Button size="sm" leftIcon={Plus} onClick={openAddQuestionModal}>
                    Add First Question
                  </Button>
                }
                className="border-0 py-8"
              />
            ) : (
              <div className="space-y-4">
                {questions.map((question, index) => {
                  const questionKey = question._id || question._clientKey || `q-${index}`;
                  return (
                  <div
                    key={questionKey}
                    className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <Badge variant="primary" size="sm">
                            Q{index + 1}
                          </Badge>
                          <Badge variant="default" size="sm">
                            {question.marks} {Number(question.marks) === 1 ? 'mark' : 'marks'}
                          </Badge>
                        </div>
                        <p className="mt-2.5 text-sm font-semibold text-slate-900">
                          {question.questionText}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          leftIcon={Edit3}
                          onClick={() => openEditQuestionModal(index)}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Delete question ${index + 1}`}
                          onClick={() => setDeleteQuestionTarget(index)}
                          className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>

                    <div className="mt-4 grid gap-2 sm:grid-cols-2">
                      {(question.options || []).map((opt, optIdx) => {
                        const isCorrect = opt === question.correctAnswer;
                        return (
                          <div
                            key={`${questionKey}-opt-${optIdx}`}
                            className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                              isCorrect
                                ? 'border-emerald-300 bg-emerald-50 font-semibold text-emerald-800'
                                : 'border-slate-200 bg-white text-slate-700'
                            }`}
                          >
                            <span className="truncate">
                              {String.fromCharCode(65 + optIdx)}. {opt}
                            </span>
                            {isCorrect && (
                              <CheckCircle2
                                className="h-3.5 w-3.5 shrink-0 text-emerald-600"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Add / Edit Question Modal */}
      <Modal
        isOpen={questionModalOpen}
        onClose={handleCloseQuestionModal}
        size="lg"
        title={editingQuestionIndex !== null ? 'Edit Question' : 'Add Question'}
        description="Provide the question prompt, 4 distinct answer options, correct answer, and marks."
        footer={
          <>
            <Button
              variant="outline"
              disabled={questionBusy}
              onClick={() => setQuestionModalOpen(false)}
            >
              Cancel
            </Button>
            <Button loading={questionBusy} onClick={handleSaveQuestion}>
              {editingQuestionIndex !== null ? 'Update Question' : 'Add Question'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {questionErrors.submit && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700"
            >
              {questionErrors.submit}
            </div>
          )}

          <Textarea
            label="Question Text"
            placeholder="Enter the question prompt..."
            rows={3}
            value={questionForm.questionText}
            onChange={(e) => {
              setQuestionForm((prev) => ({ ...prev, questionText: e.target.value }));
              if (questionErrors.questionText) {
                setQuestionErrors((prev) => ({ ...prev, questionText: '' }));
              }
            }}
            error={questionErrors.questionText}
            required
          />

          <div className="space-y-3">
            <p className="text-sm font-medium text-slate-700">
              Answer Options (4 required) <span className="text-rose-500">*</span>
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {questionForm.options.map((opt, idx) => (
                <Input
                  key={`opt-input-${idx}`}
                  label={`Option ${String.fromCharCode(65 + idx)}`}
                  placeholder={`Enter option ${String.fromCharCode(65 + idx)}`}
                  value={opt}
                  onChange={(e) => handleOptionChange(idx, e.target.value)}
                  required
                />
              ))}
            </div>
            {questionErrors.options && (
              <p role="alert" className="text-xs font-medium text-rose-600">
                {questionErrors.options}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Correct Answer"
              placeholder="Select correct option"
              value={questionForm.correctAnswer}
              onChange={(e) => {
                setQuestionForm((prev) => ({ ...prev, correctAnswer: e.target.value }));
                if (questionErrors.correctAnswer) {
                  setQuestionErrors((prev) => ({ ...prev, correctAnswer: '' }));
                }
              }}
              options={validOptionChoices}
              error={questionErrors.correctAnswer}
              required
            />

            <Input
              label="Question Marks"
              type="number"
              min={1}
              max={100}
              value={questionForm.marks}
              onChange={(e) => {
                setQuestionForm((prev) => ({ ...prev, marks: e.target.value }));
                if (questionErrors.marks) {
                  setQuestionErrors((prev) => ({ ...prev, marks: '' }));
                }
              }}
              error={questionErrors.marks}
              required
            />
          </div>

          <Input
            label="Explanation (Optional)"
            placeholder="Shown to learners after review..."
            value={questionForm.explanation}
            onChange={(e) =>
              setQuestionForm((prev) => ({ ...prev, explanation: e.target.value }))
            }
          />
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={deleteQuestionTarget !== null}
        onClose={() => setDeleteQuestionTarget(null)}
        onConfirm={handleConfirmDeleteQuestion}
        loading={questionBusy}
        title="Delete question?"
        message="Are you sure you want to remove this question from the quiz?"
        confirmLabel="Delete Question"
        variant="danger"
      />

      <ConfirmDialog
        isOpen={deleteQuizConfirmOpen}
        onClose={() => setDeleteQuizConfirmOpen(false)}
        onConfirm={handleDeleteQuiz}
        loading={deletingQuiz}
        title="Delete entire quiz?"
        message="This will permanently delete the quiz, all of its questions, and any recorded results."
        confirmLabel="Delete Quiz"
        variant="danger"
      />

      <QuizParticipantsModal
        isOpen={participantsOpen}
        onClose={() => setParticipantsOpen(false)}
        quizId={id}
        quizTitle={quizForm.title}
      />
    </DashboardLayout>
  );
}
