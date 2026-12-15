const mongoose = require('mongoose');
const Quiz = require('../models/Quiz');
const Question = require('../models/Question');
const Result = require('../models/Result');
const { AppError } = require('../middleware/errorMiddleware');

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const validateQuestionPayload = (question, index = 0) => {
  const questionText = String(question?.questionText || '').trim();
  if (questionText.length < 3) {
    throw new AppError(
      `Question ${index + 1}: question text must be at least 3 characters`,
      400
    );
  }

  const rawOptions = Array.isArray(question?.options) ? question.options : [];
  const options = rawOptions.map((opt) => String(opt || '').trim()).filter(Boolean);

  if (options.length !== 4) {
    throw new AppError(
      `Question ${index + 1}: exactly 4 non-empty answer options are required`,
      400
    );
  }

  const uniqueOptions = new Set(options);
  if (uniqueOptions.size !== options.length) {
    throw new AppError(
      `Question ${index + 1}: answer options must be unique`,
      400
    );
  }

  const correctAnswer = String(question?.correctAnswer || '').trim();
  if (!options.includes(correctAnswer)) {
    throw new AppError(
      `Question ${index + 1}: correct answer must match one of the 4 options`,
      400
    );
  }

  const marks = Number(question?.marks ?? 1);
  if (!Number.isFinite(marks) || marks < 1 || marks > 100) {
    throw new AppError(
      `Question ${index + 1}: marks must be between 1 and 100`,
      400
    );
  }

  return {
    questionText,
    options,
    correctAnswer,
    marks,
    order: Number.isFinite(Number(question?.order)) ? Number(question.order) : index,
    explanation: String(question?.explanation || '').trim(),
  };
};

const recalculateQuizTotalMarks = async (quizId) => {
  const questions = await Question.find({ quiz: quizId }).select('marks');
  const totalMarks = questions.reduce((sum, q) => sum + (Number(q.marks) || 0), 0);
  await Quiz.findByIdAndUpdate(quizId, { totalMarks });
  return { totalMarks, questionCount: questions.length };
};

const ensureQuizOwnership = (quiz, user) => {
  if (user.role === 'admin') return;
  if (quiz.host.toString() !== user._id.toString()) {
    throw new AppError('You do not have permission to access or modify this quiz', 403);
  }
};

const createQuiz = async (req, res, next) => {
  try {
    const {
      title,
      description = '',
      instructions = '',
      subject,
      category,
      difficulty = 'beginner',
      duration = 15,
      publicationStatus = 'draft',
      questions = [],
    } = req.body || {};

    if (!title || String(title).trim().length < 3) {
      return next(new AppError('Quiz title must be at least 3 characters', 400));
    }
    if (!subject || !String(subject).trim()) {
      return next(new AppError('Subject is required', 400));
    }
    if (!category || !String(category).trim()) {
      return next(new AppError('Category is required', 400));
    }

    const parsedQuestions = Array.isArray(questions)
      ? questions.map((q, idx) => validateQuestionPayload(q, idx))
      : [];

    if (publicationStatus === 'published' && parsedQuestions.length === 0) {
      return next(
        new AppError('Add at least one question before publishing a quiz', 400)
      );
    }

    const totalMarks =
      parsedQuestions.length > 0
        ? parsedQuestions.reduce((sum, q) => sum + q.marks, 0)
        : Math.max(0, Number(req.body?.totalMarks) || 0);

    const quiz = await Quiz.create({
      title: String(title).trim(),
      description: String(description).trim(),
      instructions: String(instructions).trim(),
      subject: String(subject).trim(),
      category: String(category).trim(),
      difficulty,
      duration: Number(duration),
      totalMarks,
      host: req.user._id,
      publicationStatus,
    });

    let createdQuestions = [];
    if (parsedQuestions.length > 0) {
      createdQuestions = await Question.insertMany(
        parsedQuestions.map((q, idx) => ({
          ...q,
          quiz: quiz._id,
          order: idx,
        }))
      );
    }

    return res.status(201).json({
      success: true,
      message:
        publicationStatus === 'published'
          ? 'Quiz created and published successfully'
          : 'Quiz draft saved successfully',
      quiz,
      questions: createdQuestions,
    });
  } catch (error) {
    return next(error);
  }
};

