const crypto = require('crypto');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const Competition = require('../models/Competition');
const Question = require('../models/Question');
const Quiz = require('../models/Quiz');
const User = require('../models/User');
const { AppError } = require('../middleware/errorMiddleware');
const { AUTH_COOKIE_NAME } = require('../utils/generateToken');

const PIN_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const generateUniquePin = async () => {
  for (let attempt = 0; attempt < 15; attempt += 1) {
    let pin = '';
    const bytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i += 1) {
      pin += PIN_CHARS[bytes[i] % PIN_CHARS.length];
    }
    const exists = await Competition.exists({ pin });
    if (!exists) return pin;
  }
  throw new AppError('Unable to generate a unique competition PIN', 500);
};

const parseCookiesFromHeader = (cookieHeader = '') => {
  const cookies = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const key = part.slice(0, idx).trim();
      const val = decodeURIComponent(part.slice(idx + 1).trim());
      cookies[key] = val;
    }
  }
  return cookies;
};

const buildLeaderboard = (competition) => {
  const sorted = [...(competition.participants || [])].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if ((b.correctAnswers || 0) !== (a.correctAnswers || 0)) {
      return (b.correctAnswers || 0) - (a.correctAnswers || 0);
    }
    if ((a.totalTimeMs || 0) !== (b.totalTimeMs || 0)) {
      return (a.totalTimeMs || 0) - (b.totalTimeMs || 0);
    }
    return new Date(a.joinedAt) - new Date(b.joinedAt);
  });

  return sorted.map((participant, index) => ({
    rank: index + 1,
    userId: participant.user?.toString() || participant.user,
    name: participant.name,
    score: participant.score || 0,
    correctAnswers: participant.correctAnswers || 0,
    totalTimeMs: participant.totalTimeMs || 0,
    completionTimeSeconds: Math.round((participant.totalTimeMs || 0) / 100) / 10,
    isConnected: Boolean(participant.isConnected),
    joinedAt: participant.joinedAt,
  }));
};

const sanitizeParticipantsList = (competition) =>
  (competition.participants || []).map((p) => ({
    userId: p.user?.toString() || p.user,
    name: p.name,
    score: p.score || 0,
    correctAnswers: p.correctAnswers || 0,
    isConnected: Boolean(p.isConnected),
    joinedAt: p.joinedAt,
  }));

// Never expose correctAnswer or explanation in live question payloads
const buildSafeQuestionPayload = (question, index, totalQuestions, startedAt, timeLimit) => {
  const startMs = startedAt ? new Date(startedAt).getTime() : Date.now();
  const elapsedSeconds = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
  const remainingSeconds = Math.max(0, timeLimit - elapsedSeconds);

  return {
    id: question._id.toString(),
    index,
    totalQuestions,
    questionText: question.questionText,
    options: question.options,
    marks: question.marks,
    startedAt: new Date(startMs).toISOString(),
    timeLimit,
    remainingSeconds,
  };
};

const createCompetition = async (req, res, next) => {
  try {
    const {
      quizId,
      maxParticipants = 50,
      questionTimeLimit = 30,
    } = req.body || {};

    if (!quizId || !mongoose.Types.ObjectId.isValid(quizId)) {
      return next(new AppError('Valid quiz ID is required', 400));
    }

    const quiz = await Quiz.findById(quizId);
    if (!quiz) {
      return next(new AppError('Selected quiz not found', 404));
    }

    if (
      req.user.role !== 'admin' &&
      quiz.host.toString() !== req.user._id.toString()
    ) {
      return next(
        new AppError('You can only host live competitions for your own quizzes', 403)
      );
    }

    if (quiz.publicationStatus !== 'published') {
      return next(
        new AppError('Only published quizzes can be used for live competitions', 400)
      );
    }

    const questionCount = await Question.countDocuments({ quiz: quiz._id });
    if (questionCount === 0) {
      return next(
        new AppError('Cannot host a competition for a quiz with no questions', 400)
      );
    }

    const limitNum = Number(maxParticipants);
    if (!Number.isFinite(limitNum) || limitNum < 2 || limitNum > 500) {
      return next(
        new AppError('Participant limit must be between 2 and 500', 400)
      );
    }

    const timeLimitNum = Number(questionTimeLimit);
    if (!Number.isFinite(timeLimitNum) || timeLimitNum < 10 || timeLimitNum > 300) {
      return next(
        new AppError('Question time limit must be between 10 and 300 seconds', 400)
      );
    }

    const pin = await generateUniquePin();

    const competition = await Competition.create({
      quiz: quiz._id,
      host: req.user._id,
      pin,
      maxParticipants: Math.round(limitNum),
      questionTimeLimit: Math.round(timeLimitNum),
      status: 'waiting',
    });

    const populated = await Competition.findById(competition._id)
      .populate('quiz', 'title subject category difficulty totalMarks')
      .populate('host', 'name email');

    return res.status(201).json({
      success: true,
      message: 'Live competition created successfully',
      competition: {
        ...populated.toObject(),
        questionCount,
      },
    });
  } catch (error) {
    return next(error);
  }
};

