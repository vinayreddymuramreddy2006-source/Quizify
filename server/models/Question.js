const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema(
  {
    quiz: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quiz',
      required: [true, 'Quiz reference is required'],
    },
    questionText: {
      type: String,
      required: [true, 'Question text is required'],
      trim: true,
      minlength: [3, 'Question text must be at least 3 characters'],
      maxlength: [2000, 'Question text cannot exceed 2000 characters'],
    },
    options: {
      type: [
        {
          type: String,
          trim: true,
          required: [true, 'Option text cannot be empty'],
        },
      ],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 2 && arr.length <= 6,
        message: 'A question must have between 2 and 6 options',
      },
      required: [true, 'Options are required'],
    },
    correctAnswer: {
      type: String,
      required: [true, 'Correct answer is required'],
      trim: true,
      validate: {
        validator: function (value) {
          return Array.isArray(this.options) && this.options.includes(value);
        },
        message: 'Correct answer must match one of the provided options',
      },
    },
    marks: {
      type: Number,
      required: [true, 'Marks are required'],
      min: [1, 'Marks must be at least 1'],
      max: [100, 'Marks cannot exceed 100'],
      default: 1,
    },
    order: {
      type: Number,
      min: [0, 'Order cannot be negative'],
      default: 0,
    },
    explanation: {
      type: String,
      trim: true,
      maxlength: [1000, 'Explanation cannot exceed 1000 characters'],
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

questionSchema.index({ quiz: 1, order: 1 });

module.exports = mongoose.model('Question', questionSchema);