const getQuizzes = async (req, res, next) => {
  try {
    const {
      search = '',
      subject = '',
      category = '',
      difficulty = '',
      status = '',
      sort = 'newest',
      scope = '',
      page = 1,
      limit = 9,
    } = req.query;

    const filter = {};
    const isHostMine = req.user.role === 'host' && scope === 'mine';
    const isAdminAll = req.user.role === 'admin' && scope === 'all';

    if (req.user.role === 'student') {
      filter.publicationStatus = 'published';
    } else if (isHostMine) {
      filter.host = req.user._id;
      if (status && ['draft', 'published', 'archived'].includes(status)) {
        filter.publicationStatus = status;
      }
    } else if (isAdminAll) {
      if (status && ['draft', 'published', 'archived'].includes(status)) {
        filter.publicationStatus = status;
      }
    } else {
      filter.publicationStatus = 'published';
    }

    if (subject && subject !== 'all') {
      filter.subject = new RegExp(`^${escapeRegex(String(subject).trim())}$`, 'i');
    }

    if (category && category !== 'all') {
      filter.category = new RegExp(`^${escapeRegex(String(category).trim())}$`, 'i');
    }

    if (difficulty && difficulty !== 'all') {
      filter.difficulty = String(difficulty).toLowerCase();
    }

    if (search && String(search).trim()) {
      const searchRegex = new RegExp(escapeRegex(String(search).trim()), 'i');
      filter.$or = [
        { title: searchRegex },
        { description: searchRegex },
        { subject: searchRegex },
        { category: searchRegex },
      ];
    }

    const sortMap = {
      newest: { createdAt: -1 },
      oldest: { createdAt: 1 },
      title_asc: { title: 1 },
      title_desc: { title: -1 },
      duration_asc: { duration: 1 },
      duration_desc: { duration: -1 },
      marks_desc: { totalMarks: -1 },
    };
    const sortQuery = sortMap[sort] || sortMap.newest;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 9));
    const skip = (pageNum - 1) * limitNum;

    const baseFilterForFacet =
      isHostMine
        ? { host: req.user._id }
        : isAdminAll
          ? {}
          : { publicationStatus: 'published' };

    const [quizzes, total, distinctSubjects, distinctCategories] = await Promise.all([
      Quiz.find(filter)
        .sort(sortQuery)
        .skip(skip)
        .limit(limitNum)
        .populate('host', 'name email'),
      Quiz.countDocuments(filter),
      Quiz.distinct('subject', baseFilterForFacet),
      Quiz.distinct('category', baseFilterForFacet),
    ]);

    const quizIds = quizzes.map((q) => q._id);

    const [questionCountsAgg, attemptCountsAgg] =
      quizIds.length > 0
        ? await Promise.all([
            Question.aggregate([
              { $match: { quiz: { $in: quizIds } } },
              { $group: { _id: '$quiz', count: { $sum: 1 } } },
            ]),
            Result.aggregate([
              { $match: { quiz: { $in: quizIds }, status: 'submitted' } },
              {
                $group: {
                  _id: '$quiz',
                  attempts: { $sum: 1 },
                  participants: { $addToSet: '$student' },
                },
              },
            ]),
          ])
        : [[], []];

    const questionCountMap = new Map(
      questionCountsAgg.map((item) => [item._id.toString(), item.count])
    );
    const attemptCountMap = new Map(
      attemptCountsAgg.map((item) => [
        item._id.toString(),
        { attempts: item.attempts, participants: item.participants.length },
      ])
    );

    const formattedQuizzes = quizzes.map((quiz) => {
      const idStr = quiz._id.toString();
      const attemptInfo = attemptCountMap.get(idStr) || {
        attempts: 0,
        participants: 0,
      };
      return {
        ...quiz.toObject(),
        questionCount: questionCountMap.get(idStr) || 0,
        attemptCount: attemptInfo.attempts,
        participantCount: attemptInfo.participants,
      };
    });

    return res.status(200).json({
      success: true,
      quizzes: formattedQuizzes,
      filters: {
        subjects: distinctSubjects.filter(Boolean).sort(),
        categories: distinctCategories.filter(Boolean).sort(),
      },
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    });
  } catch (error) {
    return next(error);
  }
};

