const mongoose = require('mongoose');
const User = require('../models/User');
const Quiz = require('../models/Quiz');
const Question = require('../models/Question');
const Result = require('../models/Result');
const Competition = require('../models/Competition');
const { AppError } = require('../middleware/errorMiddleware');

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const roundOneDecimal = (num) => Math.round((Number(num) || 0) * 10) / 10;

const getAdminDashboard = async (req, res, next) => {
  try {
    const [
      totalUsers,
      totalStudents,
      totalHosts,
      totalAdmins,
      totalQuizzes,
      publishedQuizzes,
      draftQuizzes,
      archivedQuizzes,
      totalAttempts,
      activeCompetitions,
      attemptsBySubjectAgg,
      recentAttempts,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'student' }),
      User.countDocuments({ role: 'host' }),
      User.countDocuments({ role: 'admin' }),
      Quiz.countDocuments(),
      Quiz.countDocuments({ publicationStatus: 'published' }),
      Quiz.countDocuments({ publicationStatus: 'draft' }),
      Quiz.countDocuments({ publicationStatus: 'archived' }),
      Result.countDocuments({ status: 'submitted' }),
      Competition.countDocuments({ status: { $in: ['waiting', 'active'] } }),
      Result.aggregate([
        { $match: { status: 'submitted' } },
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
            averageAccuracy: { $avg: '$accuracy' },
          },
        },
        { $sort: { attempts: -1 } },
        { $limit: 8 },
      ]),
      Result.find({ status: 'submitted' })
        .sort({ submittedAt: -1 })
        .limit(8)
        .populate('student', 'name email')
        .populate('quiz', 'title subject totalMarks'),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        stats: {
          totalUsers,
          totalStudents,
          totalHosts,
          totalAdmins,
          totalQuizzes,
          publishedQuizzes,
          draftQuizzes,
          archivedQuizzes,
          totalAttempts,
          activeCompetitions,
        },
        userBreakdown: [
          { label: 'Students', count: totalStudents },
          { label: 'Hosts', count: totalHosts },
          { label: 'Admins', count: totalAdmins },
        ],
        quizBreakdown: [
          { label: 'Published', count: publishedQuizzes },
          { label: 'Draft', count: draftQuizzes },
          { label: 'Archived', count: archivedQuizzes },
        ],
        attemptsBySubject: attemptsBySubjectAgg.map((item) => ({
          subject: item._id,
          attempts: item.attempts,
          averageAccuracy: roundOneDecimal(item.averageAccuracy),
        })),
        recentActivity: recentAttempts.map((attempt) => ({
          id: attempt._id,
          studentName: attempt.student?.name || 'Student',
          studentEmail: attempt.student?.email || '',
          quizTitle: attempt.quiz?.title || 'Quiz',
          subject: attempt.quiz?.subject || 'General',
          score: attempt.score,
          totalMarks: attempt.totalMarks || attempt.quiz?.totalMarks || 0,
          accuracy: roundOneDecimal(attempt.accuracy),
          submittedAt: attempt.submittedAt,
        })),
      },
    });
  } catch (error) {
    return next(error);
  }
};

