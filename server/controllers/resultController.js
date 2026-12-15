const mongoose = require('mongoose');
const Quiz = require('../models/Quiz');
const Question = require('../models/Question');
const Result = require('../models/Result');
const { AppError } = require('../middleware/errorMiddleware');

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const roundOneDecimal = (num) => Math.round((Number(num) || 0) * 10) / 10;

const evaluateQuizAttempt = (questions, submittedAnswers = []) => {
  const answerMap = new Map();
  if (Array.isArray(submittedAnswers)) {
    for (const item of submittedAnswers) {
      if (item?.questionId) {
        answerMap.set(
          String(item.questionId),
          String(item.selectedAnswer ?? '').trim()
        );
      }
    }
  }

  let correctAnswers = 0;
  let unansweredQuestions = 0;
  let obtainedMarks = 0;
  let totalMarks = 0;

  const evaluatedAnswers = questions.map((question) => {
    const qMarks = Number(question.marks) || 0;
    totalMarks += qMarks;

    const selectedRaw = answerMap.get(question._id.toString()) || '';
    const isValidSelection =
      selectedRaw.length > 0 && question.options.includes(selectedRaw);
    const selectedAnswer = isValidSelection ? selectedRaw : '';
    const isCorrect = isValidSelection && selectedAnswer === question.correctAnswer;
    const marksAwarded = isCorrect ? qMarks : 0;

    if (!isValidSelection) {
      unansweredQuestions += 1;
    } else if (isCorrect) {
      correctAnswers += 1;
      obtainedMarks += marksAwarded;
    }

    return {
      question: question._id,
      selectedAnswer,
      isCorrect,
      marksAwarded,
    };
  });

  const totalQuestions = questions.length;
  const incorrectAnswers = Math.max(
    0,
    totalQuestions - correctAnswers - unansweredQuestions
  );
  const percentage =
    totalMarks > 0 ? Math.round((obtainedMarks / totalMarks) * 1000) / 10 : 0;
  const accuracy =
    totalQuestions > 0
      ? Math.round((correctAnswers / totalQuestions) * 1000) / 10
      : 0;

  return {
    totalQuestions,
    correctAnswers,
    incorrectAnswers,
    unansweredQuestions,
    obtainedMarks,
    totalMarks,
    percentage,
    accuracy,
    evaluatedAnswers,
  };
};

const formatResultWithSummary = (resultDoc, questionsList) => {
  const answerByQuestionId = new Map(
    (resultDoc.answers || []).map((a) => [a.question.toString(), a])
  );

  const answerSummary = questionsList.map((question, index) => {
    const record = answerByQuestionId.get(question._id.toString());
    const selectedAnswer = record?.selectedAnswer || '';
    const isCorrect = Boolean(record?.isCorrect);
    const status = !selectedAnswer
      ? 'unanswered'
      : isCorrect
        ? 'correct'
        : 'incorrect';

    return {
      questionId: question._id,
      order: index + 1,
      questionText: question.questionText,
      options: question.options,
      selectedAnswer,
      correctAnswer: question.correctAnswer,
      isCorrect,
      status,
      marks: question.marks,
      marksAwarded: record?.marksAwarded || 0,
      explanation: question.explanation || '',
    };
  });

  return {
    id: resultDoc._id,
    quiz: resultDoc.quiz,
    student: resultDoc.student,
    status: resultDoc.status,
    totalQuestions: resultDoc.totalQuestions || questionsList.length,
    correctAnswers: resultDoc.correctAnswers || 0,
    incorrectAnswers: resultDoc.incorrectAnswers || 0,
    unansweredQuestions: resultDoc.unansweredQuestions || 0,
    score: resultDoc.score,
    obtainedMarks: resultDoc.score,
    totalMarks: resultDoc.totalMarks,
    percentage:
      resultDoc.percentage ??
      (resultDoc.totalMarks > 0
        ? Math.round((resultDoc.score / resultDoc.totalMarks) * 1000) / 10
        : 0),
    accuracy: resultDoc.accuracy,
    timeTaken: resultDoc.timeTaken,
    timedOut: Boolean(resultDoc.timedOut),
    startedAt: resultDoc.startedAt,
    submittedAt: resultDoc.submittedAt,
    answerSummary,
  };
};

