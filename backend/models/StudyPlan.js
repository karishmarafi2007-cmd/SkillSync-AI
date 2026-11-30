import mongoose from 'mongoose';

const studyTaskSchema = new mongoose.Schema({
  skill: { type: String, required: true, trim: true },
  title: { type: String, required: true, trim: true },
  durationMinutes: { type: Number, required: true, min: 5, max: 180 },
  completed: { type: Boolean, default: false },
  completedAt: { type: Date, default: null },
});

const studyPlanSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    planDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    tasks: { type: [studyTaskSchema], default: [] },
  },
  { timestamps: true }
);

studyPlanSchema.index({ userId: 1, planDate: 1 }, { unique: true });

const StudyPlan = mongoose.models.StudyPlan || mongoose.model('StudyPlan', studyPlanSchema);

export default StudyPlan;