const getUsers = async (req, res, next) => {
  try {
    const {
      search = '',
      role = 'all',
      status = 'all',
      page = 1,
      limit = 12,
    } = req.query;

    const filter = {};
    if (role && role !== 'all') {
      filter.role = String(role).toLowerCase();
    }
    if (status && status !== 'all') {
      filter.accountStatus = String(status).toLowerCase();
    }
    if (search && String(search).trim()) {
      const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
      filter.$or = [{ name: regex }, { email: regex }];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 12));
    const skip = (pageNum - 1) * limitNum;

    const [users, total] = await Promise.all([
      User.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .select('name email role accountStatus profile createdAt updatedAt'),
      User.countDocuments(filter),
    ]);

    const userIds = users.map((u) => u._id);

    const [quizCountsAgg, attemptCountsAgg] =
      userIds.length > 0
        ? await Promise.all([
            Quiz.aggregate([
              { $match: { host: { $in: userIds } } },
              { $group: { _id: '$host', count: { $sum: 1 } } },
            ]),
            Result.aggregate([
              { $match: { student: { $in: userIds }, status: 'submitted' } },
              { $group: { _id: '$student', count: { $sum: 1 } } },
            ]),
          ])
        : [[], []];

    const quizCountMap = new Map(quizCountsAgg.map((q) => [q._id.toString(), q.count]));
    const attemptCountMap = new Map(
      attemptCountsAgg.map((a) => [a._id.toString(), a.count])
    );

    return res.status(200).json({
      success: true,
      users: users.map((u) => ({
        id: u._id,
        _id: u._id,
        name: u.name,
        email: u.email,
        role: u.role,
        accountStatus: u.accountStatus,
        profile: u.profile,
        quizzesCreated: quizCountMap.get(u._id.toString()) || 0,
        attemptsCount: attemptCountMap.get(u._id.toString()) || 0,
        createdAt: u.createdAt,
      })),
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

const updateUserStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { accountStatus } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid user ID', 400));
    }

    const allowedStatuses = ['active', 'inactive', 'suspended', 'pending'];
    const normalizedStatus = String(accountStatus || '').toLowerCase().trim();
    if (!allowedStatuses.includes(normalizedStatus)) {
      return next(
        new AppError(
          `accountStatus must be one of: ${allowedStatuses.join(', ')}`,
          400
        )
      );
    }

    if (req.user._id.toString() === id && normalizedStatus !== 'active') {
      return next(
        new AppError('You cannot deactivate or suspend your own admin account', 400)
      );
    }

    const user = await User.findByIdAndUpdate(
      id,
      { accountStatus: normalizedStatus },
      { new: true, runValidators: true }
    ).select('name email role accountStatus profile createdAt updatedAt');

    if (!user) {
      return next(new AppError('User not found', 404));
    }

    return res.status(200).json({
      success: true,
      message: `Account status updated to ${normalizedStatus}`,
      user,
    });
  } catch (error) {
    return next(error);
  }
};