const startQuizAttempt = async (req, res, next) => {
  try {
    const { quizId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(quizId)) {
      return next(new AppError('Invalid quiz ID', 400));
    }

    const quiz = await Quiz.findById(quizId)
      .populate('host', 'name')
      .select('title description instructions subject category difficulty duration totalMarks publicationStatus host');

    if (!quiz) {
      return next(new AppError('Quiz not found', 404));
    }

    if (quiz.publicationStatus !== 'published') {
      return next(new AppError('This quiz is not available for attempts', 403));
    }

    // Never include correctAnswer or explanation before submission
    const questions = await Question.find({ quiz: quiz._id })
      .sort({ order: 1, createdAt: 1 })
      .select('_id questionText options marks order');

    if (questions.length === 0) {
      return next(new AppError('This quiz has no questions yet', 400));
    }

    const totalMarks = questions.reduce((sum, q) => sum + (Number(q.marks) || 0), 0);
    let attempt = await Result.findOne({ student: req.user._id, quiz: quiz._id });

    if (attempt?.status === 'submitted') {
      return res.status(409).json({
        success: false,
        message: 'You have already submitted this quiz',
        existingResultId: attempt._id,
      });
    }

    const now = new Date();
    if (!attempt) {
      const expiresAt = new Date(now.getTime() + quiz.duration * 60 * 1000);
      attempt = await Result.create({
        student: req.user._id,
        quiz: quiz._id,
        status: 'in_progress',
        startedAt: now,
        expiresAt,
        totalQuestions: questions.length,
        totalMarks,
        score: 0,
        percentage: 0,
        accuracy: 0,
        timeTaken: 0,
      });
    }

    const remainingSeconds = attempt.expiresAt
      ? Math.max(0, Math.floor((attempt.expiresAt.getTime() - now.getTime()) / 1000))
      : quiz.duration * 60;

    return res.status(200).json({
      success: true,
      attempt: {
        id: attempt._id,
        startedAt: attempt.startedAt,
        expiresAt: attempt.expiresAt,
        remainingSeconds,
      },
      quiz: {
        ...quiz.toObject(),
        totalMarks,
        questionCount: questions.length,
      },
      questions,
    });
  } catch (error) {
    return next(error);
  }
};

const submitQuizAttempt = async (req, res, next) => {
  try {
    const { quizId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(quizId)) {
      return next(new AppError('Invalid quiz ID', 400));
    }

    const quiz = await Quiz.findById(quizId);
    if (!quiz) {
      return next(new AppError('Quiz not found', 404));
    }

    if (quiz.publicationStatus !== 'published') {
      return next(new AppError('This quiz is not available for submission', 403));
    }

    const existing = await Result.findOne({ student: req.user._id, quiz: quiz._id });
    if (existing?.status === 'submitted') {
      return res.status(409).json({
        success: false,
        message: 'Duplicate submission is not allowed for this quiz',
        existingResultId: existing._id,
      });
    }

    const questions = await Question.find({ quiz: quiz._id })
      .sort({ order: 1, createdAt: 1 })
      .select('questionText options correctAnswer marks order explanation');

    if (questions.length === 0) {
      return next(new AppError('This quiz has no questions to evaluate', 400));
    }

    const evaluation = evaluateQuizAttempt(questions, req.body?.answers);
    const now = new Date();
    const maxDurationSeconds = quiz.duration * 60;

    let timeTaken = 0;
    let timedOut = Boolean(req.body?.timedOut);

    if (existing?.startedAt) {
      const elapsedSeconds = Math.max(
        0,
        Math.round((now.getTime() - existing.startedAt.getTime()) / 1000)
      );
      timeTaken = Math.min(maxDurationSeconds, elapsedSeconds);
      if (existing.expiresAt && now.getTime() >= existing.expiresAt.getTime()) {
        timedOut = true;
      }
    } else {
      const requestedTime = Number(req.body?.timeTaken);
      timeTaken = Number.isFinite(requestedTime)
        ? Math.min(maxDurationSeconds, Math.max(0, Math.round(requestedTime)))
        : 0;
    }

    let resultDoc;
    if (existing) {
      existing.status = 'submitted';
      existing.totalQuestions = evaluation.totalQuestions;
      existing.correctAnswers = evaluation.correctAnswers;
      existing.incorrectAnswers = evaluation.incorrectAnswers;
      existing.unansweredQuestions = evaluation.unansweredQuestions;
      existing.score = evaluation.obtainedMarks;
      existing.totalMarks = evaluation.totalMarks;
      existing.percentage = evaluation.percentage;
      existing.accuracy = evaluation.accuracy;
      existing.timeTaken = timeTaken;
      existing.timedOut = timedOut;
      existing.submittedAt = now;
      existing.answers = evaluation.evaluatedAnswers;
      resultDoc = await existing.save();
    } else {
      resultDoc = await Result.create({
        student: req.user._id,
        quiz: quiz._id,
        status: 'submitted',
        startedAt: now,
        expiresAt: new Date(now.getTime() + maxDurationSeconds * 1000),
        totalQuestions: evaluation.totalQuestions,
        correctAnswers: evaluation.correctAnswers,
        incorrectAnswers: evaluation.incorrectAnswers,
        unansweredQuestions: evaluation.unansweredQuestions,
        score: evaluation.obtainedMarks,
        totalMarks: evaluation.totalMarks,
        percentage: evaluation.percentage,
        accuracy: evaluation.accuracy,
        timeTaken,
        timedOut,
        submittedAt: now,
        answers: evaluation.evaluatedAnswers,
      });
    }

    const populatedResult = await Result.findById(resultDoc._id)
      .populate('quiz', 'title subject category difficulty duration totalMarks')
      .populate('student', 'name email');

    return res.status(201).json({
      success: true,
      message: timedOut
        ? 'Time expired — quiz submitted automatically'
        : 'Quiz submitted successfully',
      result: formatResultWithSummary(populatedResult, questions),
    });
  } catch (error) {
    if (error.code === 11000) {
      return next(
        new AppError('Duplicate submission is not allowed for this quiz', 409)
      );
    }
    return next(error);
  }
};

