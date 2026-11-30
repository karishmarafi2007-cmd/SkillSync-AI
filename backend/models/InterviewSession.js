import mongoose from 'mongoose';

const interviewSessionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, required: true },
    question: { type: String, required: true },
    answer: { type: String, required: true },
    score: { type: Number, min: 0, max: 100, required: true },
    feedback: { type: String, required: true },
    provider: { type: String, default: 'gemini' },
  },
  { timestamps: true }
);

const InterviewSession = mongoose.models.InterviewSession
  || mongoose.model('InterviewSession', interviewSessionSchema);

export default InterviewSession;