const getCompetitions = async (req, res, next) => {
  try {
    let filter = {};
    if (req.user.role === 'host') {
      filter = { host: req.user._id };
    } else if (req.user.role === 'student') {
      filter = { 'participants.user': req.user._id };
    }

    const competitions = await Competition.find(filter)
      .sort({ createdAt: -1 })
      .limit(30)
      .populate('quiz', 'title subject category difficulty totalMarks')
      .populate('host', 'name');

    return res.status(200).json({
      success: true,
      competitions: competitions.map((comp) => ({
        id: comp._id,
        _id: comp._id,
        pin: comp.pin,
        status: comp.status,
        maxParticipants: comp.maxParticipants,
        questionTimeLimit: comp.questionTimeLimit,
        participantCount: comp.participants.length,
        quiz: comp.quiz,
        host: comp.host,
        startedAt: comp.startedAt,
        endedAt: comp.endedAt,
        createdAt: comp.createdAt,
      })),
    });
  } catch (error) {
    return next(error);
  }
};

const validatePin = async (req, res, next) => {
  try {
    const rawPin = String(req.body?.pin || '').toUpperCase().trim();
    if (!/^[A-Z0-9]{4,10}$/.test(rawPin)) {
      return next(new AppError('Please enter a valid competition PIN', 400));
    }

    const competition = await Competition.findOne({ pin: rawPin })
      .populate('quiz', 'title subject category difficulty totalMarks')
      .populate('host', 'name');

    if (!competition) {
      return next(new AppError('No live competition found for that PIN', 404));
    }

    if (competition.status === 'cancelled') {
      return next(new AppError('This competition has been cancelled', 400));
    }

    if (competition.status === 'completed') {
      return next(new AppError('This competition has already ended', 400));
    }

    const isHost = competition.host?._id?.toString() === req.user._id.toString();
    const isAlreadyJoined = competition.participants.some(
      (p) => p.user.toString() === req.user._id.toString()
    );

    if (!isHost && !isAlreadyJoined) {
      if (competition.status !== 'waiting') {
        return next(
          new AppError('This competition is already in progress', 400)
        );
      }
      if (competition.participants.length >= competition.maxParticipants) {
        return next(
          new AppError('This competition has reached its participant limit', 400)
        );
      }
    }

    return res.status(200).json({
      success: true,
      competition: {
        id: competition._id,
        pin: competition.pin,
        status: competition.status,
        maxParticipants: competition.maxParticipants,
        questionTimeLimit: competition.questionTimeLimit,
        participantCount: competition.participants.length,
        quiz: competition.quiz,
        host: competition.host,
      },
    });
  } catch (error) {
    return next(error);
  }
};