const getQuizById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid quiz ID', 400));
    }

    const quiz = await Quiz.findById(id).populate('host', 'name email');
    if (!quiz) {
      return next(new AppError('Quiz not found', 404));
    }

    const isOwner =
      req.user.role === 'admin' ||
      quiz.host?._id?.toString() === req.user._id.toString();

    if (quiz.publicationStatus !== 'published' && !isOwner) {
      return next(new AppError('This quiz is not currently published', 403));
    }

    const questionProjection = isOwner
      ? 'quiz questionText options correctAnswer marks order explanation createdAt'
      : 'quiz questionText options marks order';

    const [questions, participantIds, myResult] = await Promise.all([
      Question.find({ quiz: quiz._id })
        .sort({ order: 1, createdAt: 1 })
        .select(questionProjection),
      Result.distinct('student', { quiz: quiz._id, status: 'submitted' }),
      Result.findOne({ quiz: quiz._id, student: req.user._id }).select('_id status'),
    ]);

    return res.status(200).json({
      success: true,
      quiz: {
        ...quiz.toObject(),
        questionCount: questions.length,
        participantCount: participantIds.length,
        myAttemptCount: myResult?.status === 'submitted' ? 1 : 0,
        myResultId: myResult?.status === 'submitted' ? myResult._id : null,
      },
      questions,
    });
  } catch (error) {
    return next(error);
  }
};

const updateQuiz = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid quiz ID', 400));
    }

    const quiz = await Quiz.findById(id);
    if (!quiz) {
      return next(new AppError('Quiz not found', 404));
    }

    ensureQuizOwnership(quiz, req.user);

    const {
      title,
      description,
      instructions,
      subject,
      category,
      difficulty,
      duration,
      publicationStatus,
      questions,
    } = req.body || {};

    if (title !== undefined) quiz.title = String(title).trim();
    if (description !== undefined) quiz.description = String(description).trim();
    if (instructions !== undefined) quiz.instructions = String(instructions).trim();
    if (subject !== undefined) quiz.subject = String(subject).trim();
    if (category !== undefined) quiz.category = String(category).trim();
    if (difficulty !== undefined) quiz.difficulty = difficulty;
    if (duration !== undefined) quiz.duration = Number(duration);

    let updatedQuestions;
    if (Array.isArray(questions)) {
      const parsedQuestions = questions.map((q, idx) => validateQuestionPayload(q, idx));
      await Question.deleteMany({ quiz: quiz._id });
      updatedQuestions =
        parsedQuestions.length > 0
          ? await Question.insertMany(
              parsedQuestions.map((q, idx) => ({
                ...q,
                quiz: quiz._id,
                order: idx,
              }))
            )
          : [];
      quiz.totalMarks = updatedQuestions.reduce((sum, q) => sum + q.marks, 0);
    } else {
      updatedQuestions = await Question.find({ quiz: quiz._id }).sort({ order: 1, createdAt: 1 });
      if (updatedQuestions.length > 0) {
        quiz.totalMarks = updatedQuestions.reduce((sum, q) => sum + q.marks, 0);
      } else if (req.body?.totalMarks !== undefined) {
        quiz.totalMarks = Math.max(0, Number(req.body.totalMarks) || 0);
      }
    }

    if (publicationStatus !== undefined) {
      if (publicationStatus === 'published' && updatedQuestions.length === 0) {
        return next(
          new AppError('Add at least one question before publishing this quiz', 400)
        );
      }
      quiz.publicationStatus = publicationStatus;
    }

    await quiz.save();

    return res.status(200).json({
      success: true,
      message: 'Quiz updated successfully',
      quiz,
      questions: updatedQuestions,
    });
  } catch (error) {
    return next(error);
  }
};

const deleteQuiz = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid quiz ID', 400));
    }

    const quiz = await Quiz.findById(id);
    if (!quiz) {
      return next(new AppError('Quiz not found', 404));
    }

    ensureQuizOwnership(quiz, req.user);

    await Promise.all([
      Question.deleteMany({ quiz: quiz._id }),
      Result.deleteMany({ quiz: quiz._id }),
      Quiz.deleteOne({ _id: quiz._id }),
    ]);

    return res.status(200).json({
      success: true,
      message: 'Quiz deleted successfully',
    });
  } catch (error) {
    return next(error);
  }
};

