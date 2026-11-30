import mongoose from 'mongoose';

const assessmentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    selectedCareer: {
      type: String,
      default: '',
    },
    existingSkills: {
      type: [String],
      default: [],
    },
    missingSkills: {
      type: [String],
      default: [],
    },
    matchScore: {
      type: Number,
      default: 0,
    },
    assessmentType: {
      type: String,
      enum: ['profile', 'technical-test'],
      default: 'profile',
    },
    category: {
      type: String,
      default: '',
    },
    difficulty: {
      type: String,
      enum: ['', 'Beginner', 'Intermediate', 'Advanced'],
      default: '',
    },
    language: {
      type: String,
      default: '',
    },
    source: {
      type: String,
      enum: ['', 'question-bank', 'ai-generated'],
      default: '',
    },
    questionType: {
      type: String,
      default: '',
    },
    timed: {
      type: Boolean,
      default: true,
    },
    timeTakenSeconds: {
      type: Number,
      min: 0,
      default: 0,
    },
    totalQuestions: {
      type: Number,
      default: 0,
    },
    totalMarks: {
      type: Number,
      default: 0,
    },
    correctCount: {
      type: Number,
      default: 0,
    },
    incorrectCount: {
      type: Number,
      default: 0,
    },
    unansweredCount: {
      type: Number,
      default: 0,
    },
    performanceLevel: {
      type: String,
      default: '',
    },
    strongTopics: {
      type: [String],
      default: [],
    },
    weakTopics: {
      type: [String],
      default: [],
    },
    learningSuggestions: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    nextStep: {
      type: String,
      default: '',
    },
    answers: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    assessedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

const Assessment = mongoose.models.Assessment || mongoose.model('Assessment', assessmentSchema);

export default Assessment;