const getCompetitionById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const query = mongoose.Types.ObjectId.isValid(id)
      ? { _id: id }
      : { pin: String(id).toUpperCase().trim() };

    const competition = await Competition.findOne(query)
      .populate('quiz', 'title subject category difficulty totalMarks')
      .populate('host', 'name email');

    if (!competition) {
      return next(new AppError('Competition not found', 404));
    }

    const isHost =
      req.user.role === 'admin' ||
      competition.host?._id?.toString() === req.user._id.toString();
    const isParticipant = competition.participants.some(
      (p) => p.user.toString() === req.user._id.toString()
    );

    if (!isHost && !isParticipant && competition.status !== 'waiting') {
      return next(
        new AppError('You are not a participant of this competition', 403)
      );
    }

    const questions = await Question.find({ quiz: competition.quiz._id })
      .sort({ order: 1, createdAt: 1 })
      .select('_id questionText options marks order');

    let currentQuestion = null;
    if (
      competition.status === 'active' &&
      competition.currentQuestionIndex >= 0 &&
      competition.currentQuestionIndex < questions.length
    ) {
      currentQuestion = buildSafeQuestionPayload(
        questions[competition.currentQuestionIndex],
        competition.currentQuestionIndex,
        questions.length,
        competition.currentQuestionStartedAt,
        competition.questionTimeLimit
      );
    }

    return res.status(200).json({
      success: true,
      competition: {
        id: competition._id,
        pin: competition.pin,
        status: competition.status,
        maxParticipants: competition.maxParticipants,
        questionTimeLimit: competition.questionTimeLimit,
        currentQuestionIndex: competition.currentQuestionIndex,
        totalQuestions: questions.length,
        quiz: competition.quiz,
        host: competition.host,
        participants: sanitizeParticipantsList(competition),
        leaderboard: buildLeaderboard(competition),
        currentQuestion,
        startedAt: competition.startedAt,
        endedAt: competition.endedAt,
      },
    });
  } catch (error) {
    return next(error);
  }
};

const getCompetitionLeaderboard = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid competition ID', 400));
    }

    const competition = await Competition.findById(id)
      .populate('quiz', 'title subject category totalMarks')
      .populate('host', 'name');

    if (!competition) {
      return next(new AppError('Competition not found', 404));
    }

    return res.status(200).json({
      success: true,
      competition: {
        id: competition._id,
        pin: competition.pin,
        status: competition.status,
        quiz: competition.quiz,
        host: competition.host,
        startedAt: competition.startedAt,
        endedAt: competition.endedAt,
      },
      leaderboard: buildLeaderboard(competition),
    });
  } catch (error) {
    return next(error);
  }
};