const addQuestion = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid quiz ID', 400));
    }

    const quiz = await Quiz.findById(id);
    if (!quiz) {
      return next(new AppError('Quiz not found', 404));
    }

    ensureQuizOwnership(quiz, req.user);

    const existingCount = await Question.countDocuments({ quiz: quiz._id });
    const parsed = validateQuestionPayload(req.body, existingCount);

    const question = await Question.create({
      ...parsed,
      quiz: quiz._id,
      order: existingCount,
    });

    const { totalMarks, questionCount } = await recalculateQuizTotalMarks(quiz._id);

    return res.status(201).json({
      success: true,
      message: 'Question added successfully',
      question,
      totalMarks,
      questionCount,
    });
  } catch (error) {
    return next(error);
  }
};

const updateQuestion = async (req, res, next) => {
  try {
    const { id, questionId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(questionId)) {
      return next(new AppError('Invalid quiz or question ID', 400));
    }

    const quiz = await Quiz.findById(id);
    if (!quiz) {
      return next(new AppError('Quiz not found', 404));
    }

    ensureQuizOwnership(quiz, req.user);

    const question = await Question.findOne({ _id: questionId, quiz: quiz._id });
    if (!question) {
      return next(new AppError('Question not found for this quiz', 404));
    }

    const parsed = validateQuestionPayload(
      {
        questionText: req.body?.questionText ?? question.questionText,
        options: req.body?.options ?? question.options,
        correctAnswer: req.body?.correctAnswer ?? question.correctAnswer,
        marks: req.body?.marks ?? question.marks,
        order: req.body?.order ?? question.order,
        explanation: req.body?.explanation ?? question.explanation,
      },
      question.order
    );

    Object.assign(question, parsed);
    await question.save();

    const { totalMarks, questionCount } = await recalculateQuizTotalMarks(quiz._id);

    return res.status(200).json({
      success: true,
      message: 'Question updated successfully',
      question,
      totalMarks,
      questionCount,
    });
  } catch (error) {
    return next(error);
  }
};

const deleteQuestion = async (req, res, next) => {
  try {
    const { id, questionId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(questionId)) {
      return next(new AppError('Invalid quiz or question ID', 400));
    }

    const quiz = await Quiz.findById(id);
    if (!quiz) {
      return next(new AppError('Quiz not found', 404));
    }

    ensureQuizOwnership(quiz, req.user);

    const questionCountBefore = await Question.countDocuments({ quiz: quiz._id });
    if (quiz.publicationStatus === 'published' && questionCountBefore <= 1) {
      return next(
        new AppError(
          'A published quiz must have at least one question. Save as draft before removing the last question.',
          400
        )
      );
    }

    const deleted = await Question.findOneAndDelete({
      _id: questionId,
      quiz: quiz._id,
    });

    if (!deleted) {
      return next(new AppError('Question not found for this quiz', 404));
    }

    const { totalMarks, questionCount } = await recalculateQuizTotalMarks(quiz._id);

    return res.status(200).json({
      success: true,
      message: 'Question deleted successfully',
      totalMarks,
      questionCount,
    });
  } catch (error) {
    return next(error);
  }
};

const getQuizParticipants = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid quiz ID', 400));
    }

    const quiz = await Quiz.findById(id).select('title subject totalMarks host');
    if (!quiz) {
      return next(new AppError('Quiz not found', 404));
    }

    ensureQuizOwnership(quiz, req.user);

    const results = await Result.find({ quiz: quiz._id, status: 'submitted' })
      .sort({ score: -1, timeTaken: 1, submittedAt: -1 })
      .populate('student', 'name email');

    return res.status(200).json({
      success: true,
      quiz: {
        id: quiz._id,
        title: quiz.title,
        subject: quiz.subject,
        totalMarks: quiz.totalMarks,
      },
      participants: results.map((result) => ({
        id: result._id,
        studentId: result.student?._id || null,
        name: result.student?.name || 'Student',
        email: result.student?.email || '',
        score: result.score,
        totalMarks: result.totalMarks || quiz.totalMarks,
        accuracy: Math.round((result.accuracy || 0) * 10) / 10,
        timeTaken: result.timeTaken,
        submittedAt: result.submittedAt,
      })),
    });
  } catch (error) {
    return next(error);
  }
};