const getResultById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid result ID', 400));
    }

    const result = await Result.findById(id)
      .populate('quiz', 'title subject category difficulty duration totalMarks host')
      .populate('student', 'name email');

    if (!result) {
      return next(new AppError('Result not found', 404));
    }

    const isStudentOwner =
      result.student?._id?.toString() === req.user._id.toString();
    const isQuizHost =
      result.quiz?.host?.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isStudentOwner && !isQuizHost && !isAdmin) {
      return next(
        new AppError('You do not have permission to view this result', 403)
      );
    }

    if (result.status !== 'submitted') {
      return next(new AppError('This quiz attempt has not been submitted yet', 400));
    }

    const questions = await Question.find({ quiz: result.quiz._id })
      .sort({ order: 1, createdAt: 1 })
      .select('questionText options correctAnswer marks order explanation');

    return res.status(200).json({
      success: true,
      result: formatResultWithSummary(result, questions),
    });
  } catch (error) {
    return next(error);
  }
};

const getMyResults = async (req, res, next) => {
  try {
    const results = await Result.find({
      student: req.user._id,
      status: 'submitted',
    })
      .sort({ submittedAt: -1 })
      .populate('quiz', 'title subject category difficulty totalMarks duration');

    return res.status(200).json({
      success: true,
      results: results.map((item) => ({
        id: item._id,
        quizId: item.quiz?._id || null,
        quizTitle: item.quiz?.title || 'Quiz',
        subject: item.quiz?.subject || 'General',
        difficulty: item.quiz?.difficulty || 'beginner',
        score: item.score,
        totalMarks: item.totalMarks || item.quiz?.totalMarks || 0,
        percentage:
          item.percentage ??
          (item.totalMarks > 0
            ? Math.round((item.score / item.totalMarks) * 1000) / 10
            : 0),
        accuracy: Math.round((item.accuracy || 0) * 10) / 10,
        timeTaken: item.timeTaken,
        submittedAt: item.submittedAt,
      })),
    });
  } catch (error) {
    return next(error);
  }
};

