import mongoose from 'mongoose';

const projectSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    technologies: { type: [String], default: [] },
    url: { type: String, default: '' },
  },
  { _id: true }
);

const portfolioSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    slug: { type: String, required: true, unique: true, index: true },
    headline: { type: String, default: '', trim: true },
    bio: { type: String, default: '', trim: true },
    skills: { type: [String], default: [] },
    projects: { type: [projectSchema], default: [] },
    achievements: { type: [String], default: [] },
    isPublic: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const Portfolio = mongoose.models.Portfolio || mongoose.model('Portfolio', portfolioSchema);

export default Portfolio;