const getHostDashboard = async (req, res, next) => {
  try {
    const hostId = req.user._id;

    const hostQuizzes = await Quiz.find({ host: hostId })
      .sort({ createdAt: -1 })
      .select('title subject category difficulty publicationStatus totalMarks duration createdAt updatedAt');

    const totalQuizzesCreated = hostQuizzes.length;
    const publishedQuizzes = hostQuizzes.filter(
      (q) => q.publicationStatus === 'published'
    ).length;
    const draftQuizzes = hostQuizzes.filter(
      (q) => q.publicationStatus === 'draft'
    ).length;
    const archivedQuizzes = hostQuizzes.filter(
      (q) => q.publicationStatus === 'archived'
    ).length;

    const hostQuizIds = hostQuizzes.map((q) => q._id);

    const [resultSummary, quizBreakdownAgg, recentSubmissions] =
      hostQuizIds.length > 0
        ? await Promise.all([
            Result.aggregate([
              { $match: { quiz: { $in: hostQuizIds }, status: 'submitted' } },
              {
                $group: {
                  _id: null,
                  participants: { $addToSet: '$student' },
                  totalAttempts: { $sum: 1 },
                  averageScore: { $avg: '$score' },
                  averageAccuracy: { $avg: '$accuracy' },
                },
              },
            ]),
            Result.aggregate([
              { $match: { quiz: { $in: hostQuizIds }, status: 'submitted' } },
              {
                $group: {
                  _id: '$quiz',
                  attempts: { $sum: 1 },
                  participants: { $addToSet: '$student' },
                  averageScore: { $avg: '$score' },
                  averageAccuracy: { $avg: '$accuracy' },
                },
              },
              { $sort: { attempts: -1 } },
              { $limit: 8 },
            ]),
            Result.find({ quiz: { $in: hostQuizIds }, status: 'submitted' })
              .sort({ submittedAt: -1 })
              .limit(8)
              .populate('student', 'name email')
              .populate('quiz', 'title subject totalMarks'),
          ])
        : [[], [], []];

    const summary = resultSummary[0] || {
      participants: [],
      totalAttempts: 0,
      averageScore: 0,
      averageAccuracy: 0,
    };

    const quizTitleMap = new Map(
      hostQuizzes.map((q) => [q._id.toString(), q.title])
    );

    const quizPerformance = quizBreakdownAgg.map((item) => ({
      quizId: item._id,
      title: quizTitleMap.get(item._id.toString()) || 'Quiz',
      attempts: item.attempts,
      participants: item.participants.length,
      averageScore: Math.round((item.averageScore || 0) * 10) / 10,
      averageAccuracy: Math.round((item.averageAccuracy || 0) * 10) / 10,
    }));

    const submissionActivities = recentSubmissions.map((sub) => ({
      id: `attempt-${sub._id}`,
      type: 'attempt',
      title: `${sub.student?.name || 'Student'} completed ${sub.quiz?.title || 'Quiz'}`,
      subject: sub.quiz?.subject || 'General',
      score: sub.score,
      totalMarks: sub.totalMarks || sub.quiz?.totalMarks || 0,
      accuracy: Math.round((sub.accuracy || 0) * 10) / 10,
      timestamp: sub.submittedAt,
    }));

    const quizCreationActivities = hostQuizzes.slice(0, 5).map((quiz) => ({
      id: `quiz-${quiz._id}`,
      type: 'quiz',
      title: `Quiz "${quiz.title}" (${quiz.publicationStatus})`,
      subject: quiz.subject,
      publicationStatus: quiz.publicationStatus,
      timestamp: quiz.updatedAt || quiz.createdAt,
    }));

    const recentActivities = [...submissionActivities, ...quizCreationActivities]
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 8);

    return res.status(200).json({
      success: true,
      data: {
        stats: {
          totalQuizzesCreated,
          publishedQuizzes,
          draftQuizzes,
          archivedQuizzes,
          totalParticipants: summary.participants.length,
          totalAttempts: summary.totalAttempts,
          averageScore: Math.round((summary.averageScore || 0) * 10) / 10,
          averageAccuracy: Math.round((summary.averageAccuracy || 0) * 10) / 10,
        },
        quizPerformance,
        publicationBreakdown: [
          { label: 'Published', count: publishedQuizzes },
          { label: 'Draft', count: draftQuizzes },
          { label: 'Archived', count: archivedQuizzes },
        ],
        recentActivities,
      },
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createQuiz,
  getQuizzes,
  getQuizById,
  updateQuiz,
  deleteQuiz,
  addQuestion,
  updateQuestion,
  deleteQuestion,
  getQuizParticipants,
  getHostDashboard,
};