const getStudentDashboard = async (req, res, next) => {
  try {
    const studentId = req.user._id;
    const submittedMatch = { student: studentId, status: 'submitted' };

    const [aggregateStats, recentResults, subjectProgress, attemptedQuizIds] =
      await Promise.all([
        Result.aggregate([
          { $match: submittedMatch },
          {
            $group: {
              _id: null,
              totalQuizzesAttempted: { $sum: 1 },
              averageScore: { $avg: '$score' },
              accuracyPercentage: { $avg: '$accuracy' },
            },
          },
        ]),
        Result.find(submittedMatch)
          .sort({ submittedAt: -1 })
          .limit(8)
          .populate('quiz', 'title subject category difficulty totalMarks'),
        Result.aggregate([
          { $match: submittedMatch },
          {
            $lookup: {
              from: 'quizzes',
              localField: 'quiz',
              foreignField: '_id',
              as: 'quizDoc',
            },
          },
          { $unwind: '$quizDoc' },
          {
            $group: {
              _id: '$quizDoc.subject',
              attempts: { $sum: 1 },
              averageScore: { $avg: '$score' },
              accuracyPercentage: { $avg: '$accuracy' },
              lastAttemptAt: { $max: '$submittedAt' },
            },
          },
          { $sort: { attempts: -1, accuracyPercentage: -1 } },
        ]),
        Result.distinct('quiz', submittedMatch),
      ]);

    const recommendedQuizzes = await Quiz.find({
      publicationStatus: 'published',
      _id: { $nin: attemptedQuizIds },
    })
      .sort({ createdAt: -1 })
      .limit(6)
      .populate('host', 'name')
      .select('title description subject category difficulty duration totalMarks host createdAt');

    const summary = aggregateStats[0] || {
      totalQuizzesAttempted: 0,
      averageScore: 0,
      accuracyPercentage: 0,
    };

    const recentActivities = recentResults.map((result) => ({
      id: result._id,
      quizId: result.quiz?._id || null,
      quizTitle: result.quiz?.title || 'Untitled Quiz',
      subject: result.quiz?.subject || 'General',
      difficulty: result.quiz?.difficulty || 'beginner',
      score: result.score,
      totalMarks: result.totalMarks || result.quiz?.totalMarks || 0,
      accuracy: Math.round((result.accuracy || 0) * 10) / 10,
      timeTaken: result.timeTaken,
      submittedAt: result.submittedAt,
    }));

    const performanceTrend = [...recentActivities]
      .reverse()
      .map((item) => ({
        label: item.quizTitle,
        accuracy: item.accuracy,
        score: item.score,
        submittedAt: item.submittedAt,
      }));

    return res.status(200).json({
      success: true,
      data: {
        stats: {
          totalQuizzesAttempted: summary.totalQuizzesAttempted,
          averageScore: Math.round((summary.averageScore || 0) * 10) / 10,
          accuracyPercentage: Math.round((summary.accuracyPercentage || 0) * 10) / 10,
        },
        recentActivities,
        recommendedQuizzes: recommendedQuizzes.map((quiz) => ({
          id: quiz._id,
          title: quiz.title,
          description: quiz.description,
          subject: quiz.subject,
          category: quiz.category,
          difficulty: quiz.difficulty,
          duration: quiz.duration,
          totalMarks: quiz.totalMarks,
          hostName: quiz.host?.name || 'Host',
        })),
        subjectProgress: subjectProgress.map((item) => ({
          subject: item._id,
          attempts: item.attempts,
          averageScore: Math.round((item.averageScore || 0) * 10) / 10,
          accuracyPercentage: Math.round((item.accuracyPercentage || 0) * 10) / 10,
          lastAttemptAt: item.lastAttemptAt,
        })),
        performanceTrend,
      },
    });
  } catch (error) {
    return next(error);
  }
};