const registerLiveSocketHandlers = (io) => {
  // Authenticate every socket connection via HTTP-only cookie or handshake auth token
  io.use(async (socket, next) => {
    try {
      const cookies = parseCookiesFromHeader(socket.handshake.headers?.cookie);
      let token = cookies[AUTH_COOKIE_NAME];

      if (!token && socket.handshake.auth?.token) {
        token = socket.handshake.auth.token;
      }

      if (!token) {
        return next(new Error('Authentication required'));
      }

      const secret = process.env.JWT_SECRET;
      if (!secret) {
        return next(new Error('Server authentication configuration error'));
      }

      const decoded = jwt.verify(token, secret);
      const user = await User.findById(decoded.id).select('name email role accountStatus');
      if (!user || user.accountStatus !== 'active') {
        return next(new Error('Invalid or inactive user account'));
      }

      socket.user = user;
      return next();
    } catch {
      return next(new Error('Invalid authentication token'));
    }
  });

  io.on('connection', (socket) => {
    socket.on('joinCompetition', async (payload = {}, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      try {
        const { competitionId, pin } = payload;
        let query = null;

        if (competitionId && mongoose.Types.ObjectId.isValid(competitionId)) {
          query = { _id: competitionId };
        } else if (pin && /^[A-Z0-9]{4,10}$/i.test(String(pin).trim())) {
          query = { pin: String(pin).toUpperCase().trim() };
        }

        if (!query) {
          return reply({ success: false, message: 'Valid competition ID or PIN is required' });
        }

        const competition = await Competition.findOne(query)
          .populate('quiz', 'title subject category difficulty totalMarks')
          .populate('host', 'name email');

        if (!competition) {
          return reply({ success: false, message: 'Competition not found' });
        }

        if (competition.status === 'cancelled') {
          return reply({ success: false, message: 'Competition has been cancelled' });
        }

        const roomName = `competition:${competition._id.toString()}`;
        const userIdStr = socket.user._id.toString();
        const isHost =
          socket.user.role === 'admin' ||
          competition.host?._id?.toString() === userIdStr;

        const existingParticipant = competition.participants.find(
          (p) => p.user.toString() === userIdStr
        );

        let isNewJoin = false;
        if (!isHost) {
          if (existingParticipant) {
            existingParticipant.isConnected = true;
            await competition.save();
          } else {
            if (competition.status !== 'waiting') {
              return reply({
                success: false,
                message: 'Competition has already started or ended',
              });
            }
            if (competition.participants.length >= competition.maxParticipants) {
              return reply({
                success: false,
                message: 'Competition participant limit has been reached',
              });
            }

            competition.participants.push({
              user: socket.user._id,
              name: socket.user.name,
              score: 0,
              correctAnswers: 0,
              totalTimeMs: 0,
              isConnected: true,
              joinedAt: new Date(),
            });
            await competition.save();
            isNewJoin = true;
          }
        }

        await socket.join(roomName);
        socket.data.competitionId = competition._id.toString();

        const questions = await Question.find({ quiz: competition.quiz._id })
          .sort({ order: 1, createdAt: 1 })
          .select('_id questionText options marks order');

        let currentQuestion = null;
        let alreadyAnsweredCurrent = false;
        let myScore = 0;

        if (
          competition.status === 'active' &&
          competition.currentQuestionIndex >= 0 &&
          competition.currentQuestionIndex < questions.length
        ) {
          const activeQ = questions[competition.currentQuestionIndex];
          currentQuestion = buildSafeQuestionPayload(
            activeQ,
            competition.currentQuestionIndex,
            questions.length,
            competition.currentQuestionStartedAt,
            competition.questionTimeLimit
          );

          const participantRecord = competition.participants.find(
            (p) => p.user.toString() === userIdStr
          );
          if (participantRecord) {
            myScore = participantRecord.score || 0;
            alreadyAnsweredCurrent = participantRecord.answers.some(
              (a) => a.question.toString() === activeQ._id.toString()
            );
          }
        } else if (existingParticipant) {
          myScore = existingParticipant.score || 0;
        }

        const participants = sanitizeParticipantsList(competition);
        const leaderboard = buildLeaderboard(competition);

        if (!isHost) {
          io.to(roomName).emit('participantJoined', {
            competitionId: competition._id.toString(),
            participant: {
              userId: userIdStr,
              name: socket.user.name,
              isNewJoin,
            },
            participants,
            participantCount: participants.length,
          });
          io.to(roomName).emit('leaderboardUpdated', {
            competitionId: competition._id.toString(),
            leaderboard,
          });
        }

        return reply({
          success: true,
          isHost,
          competition: {
            id: competition._id.toString(),
            pin: competition.pin,
            status: competition.status,
            maxParticipants: competition.maxParticipants,
            questionTimeLimit: competition.questionTimeLimit,
            currentQuestionIndex: competition.currentQuestionIndex,
            totalQuestions: questions.length,
            quiz: competition.quiz,
            host: competition.host,
            participants,
            leaderboard,
            currentQuestion,
            alreadyAnsweredCurrent,
            myScore,
            startedAt: competition.startedAt,
            endedAt: competition.endedAt,
          },
        });
      } catch (error) {
        return reply({
          success: false,
          message: error.message || 'Failed to join competition',
        });
      }
    });

    socket.on('startCompetition', async (payload = {}, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      try {
        const { competitionId } = payload;
        if (!competitionId || !mongoose.Types.ObjectId.isValid(competitionId)) {
          return reply({ success: false, message: 'Valid competition ID is required' });
        }

        const competition = await Competition.findById(competitionId).populate(
          'quiz',
          'title subject category difficulty totalMarks'
        );
        if (!competition) {
          return reply({ success: false, message: 'Competition not found' });
        }

        if (
          socket.user.role !== 'admin' &&
          competition.host.toString() !== socket.user._id.toString()
        ) {
          return reply({ success: false, message: 'Only the host can start this competition' });
        }

        if (competition.status !== 'waiting') {
          return reply({
            success: false,
            message: `Competition cannot be started from "${competition.status}" status`,
          });
        }

        const questions = await Question.find({ quiz: competition.quiz._id })
          .sort({ order: 1, createdAt: 1 })
          .select('_id questionText options marks order');

        if (questions.length === 0) {
          return reply({ success: false, message: 'Quiz has no questions to start' });
        }

        const now = new Date();
        competition.status = 'active';
        competition.startedAt = now;
        competition.currentQuestionIndex = 0;
        competition.currentQuestionStartedAt = now;
        await competition.save();

        const roomName = `competition:${competition._id.toString()}`;
        const firstQuestion = buildSafeQuestionPayload(
          questions[0],
          0,
          questions.length,
          now,
          competition.questionTimeLimit
        );

        io.to(roomName).emit('startCompetition', {
          competitionId: competition._id.toString(),
          status: 'active',
          startedAt: now.toISOString(),
          totalQuestions: questions.length,
        });

        io.to(roomName).emit('newQuestion', {
          competitionId: competition._id.toString(),
          question: firstQuestion,
        });

        return reply({
          success: true,
          status: 'active',
          question: firstQuestion,
        });
      } catch (error) {
        return reply({
          success: false,
          message: error.message || 'Failed to start competition',
        });
      }
    });

    socket.on('nextQuestion', async (payload = {}, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      try {
        const { competitionId } = payload;
        if (!competitionId || !mongoose.Types.ObjectId.isValid(competitionId)) {
          return reply({ success: false, message: 'Valid competition ID is required' });
        }

        const competition = await Competition.findById(competitionId);
        if (!competition) {
          return reply({ success: false, message: 'Competition not found' });
        }

        if (
          socket.user.role !== 'admin' &&
          competition.host.toString() !== socket.user._id.toString()
        ) {
          return reply({ success: false, message: 'Only the host can control progression' });
        }

        if (competition.status !== 'active') {
          return reply({ success: false, message: 'Competition is not active' });
        }

        const questions = await Question.find({ quiz: competition.quiz })
          .sort({ order: 1, createdAt: 1 })
          .select('_id questionText options marks order');

        const nextIndex = competition.currentQuestionIndex + 1;
        const roomName = `competition:${competition._id.toString()}`;

        if (nextIndex >= questions.length) {
          const endedAt = new Date();
          competition.status = 'completed';
          competition.endedAt = endedAt;
          await competition.save();

          const leaderboard = buildLeaderboard(competition);
          io.to(roomName).emit('leaderboardUpdated', {
            competitionId: competition._id.toString(),
            leaderboard,
          });
          io.to(roomName).emit('competitionEnded', {
            competitionId: competition._id.toString(),
            status: 'completed',
            endedAt: endedAt.toISOString(),
            leaderboard,
          });

          return reply({ success: true, ended: true, leaderboard });
        }

        const now = new Date();
        competition.currentQuestionIndex = nextIndex;
        competition.currentQuestionStartedAt = now;
        await competition.save();

        const safeQuestion = buildSafeQuestionPayload(
          questions[nextIndex],
          nextIndex,
          questions.length,
          now,
          competition.questionTimeLimit
        );

        io.to(roomName).emit('newQuestion', {
          competitionId: competition._id.toString(),
          question: safeQuestion,
        });

        return reply({ success: true, ended: false, question: safeQuestion });
      } catch (error) {
        return reply({
          success: false,
          message: error.message || 'Failed to advance question',
        });
      }
    });

    socket.on('submitAnswer', async (payload = {}, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      try {
        const { competitionId, questionId, selectedAnswer } = payload;
        if (
          !competitionId ||
          !mongoose.Types.ObjectId.isValid(competitionId) ||
          !questionId ||
          !mongoose.Types.ObjectId.isValid(questionId)
        ) {
          return reply({
            success: false,
            message: 'Valid competitionId and questionId are required',
          });
        }

        const competition = await Competition.findById(competitionId);
        if (!competition) {
          return reply({ success: false, message: 'Competition not found' });
        }

        if (competition.status !== 'active') {
          return reply({
            success: false,
            message: 'Competition is not currently accepting answers',
          });
        }

        const userIdStr = socket.user._id.toString();
        const participant = competition.participants.find(
          (p) => p.user.toString() === userIdStr
        );

        if (!participant) {
          return reply({
            success: false,
            message: 'You must join this competition before submitting answers',
          });
        }

        const questions = await Question.find({ quiz: competition.quiz })
          .sort({ order: 1, createdAt: 1 })
          .select('_id options correctAnswer marks order');

        const activeQuestion = questions[competition.currentQuestionIndex];
        if (!activeQuestion || activeQuestion._id.toString() !== String(questionId)) {
          return reply({
            success: false,
            message: 'This question is not currently active',
          });
        }

        const alreadyAnswered = participant.answers.some(
          (a) => a.question.toString() === activeQuestion._id.toString()
        );
        if (alreadyAnswered) {
          return reply({
            success: false,
            message: 'Duplicate submission: you have already answered this question',
          });
        }

        const startedAtMs = competition.currentQuestionStartedAt
          ? new Date(competition.currentQuestionStartedAt).getTime()
          : Date.now();
        const elapsedMs = Math.max(0, Date.now() - startedAtMs);
        const maxAllowedMs = (competition.questionTimeLimit + 2) * 1000;

        if (elapsedMs > maxAllowedMs) {
          return reply({
            success: false,
            message: 'Time for this question has expired',
          });
        }

        const normalizedAnswer = String(selectedAnswer || '').trim();
        if (!normalizedAnswer || !activeQuestion.options.includes(normalizedAnswer)) {
          return reply({
            success: false,
            message: 'Selected answer must match one of the available options',
          });
        }

        const isCorrect = normalizedAnswer === activeQuestion.correctAnswer;
        const marksAwarded = isCorrect ? Number(activeQuestion.marks) || 0 : 0;

        participant.answers.push({
          question: activeQuestion._id,
          selectedAnswer: normalizedAnswer,
          isCorrect,
          marksAwarded,
          responseTimeMs: elapsedMs,
          answeredAt: new Date(),
        });

        participant.score = (participant.score || 0) + marksAwarded;
        if (isCorrect) {
          participant.correctAnswers = (participant.correctAnswers || 0) + 1;
        }
        participant.totalTimeMs = (participant.totalTimeMs || 0) + elapsedMs;
        participant.completedAt = new Date();

        await competition.save();

        const leaderboard = buildLeaderboard(competition);
        const roomName = `competition:${competition._id.toString()}`;

        io.to(roomName).emit('updateScores', {
          competitionId: competition._id.toString(),
          questionIndex: competition.currentQuestionIndex,
          leaderboard,
        });
        io.to(roomName).emit('leaderboardUpdated', {
          competitionId: competition._id.toString(),
          leaderboard,
        });

        return reply({
          success: true,
          isCorrect,
          marksAwarded,
          totalScore: participant.score,
          correctAnswers: participant.correctAnswers,
        });
      } catch (error) {
        return reply({
          success: false,
          message: error.message || 'Failed to submit answer',
        });
      }
    });

    socket.on('endCompetition', async (payload = {}, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      try {
        const { competitionId } = payload;
        if (!competitionId || !mongoose.Types.ObjectId.isValid(competitionId)) {
          return reply({ success: false, message: 'Valid competition ID is required' });
        }

        const competition = await Competition.findById(competitionId);
        if (!competition) {
          return reply({ success: false, message: 'Competition not found' });
        }

        if (
          socket.user.role !== 'admin' &&
          competition.host.toString() !== socket.user._id.toString()
        ) {
          return reply({
            success: false,
            message: 'Only the host can end this competition',
          });
        }

        if (competition.status === 'completed') {
          return reply({
            success: true,
            status: 'completed',
            leaderboard: buildLeaderboard(competition),
          });
        }

        const endedAt = new Date();
        competition.status = 'completed';
        competition.endedAt = endedAt;
        await competition.save();

        const leaderboard = buildLeaderboard(competition);
        const roomName = `competition:${competition._id.toString()}`;

        io.to(roomName).emit('leaderboardUpdated', {
          competitionId: competition._id.toString(),
          leaderboard,
        });
        io.to(roomName).emit('competitionEnded', {
          competitionId: competition._id.toString(),
          status: 'completed',
          endedAt: endedAt.toISOString(),
          leaderboard,
        });

        return reply({
          success: true,
          status: 'completed',
          leaderboard,
        });
      } catch (error) {
        return reply({
          success: false,
          message: error.message || 'Failed to end competition',
        });
      }
    });

    socket.on('disconnect', async () => {
      try {
        const competitionId = socket.data?.competitionId;
        if (!competitionId || !mongoose.Types.ObjectId.isValid(competitionId)) {
          return;
        }
        const competition = await Competition.findById(competitionId);
        if (!competition) return;

        const participant = competition.participants.find(
          (p) => p.user.toString() === socket.user._id.toString()
        );
        if (participant && participant.isConnected) {
          participant.isConnected = false;
          await competition.save();

          const participants = sanitizeParticipantsList(competition);
          io.to(`competition:${competitionId}`).emit('participantJoined', {
            competitionId,
            participants,
            participantCount: participants.length,
          });
        }
      } catch {
        // Ignore cleanup errors on disconnect
      }
    });
  });
};

module.exports = {
  createCompetition,
  getCompetitions,
  validatePin,
  getCompetitionById,
  getCompetitionLeaderboard,
  registerLiveSocketHandlers,
};
