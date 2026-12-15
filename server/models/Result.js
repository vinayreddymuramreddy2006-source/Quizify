const mongoose = require('mongoose');

const answerRecordSchema = new mongoose.Schema(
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
  },
  { _id: false }
);

const resultSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Student reference is required'],
    },
    quiz: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quiz',
      required: [true, 'Quiz reference is required'],
    },
    status: {
      type: String,
      enum: {
        values: ['in_progress', 'submitted'],
        message: 'Status must be in_progress or submitted',
      },
      default: 'submitted',
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    totalQuestions: {
      type: Number,
      min: [0, 'Total questions cannot be negative'],
      default: 0,
    },
    correctAnswers: {
      type: Number,
      min: [0, 'Correct answers cannot be negative'],
      default: 0,
    },
    incorrectAnswers: {
      type: Number,
      min: [0, 'Incorrect answers cannot be negative'],
      default: 0,
    },
    unansweredQuestions: {
      type: Number,
      min: [0, 'Unanswered questions cannot be negative'],
      default: 0,
    },
    score: {
      type: Number,
      required: [true, 'Score is required'],
      min: [0, 'Score cannot be negative'],
    },
    totalMarks: {
      type: Number,
      min: [0, 'Total marks cannot be negative'],
      default: 0,
    },
    percentage: {
      type: Number,
      min: [0, 'Percentage cannot be below 0'],
      max: [100, 'Percentage cannot exceed 100'],
      default: 0,
    },
    accuracy: {
      type: Number,
      required: [true, 'Accuracy is required'],
      min: [0, 'Accuracy cannot be below 0'],
      max: [100, 'Accuracy cannot exceed 100'],
    },
    timeTaken: {
      type: Number,
      required: [true, 'Time taken is required'],
      min: [0, 'Time taken cannot be negative'],
    },
    timedOut: {
      type: Boolean,
      default: false,
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    answers: {
      type: [answerRecordSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

resultSchema.index({ student: 1, submittedAt: -1 });
resultSchema.index({ quiz: 1, score: -1, timeTaken: 1 });
resultSchema.index({ student: 1, quiz: 1 }, { unique: true });

module.exports = mongoose.model('Result', resultSchema);