const getStudentAnalytics = async (req, res, next) => {
  try {
    const studentId = req.user._id;

    const [facetResult] = await Result.aggregate([
      { $match: { student: studentId, status: 'submitted' } },
      {
        $lookup: {
          from: 'quizzes',
          localField: 'quiz',
          foreignField: '_id',
          as: 'quizDoc',
        },
      },
      { $unwind: '$quizDoc' },
      {
        $addFields: {
          effectiveTotalMarks: {
            $cond: [
              { $gt: ['$totalMarks', 0] },
              '$totalMarks',
              { $ifNull: ['$quizDoc.totalMarks', 0] },
            ],
          },
          effectivePercentage: {
            $cond: [
              { $gt: ['$percentage', 0] },
              '$percentage',
              {
                $cond: [
                  { $gt: ['$totalMarks', 0] },
                  { $multiply: [{ $divide: ['$score', '$totalMarks'] }, 100] },
                  0,
                ],
              },
            ],
          },
        },
      },
      {
        $facet: {
          summary: [
            {
              $group: {
                _id: null,
                totalAttempts: { $sum: 1 },
                averageScore: { $avg: '$score' },
                averagePercentage: { $avg: '$effectivePercentage' },
                accuracyPercentage: { $avg: '$accuracy' },
                highestPercentage: { $max: '$effectivePercentage' },
                totalTimeTaken: { $sum: '$timeTaken' },
              },
            },
          ],
          scoreProgression: [
            { $sort: { submittedAt: 1, createdAt: 1 } },
            {
              $project: {
                _id: 0,
                resultId: '$_id',
                quizId: '$quizDoc._id',
                quizTitle: '$quizDoc.title',
                subject: '$quizDoc.subject',
                score: '$score',
                totalMarks: '$effectiveTotalMarks',
                percentage: '$effectivePercentage',
                accuracy: '$accuracy',
                timeTaken: '$timeTaken',
                submittedAt: '$submittedAt',
              },
            },
          ],
          subjectPerformance: [
            {
              $group: {
                _id: '$quizDoc.subject',
                attempts: { $sum: 1 },
                averageScore: { $avg: '$score' },
                averagePercentage: { $avg: '$effectivePercentage' },
                averageAccuracy: { $avg: '$accuracy' },
                bestPercentage: { $max: '$effectivePercentage' },
                totalMarksEarned: { $sum: '$score' },
              },
            },
            {
              $sort: {
                averagePercentage: -1,
                averageAccuracy: -1,
                attempts: -1,
              },
            },
          ],
          quizScores: [
            { $sort: { submittedAt: -1, createdAt: -1 } },
            {
              $project: {
                _id: 0,
                id: '$_id',
                quizId: '$quizDoc._id',
                quizTitle: '$quizDoc.title',
                subject: '$quizDoc.subject',
                category: '$quizDoc.category',
                difficulty: '$quizDoc.difficulty',
                score: '$score',
                totalMarks: '$effectiveTotalMarks',
                percentage: '$effectivePercentage',
                accuracy: '$accuracy',
                correctAnswers: '$correctAnswers',
                incorrectAnswers: '$incorrectAnswers',
                unansweredQuestions: '$unansweredQuestions',
                totalQuestions: '$totalQuestions',
                timeTaken: '$timeTaken',
                timedOut: '$timedOut',
                submittedAt: '$submittedAt',
              },
            },
          ],
        },
      },
    ]);

    const rawSummary = facetResult?.summary?.[0] || {
      totalAttempts: 0,
      averageScore: 0,
      averagePercentage: 0,
      accuracyPercentage: 0,
      highestPercentage: 0,
      totalTimeTaken: 0,
    };

    const subjectPerformance = (facetResult?.subjectPerformance || []).map((item) => ({
      subject: item._id || 'General',
      attempts: item.attempts,
      averageScore: roundOneDecimal(item.averageScore),
      averagePercentage: roundOneDecimal(item.averagePercentage),
      averageAccuracy: roundOneDecimal(item.averageAccuracy),
      bestPercentage: roundOneDecimal(item.bestPercentage),
      totalMarksEarned: roundOneDecimal(item.totalMarksEarned),
    }));

    const bestSubjects = subjectPerformance.slice(0, 3);

    const scoreProgression = (facetResult?.scoreProgression || []).map((item, idx) => ({
      ...item,
      attemptNumber: idx + 1,
      percentage: roundOneDecimal(item.percentage),
      accuracy: roundOneDecimal(item.accuracy),
      label:
        item.quizTitle.length > 14
          ? `${item.quizTitle.slice(0, 14)}…`
          : item.quizTitle,
    }));

    const quizScores = (facetResult?.quizScores || []).map((item) => ({
      ...item,
      percentage: roundOneDecimal(item.percentage),
      accuracy: roundOneDecimal(item.accuracy),
    }));

    return res.status(200).json({
      success: true,
      data: {
        summary: {
          totalAttempts: rawSummary.totalAttempts,
          averageScore: roundOneDecimal(rawSummary.averageScore),
          averagePercentage: roundOneDecimal(rawSummary.averagePercentage),
          accuracyPercentage: roundOneDecimal(rawSummary.accuracyPercentage),
          highestPercentage: roundOneDecimal(rawSummary.highestPercentage),
          totalTimeTaken: rawSummary.totalTimeTaken || 0,
          bestSubject: bestSubjects[0] || null,
        },
        scoreProgression,
        subjectPerformance,
        bestSubjects,
        quizScores,
        recentActivity: quizScores.slice(0, 8),
      },
    });
  } catch (error) {
    return next(error);
  }
};

