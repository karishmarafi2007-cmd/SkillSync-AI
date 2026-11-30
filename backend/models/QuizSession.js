import mongoose from 'mongoose';

const quizSessionSchema = new mongoose.Schema(
  {
    quizId: {
      type: String,
      required: true,
      unique: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    category: {
      type: String,
      required: true,
    },
    difficulty: {
      type: String,
      enum: ['Beginner', 'Intermediate', 'Advanced'],
      required: true,
    },
    source: {
      type: String,
      enum: ['question-bank', 'ai-generated'],
      default: 'question-bank',
    },
    questionType: {
      type: String,
      default: 'mixed',
    },
    timed: {
      type: Boolean,
      default: true,
    },
    durationSeconds: {
      type: Number,
      min: 0,
      default: 0,
    },
    questions: {
      type: [mongoose.Schema.Types.Mixed],
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 },
    },
    submittedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

const QuizSession = mongoose.models.QuizSession || mongoose.model('QuizSession', quizSessionSchema);

export default QuizSession;
