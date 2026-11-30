import mongoose from 'mongoose';

const courseSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      required: true,
    },
    relatedSkills: {
      type: [String],
      default: [],
    },
    resourceUrl: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

const Course = mongoose.models.Course || mongoose.model('Course', courseSchema);

export default Course;