const getAllQuizzes = async (req, res, next) => {
  try {
    const {
      search = '',
      status = 'all',
      difficulty = 'all',
      page = 1,
      limit = 12,
    } = req.query;

    const filter = {};
    if (status && status !== 'all') {
      filter.publicationStatus = String(status).toLowerCase();
    }
    if (difficulty && difficulty !== 'all') {
      filter.difficulty = String(difficulty).toLowerCase();
    }
    if (search && String(search).trim()) {
      const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
      filter.$or = [{ title: regex }, { subject: regex }, { category: regex }];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 12));
    const skip = (pageNum - 1) * limitNum;

    const [quizzes, total] = await Promise.all([
      Quiz.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .populate('host', 'name email'),
      Quiz.countDocuments(filter),
    ]);

    const quizIds = quizzes.map((q) => q._id);
    const [questionCountsAgg, attemptStatsAgg] =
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
                  avgAccuracy: { $avg: '$accuracy' },
                },
              },
            ]),
          ])
        : [[], []];

    const questionMap = new Map(questionCountsAgg.map((q) => [q._id.toString(), q.count]));
    const attemptMap = new Map(
      attemptStatsAgg.map((a) => [
        a._id.toString(),
        { attempts: a.attempts, avgAccuracy: roundOneDecimal(a.avgAccuracy) },
      ])
    );

    return res.status(200).json({
      success: true,
      quizzes: quizzes.map((quiz) => {
        const key = quiz._id.toString();
        const attemptInfo = attemptMap.get(key) || { attempts: 0, avgAccuracy: 0 };
        return {
          ...quiz.toObject(),
          questionCount: questionMap.get(key) || 0,
          attemptCount: attemptInfo.attempts,
          averageAccuracy: attemptInfo.avgAccuracy,
        };
      }),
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

const getCompetitionsActivity = async (req, res, next) => {
  try {
    const { status = 'all', page = 1, limit = 12 } = req.query;

    const filter = {};
    if (status && status !== 'all') {
      filter.status = String(status).toLowerCase();
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 12));
    const skip = (pageNum - 1) * limitNum;

    const [competitions, total] = await Promise.all([
      Competition.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .populate('quiz', 'title subject category totalMarks')
        .populate('host', 'name email'),
      Competition.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      competitions: competitions.map((comp) => ({
        id: comp._id,
        pin: comp.pin,
        status: comp.status,
        maxParticipants: comp.maxParticipants,
        participantCount: comp.participants.length,
        questionTimeLimit: comp.questionTimeLimit,
        quizTitle: comp.quiz?.title || 'Quiz',
        subject: comp.quiz?.subject || 'General',
        hostName: comp.host?.name || 'Host',
        hostEmail: comp.host?.email || '',
        startedAt: comp.startedAt,
        endedAt: comp.endedAt,
        createdAt: comp.createdAt,
      })),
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

const getPlatformStats = async (req, res, next) => {
  try {
    const [
      totalUsers,
      activeUsers,
      inactiveUsers,
      totalStudents,
      totalHosts,
      totalAdmins,
      totalQuizzes,
      publishedQuizzes,
      totalQuestions,
      totalAttempts,
      totalCompetitions,
      activeCompetitions,
      attemptSummaryAgg,
      attemptsBySubjectAgg,
      topQuizzesAgg,
      recentCompetitions,
      recentAttempts,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ accountStatus: 'active' }),
      User.countDocuments({ accountStatus: { $ne: 'active' } }),
      User.countDocuments({ role: 'student' }),
      User.countDocuments({ role: 'host' }),
      User.countDocuments({ role: 'admin' }),
      Quiz.countDocuments(),
      Quiz.countDocuments({ publicationStatus: 'published' }),
      Question.countDocuments(),
      Result.countDocuments({ status: 'submitted' }),
      Competition.countDocuments(),
      Competition.countDocuments({ status: { $in: ['waiting', 'active'] } }),
      Result.aggregate([
        { $match: { status: 'submitted' } },
        {
          $group: {
            _id: null,
            avgAccuracy: { $avg: '$accuracy' },
            avgScore: { $avg: '$score' },
          },
        },
      ]),
      Result.aggregate([
        { $match: { status: 'submitted' } },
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
            averageAccuracy: { $avg: '$accuracy' },
          },
        },
        { $sort: { attempts: -1 } },
        { $limit: 8 },
      ]),
      Result.aggregate([
        { $match: { status: 'submitted' } },
        {
          $group: {
            _id: '$quiz',
            attempts: { $sum: 1 },
            avgScore: { $avg: '$score' },
            avgAccuracy: { $avg: '$accuracy' },
          },
        },
        { $sort: { attempts: -1 } },
        { $limit: 5 },
        {
          $lookup: {
            from: 'quizzes',
            localField: '_id',
            foreignField: '_id',
            as: 'quizDoc',
          },
        },
        { $unwind: '$quizDoc' },
      ]),
      Competition.find()
        .sort({ createdAt: -1 })
        .limit(8)
        .populate('quiz', 'title subject')
        .populate('host', 'name'),
      Result.find({ status: 'submitted' })
        .sort({ submittedAt: -1 })
        .limit(8)
        .populate('student', 'name email')
        .populate('quiz', 'title subject totalMarks'),
    ]);

    const summary = attemptSummaryAgg[0] || { avgAccuracy: 0, avgScore: 0 };

    return res.status(200).json({
      success: true,
      data: {
        totals: {
          totalUsers,
          activeUsers,
          inactiveUsers,
          totalStudents,
          totalHosts,
          totalAdmins,
          totalQuizzes,
          publishedQuizzes,
          totalQuestions,
          totalAttempts,
          averagePlatformAccuracy: roundOneDecimal(summary.avgAccuracy),
          averagePlatformScore: roundOneDecimal(summary.avgScore),
          totalCompetitions,
          activeCompetitions,
        },
        attemptsBySubject: attemptsBySubjectAgg.map((item) => ({
          subject: item._id,
          attempts: item.attempts,
          averageAccuracy: roundOneDecimal(item.averageAccuracy),
        })),
        topQuizzes: topQuizzesAgg.map((item) => ({
          id: item._id,
          title: item.quizDoc.title,
          subject: item.quizDoc.subject,
          attempts: item.attempts,
          avgScore: roundOneDecimal(item.avgScore),
          avgAccuracy: roundOneDecimal(item.avgAccuracy),
        })),
        recentCompetitions: recentCompetitions.map((comp) => ({
          id: comp._id,
          pin: comp.pin,
          quizTitle: comp.quiz?.title || 'Quiz',
          subject: comp.quiz?.subject || 'General',
          hostName: comp.host?.name || 'Host',
          status: comp.status,
          participantCount: comp.participants.length,
          maxParticipants: comp.maxParticipants,
          createdAt: comp.createdAt,
        })),
        recentQuizActivities: recentAttempts.map((attempt) => ({
          id: attempt._id,
          studentName: attempt.student?.name || 'Student',
          quizTitle: attempt.quiz?.title || 'Quiz',
          subject: attempt.quiz?.subject || 'General',
          score: attempt.score,
          totalMarks: attempt.totalMarks || attempt.quiz?.totalMarks || 0,
          accuracy: roundOneDecimal(attempt.accuracy),
          submittedAt: attempt.submittedAt,
        })),
      },
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getAdminDashboard,
  getUsers,
  updateUserStatus,
  getAllQuizzes,
  getCompetitionsActivity,
  getPlatformStats,
};
