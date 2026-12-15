const mongoose = require('mongoose');

const liveAnswerSchema = new mongoose.Schema(
  {
    question: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Question',
      required: true,
    },
    selectedAnswer: {
      type: String,
      trim: true,
      default: '',
    },
    isCorrect: {
      type: Boolean,
      default: false,
    },
    marksAwarded: {
      type: Number,
      min: 0,
      default: 0,
    },
    responseTimeMs: {
      type: Number,
      min: 0,
      default: 0,
    },
    answeredAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const participantSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Participant user reference is required'],
    },
    name: {
      type: String,
      required: [true, 'Participant name is required'],
      trim: true,
    },
    score: {
      type: Number,
      min: [0, 'Score cannot be negative'],
      default: 0,
    },
    correctAnswers: {
      type: Number,
      min: [0, 'Correct answers cannot be negative'],
      default: 0,
    },
    totalTimeMs: {
      type: Number,
      min: [0, 'Completion time cannot be negative'],
      default: 0,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
    isConnected: {
      type: Boolean,
      default: true,
    },
    answers: {
      type: [liveAnswerSchema],
      default: [],
    },
  },
  { _id: false }
);

const competitionSchema = new mongoose.Schema(
  {
    quiz: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quiz',
      required: [true, 'Quiz reference is required'],
    },
    host: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Host reference is required'],
    },
    pin: {
      type: String,
      required: [true, 'Competition PIN is required'],
      unique: true,
      uppercase: true,
      trim: true,
      match: [/^[A-Z0-9]{4,10}$/, 'PIN must be 4 to 10 alphanumeric characters'],
    },
    maxParticipants: {
      type: Number,
      min: [2, 'Participant limit must be at least 2'],
      max: [500, 'Participant limit cannot exceed 500'],
      default: 50,
    },
    questionTimeLimit: {
      type: Number,
      min: [10, 'Question time limit must be at least 10 seconds'],
      max: [300, 'Question time limit cannot exceed 300 seconds'],
      default: 30,
    },
    currentQuestionIndex: {
      type: Number,
      default: -1,
    },
    currentQuestionStartedAt: {
      type: Date,
      default: null,
    },
    participants: {
      type: [participantSchema],
      default: [],
    },
    status: {
      type: String,
      enum: {
        values: ['waiting', 'active', 'completed', 'cancelled'],
        message: 'Status must be waiting, active, completed, or cancelled',
      },
      default: 'waiting',
    },
    startedAt: {
      type: Date,
      default: null,
    },
    endedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

competitionSchema.index({ host: 1, status: 1 });
competitionSchema.index({ quiz: 1, status: 1 });
competitionSchema.index({ 'participants.user': 1, createdAt: -1 });

module.exports = mongoose.model('Competition', competitionSchema);