const getStudentHistory = async (req, res, next) => {
  try {
    const studentId = req.user._id;
    const {
      search = '',
      subject = 'all',
      difficulty = 'all',
      sort = 'newest',
      page = 1,
      limit = 10,
    } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const postLookupMatch = {};
    if (subject && subject !== 'all') {
      postLookupMatch['quizDoc.subject'] = new RegExp(
        `^${escapeRegex(subject.trim())}$`,
        'i'
      );
    }
    if (difficulty && difficulty !== 'all') {
      postLookupMatch['quizDoc.difficulty'] = String(difficulty).toLowerCase();
    }
    if (search && String(search).trim()) {
      const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
      postLookupMatch.$or = [
        { 'quizDoc.title': regex },
        { 'quizDoc.subject': regex },
        { 'quizDoc.category': regex },
      ];
    }

    const sortMap = {
      newest: { submittedAt: -1, createdAt: -1 },
      oldest: { submittedAt: 1, createdAt: 1 },
      score_desc: { effectivePercentage: -1, submittedAt: -1 },
      accuracy_desc: { accuracy: -1, submittedAt: -1 },
    };
    const sortStage = sortMap[sort] || sortMap.newest;

    const [facetResult] = await Result.aggregate([
      { $match: { student: studentId, status: 'submitted' } },
      {
        $lookup: {
          from: 'quizzes',
          localField: 'quiz',
          foreignField: '_id',
          as: 'quizDoc',
        },
      },
      { $unwind: '$quizDoc' },
      {
        $addFields: {
          effectiveTotalMarks: {
            $cond: [
              { $gt: ['$totalMarks', 0] },
              '$totalMarks',
              { $ifNull: ['$quizDoc.totalMarks', 0] },
            ],
          },
          effectivePercentage: {
            $cond: [
              { $gt: ['$percentage', 0] },
              '$percentage',
              {
                $cond: [
                  { $gt: ['$totalMarks', 0] },
                  { $multiply: [{ $divide: ['$score', '$totalMarks'] }, 100] },
                  0,
                ],
              },
            ],
          },
        },
      },
      {
        $facet: {
          overall: [
            {
              $group: {
                _id: null,
                totalAttempts: { $sum: 1 },
                averageScore: { $avg: '$score' },
                averagePercentage: { $avg: '$effectivePercentage' },
                accuracyPercentage: { $avg: '$accuracy' },
                subjects: { $addToSet: '$quizDoc.subject' },
              },
            },
          ],
          filteredCount: [
            ...(Object.keys(postLookupMatch).length > 0
              ? [{ $match: postLookupMatch }]
              : []),
            { $count: 'total' },
          ],
          items: [
            ...(Object.keys(postLookupMatch).length > 0
              ? [{ $match: postLookupMatch }]
              : []),
            { $sort: sortStage },
            { $skip: skip },
            { $limit: limitNum },
            {
              $project: {
                _id: 0,
                id: '$_id',
                quizId: '$quizDoc._id',
                quizTitle: '$quizDoc.title',
                subject: '$quizDoc.subject',
                category: '$quizDoc.category',
                difficulty: '$quizDoc.difficulty',
                score: '$score',
                totalMarks: '$effectiveTotalMarks',
                percentage: '$effectivePercentage',
                accuracy: '$accuracy',
                correctAnswers: '$correctAnswers',
                incorrectAnswers: '$incorrectAnswers',
                unansweredQuestions: '$unansweredQuestions',
                totalQuestions: '$totalQuestions',
                timeTaken: '$timeTaken',
                timedOut: '$timedOut',
                submittedAt: '$submittedAt',
              },
            },
          ],
        },
      },
    ]);

    const overall = facetResult?.overall?.[0] || {
      totalAttempts: 0,
      averageScore: 0,
      averagePercentage: 0,
      accuracyPercentage: 0,
      subjects: [],
    };
    const totalFiltered = facetResult?.filteredCount?.[0]?.total || 0;

    return res.status(200).json({
      success: true,
      summary: {
        totalAttempts: overall.totalAttempts,
        averageScore: roundOneDecimal(overall.averageScore),
        averagePercentage: roundOneDecimal(overall.averagePercentage),
        accuracyPercentage: roundOneDecimal(overall.accuracyPercentage),
      },
      filters: {
        subjects: (overall.subjects || []).filter(Boolean).sort(),
      },
      history: (facetResult?.items || []).map((item) => ({
        ...item,
        percentage: roundOneDecimal(item.percentage),
        accuracy: roundOneDecimal(item.accuracy),
      })),
      pagination: {
        page: pageNum,
        limit: limitNum,
        total: totalFiltered,
        totalPages: Math.max(1, Math.ceil(totalFiltered / limitNum)),
      },
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  startQuizAttempt,
  submitQuizAttempt,
  getResultById,
  getMyResults,
  getStudentDashboard,
  getStudentAnalytics,
  getStudentHistory,
};
