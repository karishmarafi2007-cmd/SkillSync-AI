import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
    },
    education: {
      type: String,
      default: '',
    },
    educationBackground: {
      type: String,
      default: '',
      maxlength: 120,
    },
    currentCourse: {
      type: String,
      default: '',
      maxlength: 160,
    },
    careerStage: {
      type: String,
      default: '',
    },
    careerDomains: {
      type: [String],
      default: [],
    },
    interests: {
      type: [String],
      default: [],
    },
    careerGoals: {
      type: [String],
      default: [],
    },
    experienceLevel: {
      type: String,
      enum: ['', 'Beginner', 'Intermediate', 'Advanced'],
      default: '',
    },
    desiredSkills: {
      type: [String],
      default: [],
    },
    preferredCareer: {
      type: String,
      default: '',
      trim: true,
    },
    dailyLearningTime: {
      type: String,
      enum: ['', '30 minutes', '1 hour', '2 hours', '3+ hours'],
      default: '',
    },
    learningPreferences: {
      type: [{ type: String, enum: ['Videos', 'Reading', 'Practical coding', 'Practical exercises', 'Interactive quizzes', 'Audio lessons', 'Group learning', 'Guided projects'] }],
      default: [],
    },
    onboardingCompleted: {
      type: Boolean,
      default: false,
    },
    profileImage: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

const User = mongoose.models.User || mongoose.model('User', userSchema);

export default User;
