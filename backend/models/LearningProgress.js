import mongoose from 'mongoose';

const learningProgressSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    career: { type: String, required: true },
    skill: { type: String, required: true },
    level: { type: String, enum: ['Beginner', 'Intermediate', 'Advanced'], required: true },
    resourceUrl: { type: String, default: '' },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

learningProgressSchema.index({ userId: 1, career: 1, skill: 1 }, { unique: true });

const LearningProgress = mongoose.models.LearningProgress
  || mongoose.model('LearningProgress', learningProgressSchema);

export default LearningProgress;
